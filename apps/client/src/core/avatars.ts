// Where each avatar is in the 3D scene: member id -> the three.js object that is that avatar.
//
// Movement draws the avatars; other features want to put things *on* them (chat's speech
// bubbles now, "who is speaking" icons and video bubbles in Phase 3). They must not import
// movement, so movement registers each avatar's group here and they look it up by member id.
// That object is called an "anchor": something you attach things to.
//
// A plain Map, not a Zustand store: it is read every frame (inside useFrame) and nothing
// needs to re-render when an avatar appears or moves. The object itself moves every frame;
// readers copy its position each frame (`anchor.getWorldPosition(...)`).
import type { Object3D } from "three";

const anchors = new Map<string, Object3D>();

// Movement calls this when an avatar appears. Returns the function that removes it again, so
// it fits straight into a useEffect:  useEffect(() => registerAvatarAnchor(id, obj), [id]).
export function registerAvatarAnchor(memberId: string, object: Object3D): () => void {
  anchors.set(memberId, object);
  return () => {
    // Only remove it if it is still ours (a newer avatar may have replaced it meanwhile).
    if (anchors.get(memberId) === object) anchors.delete(memberId);
  };
}

// The avatar of this member, or undefined if none is drawn right now.
export function getAvatarAnchor(memberId: string): Object3D | undefined {
  return anchors.get(memberId);
}
