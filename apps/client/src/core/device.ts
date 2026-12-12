// Is this a phone (or tablet)? Used to pick cheaper settings (docs/art-style.md, "Phone
// performance budget").
//
// "pointer: coarse" means the main way to point is imprecise: a finger, not a mouse. That's
// a better test than the screen size (a small laptop window isn't a phone) or the browser's
// name (which lies). Checked once at start-up.
export const IS_PHONE = window.matchMedia("(pointer: coarse)").matches;
