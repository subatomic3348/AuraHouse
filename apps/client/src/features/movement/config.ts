// Client-only tunables for movement: how the camera and the avatar *feel*. The numbers the
// server must agree on (walk/run speed, avatar radius) live in @aurahouse/protocol instead.

// --- Frame time ---
// Longest frame step we simulate, in seconds. If the tab was in the background for 3 s,
// the next frame's dt would be 3 s and you'd jump 12 m; capping it avoids that.
export const MAX_FRAME_DT = 0.1;

// --- Camera ---
// The raised follow camera from docs/art-style.md ("Camera and world scale"). The server
// never sees the camera, so these live here, not in @aurahouse/protocol.
const DEG = Math.PI / 180; // multiply degrees by this to get radians

// Lens: field of view in degrees, top to bottom. Narrow (30°) looks almost isometric but
// keeps some depth.
export const CAMERA_FOV = 30;
// How steeply the camera looks down at the avatar: 0 = level, 90° = straight down. 50° is
// the resting view. Dragging up/down tilts it within MIN..MAX to peek ahead; on release it
// springs back to 50°.
export const CAMERA_PITCH = 50 * DEG;
export const CAMERA_PITCH_MIN = 15 * DEG;
export const CAMERA_PITCH_MAX = 70 * DEG;
// Turn around the avatar (yaw): where it starts, and how far one Q / E press turns it.
// Turns snap in 90° steps so rooms always line up one of the same 4 ways.
export const CAMERA_START_YAW = 45 * DEG;
export const CAMERA_TURN_STEP = 90 * DEG;
// The camera looks at a point this high above the avatar's feet (about its chest).
export const CAMERA_TARGET_HEIGHT = 1.0;
// Distance from that point to the camera, in meters: start value and wheel-zoom limits.
// With the narrow lens, 35 m shows about 33 × 24 m of floor: a whole 32 × 32 m Space.
export const CAMERA_DISTANCE = 18;
export const CAMERA_DISTANCE_MIN = 9;
export const CAMERA_DISTANCE_MAX = 35;
// Radians the camera turns per pixel of left-drag. On release it glides to the nearest
// 90° step, so a drag is just a looser way to pick one of the 4 turns.
export const DRAG_SENSITIVITY = 0.005;
// Meters zoomed per unit of wheel scroll (one mouse-wheel notch is ~100 units).
export const ZOOM_SENSITIVITY = 0.01;
// How quickly things catch up with where they should be. Higher = snappier (see "damp" in
// math.ts). Follow at 7 = about 0.15 s lag behind the avatar, soft but not floaty.
export const CAMERA_FOLLOW_SHARPNESS = 7;
export const CAMERA_TURN_SHARPNESS = 8; // also used for tilt
export const CAMERA_ZOOM_SHARPNESS = 8;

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
