// The other people in the Space, drawn as toon avatars ~100 ms in the past (see remotes.ts).
//
// React only decides *which* avatars exist (one per entry in useRemoteStore). Where each one
// stands is set every frame inside useFrame, straight on the three.js group, like your own
// avatar in MovementScene: no React re-render per movement.
//
// How each one looks comes from core's looks store (filled by presence, updated by the avatar
// feature). When a look changes, only that one RemotePlayer re-renders with the new colours.
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { registerAvatarAnchor } from "../../core/avatars";
import { ToonAvatar, type WalkCycle } from "../../core/look";
import { UNKNOWN_LOOKS, useLooksStore } from "../../core/looks";
import { MAX_FRAME_DT } from "./config";
import { NameTag } from "./NameTag";
import { remoteRenderTime, sampleRemote, useRemoteStore, type MutablePose } from "./remotes";
import { stepWalkCycle } from "./walkCycle";

export function RemotePlayers() {
  const players = useRemoteStore((s) => s.players);
  return (
    <>
      {Object.keys(players).map((id) => (
        <RemotePlayer key={id} id={id} />
      ))}
    </>
  );
}

function RemotePlayer({ id }: { id: string }) {
  // Only this member's entry: other members changing their look don't re-render this one.
  const looks = useLooksStore((s) => s.byMember[id]) ?? UNKNOWN_LOOKS;
  const group = useRef<Group>(null);
  const walk = useRef<WalkCycle>({ phase: 0, swing: 0 });
  // A reusable pose that sampleRemote writes into, and where we drew them last frame
  // (`drawn` is false before the first frame). Reused objects: no garbage 60 times a second.
  const pose = useRef<MutablePose>({ x: 0, y: 0, z: 0, rotation: 0 });
  const previous = useRef({ drawn: false, x: 0, z: 0 });

  // Tell core where this avatar is, so other features (chat bubbles) can attach to it.
  // The returned function unregisters it when this avatar goes away.
  useEffect(() => {
    if (group.current) return registerAvatarAnchor(id, group.current);
  }, [id]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, MAX_FRAME_DT);
    const p = pose.current;
    if (!group.current || !sampleRemote(id, remoteRenderTime(), p)) return;

    group.current.position.set(p.x, p.y, p.z);
    group.current.rotation.y = p.rotation;

    // Swing the limbs by how far they moved since last frame, exactly like your own avatar.
    // That distance comes from the interpolated poses, so the legs move when they do.
    const prev = previous.current;
    const movedMeters = prev.drawn ? Math.hypot(p.x - prev.x, p.z - prev.z) : 0;
    prev.drawn = true;
    prev.x = p.x;
    prev.z = p.z;
    stepWalkCycle(walk.current, movedMeters, dt);
  });

  return (
    <group ref={group}>
      <ToonAvatar userId={looks.userId} appearance={looks.appearance} walk={walk} />
      <NameTag name={looks.displayName} />
    </group>
  );
}
