// Keeps its children on a member's avatar, for things other features hang over avatars
// (name tags, speech bubbles). Movement draws the avatars and registers each one in
// core/avatars.ts; this looks it up by member id and, every frame, copies the avatar's
// position onto its own group. So a feature can attach to an avatar without importing
// movement.
//
//   <FollowAvatar memberId={id}>
//     <Html position={[0, 2.25, 0]}>…</Html>
//   </FollowAvatar>
//
// While that avatar isn't drawn (not arrived yet, or gone), the children aren't rendered,
// so nothing flashes at the middle of the floor.
import { useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { getAvatarAnchor } from "./avatars";

export function FollowAvatar({ memberId, children }: { memberId: string; children: ReactNode }) {
  const group = useRef<Group>(null);
  // Only changes when the avatar appears or disappears, so React re-renders rarely.
  const [found, setFound] = useState(false);

  useFrame(() => {
    const anchor = getAvatarAnchor(memberId);
    if (anchor && group.current) {
      // Writes the avatar's position (in world space) straight into our group's position.
      anchor.getWorldPosition(group.current.position);
    }
    if (Boolean(anchor) !== found) setFound(Boolean(anchor));
  });

  return <group ref={group}>{found && children}</group>;
}
