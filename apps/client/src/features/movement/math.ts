// Small maths helpers shared by your own avatar (MovementScene) and the others
// (RemotePlayers). Plain functions, no three.js or React.

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// A "lerp factor" for smoothing that gives the same result at any frame rate.
// Each frame we move a fraction t of the remaining gap: value += (target - value) * t.
// A fixed t (say 0.1) would close the gap twice as fast at 120 fps as at 60 fps. With
// t = 1 - e^(-sharpness·dt), the gap left after one second is always e^(-sharpness),
// however many frames that second was cut into.
export const damp = (sharpness: number, dt: number) => 1 - Math.exp(-sharpness * dt);

// Turns an angle into the same direction expressed between -π and π.
// E.g. 3π/2 (270°) becomes -π/2 (-90°).
export const wrapAngle = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

// Move angle `current` a fraction t (0..1) towards `target`, the short way round the circle.
// Without wrapping, turning from 170° to -170° would spin 340° the long way instead of 20°.
// The result is wrapped too, so it always stays between -π and π (the server only accepts
// rotations in that range). Used both for smooth turning and for interpolating between two
// snapshots.
export const turnTowards = (current: number, target: number, t: number) =>
  wrapAngle(current + wrapAngle(target - current) * t);

// Plain linear interpolation: t = 0 gives a, t = 1 gives b, t = 0.5 halfway.
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
