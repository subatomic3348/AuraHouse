// A one-slot mailbox between onMessage (index.ts) and the frame loop (MovementScene.tsx).
// When the server refuses a move, onMessage puts the corrected pose in; on the next frame
// the loop takes it out and snaps the avatar there. A plain module variable is enough:
// nothing needs to re-render, and only the newest correction matters.
import type { Pose } from "@aurahouse/protocol";

let pending: Pose | null = null;

export function setCorrection(pose: Pose) {
  pending = pose;
}

// Returns the waiting correction (if any) and empties the mailbox.
export function takeCorrection(): Pose | null {
  const pose = pending;
  pending = null;
  return pose;
}
