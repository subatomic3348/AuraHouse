// The walk cycle: how far an avatar's arms and legs swing. The avatar model itself lives in
// core (core/look/ToonAvatar.tsx) and only *shows* the swing; working it out from how far
// someone walked is movement's job, so that part stays here.
import type { WalkCycle } from "../../core/look";
import { LIMB_SWING_ANGLE, LIMB_SWING_PER_METER, TURN_SHARPNESS } from "./config";
import { damp } from "./math";

// Advance a walk cycle by one frame. The swing is a sine wave driven by distance walked, not
// by time, so legs go faster when running and stop when the avatar stops (or walks into a
// wall). Used for your own avatar and for the others alike.
export function stepWalkCycle(walk: WalkCycle, movedMeters: number, dt: number) {
  if (movedMeters > 0) {
    walk.phase += movedMeters * LIMB_SWING_PER_METER;
    walk.swing = Math.sin(walk.phase) * LIMB_SWING_ANGLE;
  } else {
    walk.phase = 0;
    walk.swing *= 1 - damp(TURN_SHARPNESS, dt); // ease limbs back to straight
  }
}
