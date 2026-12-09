// Client-only tunables for movement: how the camera and the avatar *feel*. The numbers the
// server must agree on (walk/run speed, avatar radius) live in @aurahouse/protocol instead.

// --- Frame time ---
// Longest frame step we simulate, in seconds. If the tab was in the background for 3 s,
// the next frame's dt would be 3 s and you'd jump 12 m; capping it avoids that.
export const MAX_FRAME_DT = 0.1;

// --- Camera ---
// The camera looks at a point this high above the avatar's feet (about its chest/head).
export const CAMERA_TARGET_HEIGHT = 1.2;
// Distance from that point to the camera, in meters: start value and scroll-zoom limits.
export const CAMERA_DISTANCE = 7;
export const CAMERA_DISTANCE_MIN = 3;
export const CAMERA_DISTANCE_MAX = 15;
// Pitch = how far above the avatar the camera sits, as an angle (radians) up from level.
// 0 would be level with the target, π/2 straight down from above.
export const CAMERA_PITCH = 0.45;
export const CAMERA_PITCH_MIN = 0.1;
export const CAMERA_PITCH_MAX = 1.3;
// Radians the camera turns per pixel of mouse drag.
export const DRAG_SENSITIVITY = 0.005;
// Meters zoomed per unit of wheel scroll (one mouse-wheel notch is ~100 units).
export const ZOOM_SENSITIVITY = 0.01;
// How quickly the camera catches up with the avatar. Higher = snappier (see "damp" in
// MovementScene). At 10, it covers ~63% of the gap in 0.1 s.
export const CAMERA_FOLLOW_SHARPNESS = 10;

// --- Avatar ---
// How quickly the avatar turns to face the way it walks. Higher = snappier.
export const TURN_SHARPNESS = 15;
// Leg/arm swing while walking: largest angle (radians) and how many radians of the swing
// cycle pass per meter walked. Tied to distance, so running swings faster for free.
export const LIMB_SWING_ANGLE = 0.6;
export const LIMB_SWING_PER_METER = 3.5;
// Height of the name tag's centre above the avatar's feet, in meters. The avatar is 1.9 m
// tall, so this leaves a small gap above its head.
export const NAME_TAG_HEIGHT = 2.25;

// --- Sending to the server ---
// Smallest change worth a movement:update. Below these, the pose counts as "not moved",
// so standing still sends nothing (the avatar's turn smoothing never quite reaches 0).
export const SEND_MIN_DISTANCE = 0.001; // meters
export const SEND_MIN_TURN = 0.01; // radians (about half a degree)

// --- Other players (see remotes.ts) ---
// How much each snapshot moves our estimate of the server's clock (0..1). Small = calm: one
// late snapshot barely shifts it, so network jitter doesn't make other avatars jerk.
export const CLOCK_OFFSET_SMOOTHING = 0.1;
// A snapshot arriving more than this many ticks after the previous one for the same player
// means they were standing still in between (the server only sends changes).
export const IDLE_GAP_TICKS = 1.5;
