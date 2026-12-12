// The shared look of AuraHouse: palette colours, the toon material, outlines and lights.
// Features import from here ("../../core/look") instead of making their own materials.
export { PALETTE, SKIN, HAIR, CLOTHING, CLOTHING_COLORS, UI, LIGHT, nearestColor, type PaletteColor } from "./palette";
export { TOON_GRADIENT, toonMaterial, glowMaterial } from "./toon";
export { Outline } from "./Outline";
export { Lights } from "./Lights";
export { avatarColorsFor, hashString, type AvatarColors } from "./avatarColors";
export { ToonAvatar, type WalkCycle } from "./ToonAvatar";
export { ToonModel } from "./ToonModel";
