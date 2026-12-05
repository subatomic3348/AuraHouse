// Numbers the movement feature shares between client and server. Phase 1 Task 5 only uses
// them on the client (your own avatar); Task 6 adds the movement:* messages here and the
// server checks moves with these same numbers, so both sides always agree.

// How fast an avatar walks, and runs while Shift is held, in meters (= voxels) per second.
export const WALK_SPEED = 4;
export const RUN_SPEED = 7;

// Half the avatar's width, in meters. An avatar's centre must stay at least this far from
// the edge of the Space, so its body never pokes out over the border.
export const AVATAR_RADIUS = 0.4;
