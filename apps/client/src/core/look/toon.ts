// The one toon material of AuraHouse (docs/art-style.md, "Shading, outlines and lighting").
//
// A normal material shades smoothly from light to dark. MeshToonMaterial instead looks the
// brightness up in a small "gradient map" texture. Ours has only 3 pixels (dark 43%, mid
// 74%, light 100%), so every surface gets exactly 3 flat bands of light: the cartoon look.
// NearestFilter stops the GPU from blending neighbouring pixels, which would bring the
// smooth shading back.
import {
  Color,
  DataTexture,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  UnsignedByteType,
} from "three";
import type { PaletteColor } from "./palette";

const STEPS = [0.43, 0.74, 1.0];

function makeGradientMap(): DataTexture {
  // One byte (0..255) per step; RedFormat = a single brightness channel.
  const data = new Uint8Array(STEPS.map((s) => Math.round(s * 255)));
  const texture = new DataTexture(data, STEPS.length, 1, RedFormat, UnsignedByteType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

// Shared by every toon material in the app.
export const TOON_GRADIENT = makeGradientMap();

// One material per colour, made on first use and reused after that. Every grass tile then
// shares the same material, which lets the renderer batch them (cheaper on phones).
const cache = new Map<PaletteColor, MeshToonMaterial>();

export function toonMaterial(color: PaletteColor): MeshToonMaterial {
  let material = cache.get(color);
  if (!material) {
    material = new MeshToonMaterial({ color: new Color(color), gradientMap: TOON_GRADIENT });
    cache.set(color, material);
  }
  return material;
}

// For things that give light, like a lamp (docs/art-style.md, "Glow"): an unlit material,
// always at full brightness, so it looks switched on.
const glowCache = new Map<PaletteColor, MeshBasicMaterial>();

export function glowMaterial(color: PaletteColor): MeshBasicMaterial {
  let material = glowCache.get(color);
  if (!material) {
    material = new MeshBasicMaterial({ color: new Color(color) });
    glowCache.set(color, material);
  }
  return material;
}
