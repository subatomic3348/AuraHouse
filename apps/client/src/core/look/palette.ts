// The AuraHouse colour palette (docs/art-style.md, "Colour palette"). These hex values are
// the only colours allowed in the world: pick them here by name, never type a hex value in
// a feature. A new colour is added to art-style.md first, then here.

// World: ground, buildings, props, sky.
export const PALETTE = {
  grass: "#7CC75A",
  grassShade: "#5DBD52",
  foliage: "#4FAE46",
  soil: "#9A6A43",
  pathSand: "#ECD9A8",
  stone: "#A8A39A",
  wood: "#8A5A3B",
  wallCream: "#F5E6C8",
  roofRed: "#E0553F",
  water: "#5BBBE8",
  glass: "#9FDCF5",
  lampGlow: "#FFE08A",
  outline: "#221A2E",
  sky: "#A6DCF5",
} as const;

// Avatar skin tones, light to dark (offer all 8, no default).
export const SKIN = ["#FBE0CC", "#F3CFB0", "#E9B98F", "#D9A07A", "#C68A5E", "#A8724C", "#7E5234", "#5A3A26"] as const;

// Avatar hair colours.
export const HAIR = [
  "#161616",
  "#3B2A20",
  "#6B4428",
  "#B5713A",
  "#E8C35A",
  "#E9E4DA",
  "#E86A9A",
  "#5B8DEF",
  "#6FCF7E",
  "#9B6AD6",
] as const;

// Clothing colours. An org's accent colour is also picked from this list.
export const CLOTHING = {
  teal: "#1F9E8A",
  sunflower: "#F2C230",
  orange: "#E8743A",
  cherry: "#D94F5C",
  blue: "#3E7BD6",
  grape: "#6A4AA0",
  navy: "#2D3A5C",
  khaki: "#B9A77C",
  white: "#F6F6F6",
  charcoal: "#3A3A48",
} as const;

// The clothing colours as a list (for pickers and nearestColor). The cast only tells
// TypeScript what we can see above: the list has at least one entry.
type ClothingColor = (typeof CLOTHING)[keyof typeof CLOTHING];
export const CLOTHING_COLORS = Object.values(CLOTHING) as [ClothingColor, ...ClothingColor[]];

// 2D interface colours (panels, buttons, name tags).
export const UI = {
  panel: "#FFF8EC",
  panelBorder: "#221A2E",
  primaryButton: "#F2C230",
  primaryButtonText: "#3A2A20",
  confirm: "#6FCF7E",
  danger: "#E0553F",
  nameTag: "#2B2540",
} as const;

// Lights are not surface colours, but they are fixed values from the style guide too
// ("Shading, outlines and lighting").
export const LIGHT = {
  sun: "#FFF4E0",
  skyFill: "#E8F4FF",
  groundFill: "#6A7A4A",
} as const;

// Any colour a 3D surface may use. TypeScript then refuses a typed-in hex like "#123456".
export type PaletteColor =
  | (typeof PALETTE)[keyof typeof PALETTE]
  | (typeof SKIN)[number]
  | (typeof HAIR)[number]
  | (typeof CLOTHING)[keyof typeof CLOTHING];

// The colour in `choices` closest to `hex` (straight-line distance between the red, green
// and blue values). Used where a colour comes from outside the palette, like an avatar
// colour saved before the palette existed: we draw the nearest palette colour instead.
export function nearestColor<T extends string>(hex: string, choices: readonly [T, ...T[]]): T {
  const [r, g, b] = toRgb(hex);
  let best = choices[0];
  let bestDistance = Infinity;
  for (const choice of choices) {
    const [cr, cg, cb] = toRgb(choice);
    const distance = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
    if (distance < bestDistance) {
      best = choice;
      bestDistance = distance;
    }
  }
  return best;
}

// "#7cc75a" -> [124, 199, 90]: the red, green and blue values (0..255).
function toRgb(hex: string): [number, number, number] {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16);
  return [channel(1), channel(3), channel(5)];
}
