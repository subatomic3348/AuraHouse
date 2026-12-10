// Movement SceneLayer: your own avatar in the current Space, WASD + Shift to move, and a
// third-person camera that follows it. About 15 times a second, if you moved, it sends your
// pose to the server (movement:update); if the server refuses a move, it snaps you back.
// The other people in the Space are drawn by RemotePlayers.
//
// Everything that changes every frame (position, facing, walk cycle, camera) lives in refs
// and is changed inside useFrame. React renders this component once; after that, the loop
// moves three.js objects directly. That's how R3F stays fast: 60 React re-renders per
// second would be slow and pointless.
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera, Vector3, type Group } from "three";
import {
  MOVE_SEND_RATE_HZ,
  RUN_SPEED,
  WALK_SPEED,
  walkableBounds,
  type AvatarAppearance,
  type MovementUpdate,
  type SpaceInfo,
} from "@aurahouse/protocol";
import { registerAvatarAnchor } from "../../core/avatars";
import { PALETTE, toonMaterial, ToonAvatar, type WalkCycle } from "../../core/look";
import { send } from "../../core/net";
import { useSessionStore } from "../../core/session";
import { useSpaceStore } from "../../core/space";
import {
  CAMERA_FOLLOW_SHARPNESS,
  CAMERA_FOV,
  CAMERA_TARGET_HEIGHT,
  CAMERA_TURN_SHARPNESS,
  CAMERA_ZOOM_SHARPNESS,
  MAX_FRAME_DT,
  SEND_MIN_DISTANCE,
  SEND_MIN_TURN,
  TURN_SHARPNESS,
} from "./config";
import { takeCorrection } from "./corrections";
import { NameTag } from "./NameTag";
import { clamp, damp, turnTowards, wrapAngle } from "./math";
import { clearRemotes } from "./remotes";
import { RemotePlayers } from "./RemotePlayers";
import { useKeys } from "./useKeys";
import { useFollowCamera } from "./useFollowCamera";
import { stepWalkCycle } from "./walkCycle";

// Seconds between two movement:update messages (1/15 s ≈ 67 ms).
const SEND_INTERVAL = 1 / MOVE_SEND_RATE_HZ;

export function MovementScene() {
  const space = useSpaceStore((s) => s.space);
  const appearance = useSessionStore((s) => s.me?.avatar.appearance);
  const displayName = useSessionStore((s) => s.me?.user.displayName);
  const userId = useSessionStore((s) => s.me?.user.id);
  const spaceId = space?.id;

  // When we leave this Space (or the connection drops, which clears it), forget the other
  // players: the server sends everyone again when we (re)join. The function returned from
  // an effect runs when spaceId changes or the component goes away.
  useEffect(() => () => clearRemotes(), [spaceId]);

  // Nothing to walk on until we have joined a Space.
  if (!space || !appearance || displayName === undefined || !userId) return null;

  // key={space.id}: if we ever end up in another Space, React throws the old LocalPlayer
  // away and makes a fresh one, so all its refs start again at the new spawn point.
  return (
    <>
      <Floor space={space} />
      <LocalPlayer key={space.id} space={space} userId={userId} appearance={appearance} displayName={displayName} />
      <RemotePlayers />
    </>
  );
}

// The walkable area, 0..size on x and z, drawn as a thin slab so you can see the bounds.
// Its top sits 1 cm below y = 0 so the debug grid lines (at y = 0) show on top of it.
function Floor({ space }: { space: SpaceInfo }) {
  return (
    <mesh position={[space.size.x / 2, -0.11, space.size.z / 2]} material={toonMaterial(PALETTE.grass)}>
      <boxGeometry args={[space.size.x, 0.2, space.size.z]} />
    </mesh>
  );
}

type LocalPlayerProps = { space: SpaceInfo; userId: string; appearance: AvatarAppearance; displayName: string };

function LocalPlayer({ space, userId, appearance, displayName }: LocalPlayerProps) {
  const keys = useKeys();
  // Where Q / E and the wheel want the camera (target yaw and distance).
  const cameraTargets = useFollowCamera();
  // The three.js group holding the avatar; the loop moves and turns it.
  const avatar = useRef<Group>(null);
  // The limbs' walk cycle, read by ToonAvatar.
  const walk = useRef<WalkCycle>({ phase: 0, swing: 0 });
  // The walkable box (same helper the server checks with). Only changes with the Space.
  const bounds = walkableBounds(space);
  // Our own member id, so our avatar is registered under the same id others' messages use.
  const selfId = useSpaceStore((s) => s.selfId);

  // Use the style guide's narrow lens. Changing a camera's lens needs
  // updateProjectionMatrix(), which rebuilds the maths that turns 3D into screen pixels.
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    if (camera instanceof PerspectiveCamera) {
      camera.fov = CAMERA_FOV;
      camera.updateProjectionMatrix();
    }
  }, [camera]);

  // Tell core where our avatar is (see core/avatars.ts), like RemotePlayer does for others.
  useEffect(() => {
    if (selfId && avatar.current) return registerAvatarAnchor(selfId, avatar.current);
  }, [selfId]);

  // All per-frame state in one ref. useRef's initial value is only used on the first
  // render, so this is created once.
  const state = useRef({
    // Where the avatar's feet are, in Space coordinates (meters).
    position: new Vector3(space.spawn.x, space.spawn.y, space.spawn.z),
    // Which way the avatar faces: angle around the y axis, 0 = facing +z.
    facing: 0,
    // The point the camera looks at. It chases the avatar with a little lag.
    cameraTarget: new Vector3(space.spawn.x, space.spawn.y + CAMERA_TARGET_HEIGHT, space.spawn.z),
    // The camera's yaw and distance as shown right now. They glide towards the targets set
    // by Q / E and the wheel, so turns and zooms are smooth.
    cameraYaw: cameraTargets.current.yaw,
    cameraPitch: cameraTargets.current.pitch,
    cameraDistance: cameraTargets.current.distance,
    // A scratch vector reused every frame, so we don't create garbage 60 times a second.
    scratch: new Vector3(),
    // The pose we last sent to the server (the server starts us at spawn, facing 0, too),
    // and the seconds since the last send check.
    lastSentPosition: new Vector3(space.spawn.x, space.spawn.y, space.spawn.z),
    lastSentFacing: 0,
    sendTimer: 0,
  });

  // Runs once per rendered frame, before drawing. `delta` = seconds since the last frame.
  useFrame((_frame, delta) => {
    const s = state.current;
    const p = s.position;
    const dt = Math.min(delta, MAX_FRAME_DT);
    const held = keys.current;
    // WASD follows the *target* yaw, not the gliding one: right after pressing E, W already
    // means the new "up the screen", instead of an odd angle halfway through the turn.
    const yaw = cameraTargets.current.yaw;

    // 0. Did the server refuse a move, or put us somewhere on joining (snapshot `self`)?
    //    Then it decides where we are: jump there, and count it as already sent, so we don't
    //    echo it straight back. The camera jumps too; otherwise, after a restore across the
    //    room, it would glide all the way over from the spawn point.
    const correction = takeCorrection();
    if (correction) {
      const c = correction.position;
      p.set(c.x, c.y, c.z);
      s.facing = correction.rotation;
      s.lastSentPosition.copy(p);
      s.lastSentFacing = s.facing;
      s.cameraTarget.set(c.x, c.y + CAMERA_TARGET_HEIGHT, c.z);
    }

    // 1. Input: which way do the keys point, in "screen" terms? ix = right, iz = forward.
    //    Each is -1, 0 or 1.
    const ix = (held.has("KeyD") ? 1 : 0) - (held.has("KeyA") ? 1 : 0);
    const iz = (held.has("KeyW") ? 1 : 0) - (held.has("KeyS") ? 1 : 0);
    const length = Math.hypot(ix, iz); // 0, 1, or √2 ≈ 1.41 for diagonals

    let movedMeters = 0;
    if (length > 0) {
      // 2. Normalise: divide by the length so a diagonal is length 1 too, not 1.41
      //    (otherwise W+D would be 41% faster than W alone).
      const nx = ix / length;
      const nz = iz / length;

      // 3. Turn the input into world directions relative to the camera.
      //    The camera sits at angle `yaw` around the avatar (see the camera step below) and
      //    looks at it, so "forward" is from the camera towards the avatar, flat on the
      //    floor:  forward = (-sin yaw, 0, -cos yaw),  right = (cos yaw, 0, -sin yaw).
      //    The move direction is nx·right + nz·forward.
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      const dx = nx * cos - nz * sin;
      const dz = -nx * sin - nz * cos;

      // 4. Distance = speed × time. Multiplying by dt makes the speed in m/s the same at
      //    any frame rate.
      const running = held.has("ShiftLeft") || held.has("ShiftRight");
      const step = (running ? RUN_SPEED : WALK_SPEED) * dt;

      // 5. Floor bounds: the Space spans 0..size. Keep the avatar's centre at least its
      //    radius away from each edge (walkableBounds, shared with the server). Clamping x and z separately means that walking
      //    diagonally into a wall slides along it instead of stopping dead.
      const oldX = p.x;
      const oldZ = p.z;
      p.x = clamp(p.x + dx * step, bounds.min.x, bounds.max.x);
      p.z = clamp(p.z + dz * step, bounds.min.z, bounds.max.z);
      movedMeters = Math.hypot(p.x - oldX, p.z - oldZ);

      // 6. Face the way we walk. atan2(dx, dz) is the angle of the direction (dx, dz)
      //    measured from +z, which is exactly the y rotation that points the avatar's
      //    front (+z) along it. Turn smoothly, the short way round.
      s.facing = turnTowards(s.facing, Math.atan2(dx, dz), damp(TURN_SHARPNESS, dt));
    }

    // 7. Limb swing, driven by the distance walked this frame (see stepWalkCycle).
    stepWalkCycle(walk.current, movedMeters, dt);

    // Put the avatar where the maths says.
    if (avatar.current) {
      avatar.current.position.copy(p);
      avatar.current.rotation.y = s.facing;
    }

    // 8. Camera. First let the look-at point chase the avatar, and the shown yaw, pitch
    //    and distance glide towards their targets (all smoothed, so nothing jerks). Then
    //    place the camera on a sphere around that point using "spherical coordinates": yaw
    //    turns around the vertical axis, pitch lifts it up.
    //      horizontal distance = distance·cos(pitch),  height = distance·sin(pitch)
    //      x = sin(yaw)·horizontal,  z = cos(yaw)·horizontal
    const target = s.scratch.set(p.x, p.y + CAMERA_TARGET_HEIGHT, p.z);
    s.cameraTarget.lerp(target, damp(CAMERA_FOLLOW_SHARPNESS, dt));
    s.cameraYaw += (yaw - s.cameraYaw) * damp(CAMERA_TURN_SHARPNESS, dt);
    s.cameraPitch += (cameraTargets.current.pitch - s.cameraPitch) * damp(CAMERA_TURN_SHARPNESS, dt);
    s.cameraDistance += (cameraTargets.current.distance - s.cameraDistance) * damp(CAMERA_ZOOM_SHARPNESS, dt);
    const t = s.cameraTarget;
    const horizontal = s.cameraDistance * Math.cos(s.cameraPitch);
    camera.position.set(
      t.x + Math.sin(s.cameraYaw) * horizontal,
      t.y + s.cameraDistance * Math.sin(s.cameraPitch),
      t.z + Math.cos(s.cameraYaw) * horizontal,
    );
    camera.lookAt(t);

    // 9. Tell the server, at most MOVE_SEND_RATE_HZ times a second and only if we moved or
    //    turned. Uses the real `delta` (not the capped dt) so the rate is right even after
    //    a slow frame. `%=` keeps the leftover time, so we really get ~15 per second.
    s.sendTimer += delta;
    if (s.sendTimer >= SEND_INTERVAL) {
      s.sendTimer %= SEND_INTERVAL;
      const moved = p.distanceTo(s.lastSentPosition) > SEND_MIN_DISTANCE;
      const turned = Math.abs(wrapAngle(s.facing - s.lastSentFacing)) > SEND_MIN_TURN;
      if (moved || turned) {
        const msg = {
          type: "movement:update",
          position: { x: p.x, y: p.y, z: p.z },
          rotation: s.facing,
        } satisfies MovementUpdate;
        // send() returns false while disconnected; then we keep the old "last sent" pose
        // and try again on the next check.
        if (send(msg)) {
          s.lastSentPosition.copy(p);
          s.lastSentFacing = s.facing;
        }
      }
    }
  });

  return (
    <group ref={avatar} position={[space.spawn.x, space.spawn.y, space.spawn.z]}>
      <ToonAvatar userId={userId} appearance={appearance} walk={walk} />
      <NameTag name={displayName} />
    </group>
  );
}
