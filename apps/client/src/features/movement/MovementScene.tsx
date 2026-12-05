// Movement SceneLayer: your own avatar in the current Space, WASD + Shift to move, and a
// third-person camera that follows it. About 15 times a second, if you moved, it sends your
// pose to the server (movement:update); if the server refuses a move, it snaps you back.
// Drawing the other people comes in Task 7.
//
// Everything that changes every frame (position, facing, walk cycle, camera) lives in refs
// and is changed inside useFrame. React renders this component once; after that, the loop
// moves three.js objects directly. That's how R3F stays fast: 60 React re-renders per
// second would be slow and pointless.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import {
  MOVE_SEND_RATE_HZ,
  RUN_SPEED,
  WALK_SPEED,
  walkableBounds,
  type AvatarAppearance,
  type MovementUpdate,
  type SpaceInfo,
} from "@aurahouse/protocol";
import { send } from "../../core/net";
import { useSessionStore } from "../../core/session";
import { useSpaceStore } from "../../core/space";
import {
  CAMERA_FOLLOW_SHARPNESS,
  CAMERA_TARGET_HEIGHT,
  LIMB_SWING_ANGLE,
  LIMB_SWING_PER_METER,
  MAX_FRAME_DT,
  SEND_MIN_DISTANCE,
  SEND_MIN_TURN,
  TURN_SHARPNESS,
} from "./config";
import { takeCorrection } from "./corrections";
import { useKeys } from "./useKeys";
import { useOrbitDrag } from "./useOrbitDrag";
import { VoxelAvatar } from "./VoxelAvatar";

// Seconds between two movement:update messages (1/15 s ≈ 67 ms).
const SEND_INTERVAL = 1 / MOVE_SEND_RATE_HZ;

// ---------- small maths helpers ----------

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// A "lerp factor" for smoothing that gives the same result at any frame rate.
// Each frame we move a fraction t of the remaining gap: value += (target - value) * t.
// A fixed t (say 0.1) would close the gap twice as fast at 120 fps as at 60 fps. With
// t = 1 - e^(-sharpness·dt), the gap left after one second is always e^(-sharpness),
// however many frames that second was cut into.
const damp = (sharpness: number, dt: number) => 1 - Math.exp(-sharpness * dt);

// Turns an angle into the same direction expressed between -π and π.
// E.g. 3π/2 (270°) becomes -π/2 (-90°).
const wrapAngle = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

// Move `current` a fraction t towards `target`, the short way round the circle. Without
// wrapping, turning from 170° to -170° would spin 340° the long way instead of 20°.
// The result is wrapped too, so `facing` always stays between -π and π (the server only
// accepts rotations in that range).
const turnTowards = (current: number, target: number, t: number) =>
  wrapAngle(current + wrapAngle(target - current) * t);

// ---------- the component ----------

export function MovementScene() {
  const space = useSpaceStore((s) => s.space);
  const appearance = useSessionStore((s) => s.me?.avatar.appearance);

  // Nothing to walk on until we have joined a Space.
  if (!space || !appearance) return null;

  // key={space.id}: if we ever end up in another Space, React throws the old LocalPlayer
  // away and makes a fresh one, so all its refs start again at the new spawn point.
  return (
    <>
      <Floor space={space} />
      <LocalPlayer key={space.id} space={space} appearance={appearance} />
    </>
  );
}

// The walkable area, 0..size on x and z, drawn as a thin slab so you can see the bounds.
// Its top sits 1 cm below y = 0 so the debug grid lines (at y = 0) show on top of it.
function Floor({ space }: { space: SpaceInfo }) {
  return (
    <mesh position={[space.size.x / 2, -0.11, space.size.z / 2]}>
      <boxGeometry args={[space.size.x, 0.2, space.size.z]} />
      <meshStandardMaterial color="#3b4360" />
    </mesh>
  );
}

function LocalPlayer({ space, appearance }: { space: SpaceInfo; appearance: AvatarAppearance }) {
  const keys = useKeys();
  const orbit = useOrbitDrag();
  // The three.js group holding the avatar; the loop moves and turns it.
  const avatar = useRef<Group>(null);
  // Current limb swing angle, read by VoxelAvatar.
  const swing = useRef(0);
  // The walkable box (same helper the server checks with). Only changes with the Space.
  const bounds = walkableBounds(space);

  // All per-frame state in one ref. useRef's initial value is only used on the first
  // render, so this is created once.
  const state = useRef({
    // Where the avatar's feet are, in Space coordinates (meters).
    position: new Vector3(space.spawn.x, space.spawn.y, space.spawn.z),
    // Which way the avatar faces: angle around the y axis, 0 = facing +z.
    facing: 0,
    // How far through the walk cycle the limbs are (radians, grows as we walk).
    walkPhase: 0,
    // The point the camera looks at. It chases the avatar with a little lag.
    cameraTarget: new Vector3(space.spawn.x, space.spawn.y + CAMERA_TARGET_HEIGHT, space.spawn.z),
    // A scratch vector reused every frame, so we don't create garbage 60 times a second.
    scratch: new Vector3(),
    // The pose we last sent to the server (the server starts us at spawn, facing 0, too),
    // and the seconds since the last send check.
    lastSentPosition: new Vector3(space.spawn.x, space.spawn.y, space.spawn.z),
    lastSentFacing: 0,
    sendTimer: 0,
  });

  // Runs once per rendered frame, before drawing. `delta` = seconds since the last frame.
  useFrame(({ camera }, delta) => {
    const s = state.current;
    const p = s.position;
    const dt = Math.min(delta, MAX_FRAME_DT);
    const held = keys.current;
    const { yaw, pitch, distance } = orbit.current;

    // 0. Did the server refuse a move? Then it decides where we are: jump there, and count
    //    it as already sent, so we don't echo it straight back.
    const correction = takeCorrection();
    if (correction) {
      const c = correction.position;
      p.set(c.x, c.y, c.z);
      s.facing = correction.rotation;
      s.lastSentPosition.copy(p);
      s.lastSentFacing = s.facing;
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

    // 7. Limb swing: a sine wave driven by distance walked, not by time, so legs go faster
    //    when running and stop when you stop (or walk into a wall).
    if (movedMeters > 0) {
      s.walkPhase += movedMeters * LIMB_SWING_PER_METER;
      swing.current = Math.sin(s.walkPhase) * LIMB_SWING_ANGLE;
    } else {
      s.walkPhase = 0;
      swing.current *= 1 - damp(TURN_SHARPNESS, dt); // ease limbs back to straight
    }

    // Put the avatar where the maths says.
    if (avatar.current) {
      avatar.current.position.copy(p);
      avatar.current.rotation.y = s.facing;
    }

    // 8. Camera. First let the look-at point chase the avatar (smoothed, so the camera
    //    doesn't jerk). Then place the camera on a sphere around that point using
    //    "spherical coordinates": yaw turns around the vertical axis, pitch lifts it up.
    //      horizontal distance = distance·cos(pitch),  height = distance·sin(pitch)
    //      x = sin(yaw)·horizontal,  z = cos(yaw)·horizontal
    const target = s.scratch.set(p.x, p.y + CAMERA_TARGET_HEIGHT, p.z);
    s.cameraTarget.lerp(target, damp(CAMERA_FOLLOW_SHARPNESS, dt));
    const t = s.cameraTarget;
    const horizontal = distance * Math.cos(pitch);
    camera.position.set(
      t.x + Math.sin(yaw) * horizontal,
      t.y + distance * Math.sin(pitch),
      t.z + Math.cos(yaw) * horizontal,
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
      <VoxelAvatar appearance={appearance} swing={swing} />
    </group>
  );
}
