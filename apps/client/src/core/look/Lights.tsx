// The lighting of every Space (docs/art-style.md, "Sun" and "Sky fill"). It never moves.
//
// - Sun: a directional light, parallel rays like real sunlight, warm white, from high up
//   and to the side, so each side of an object falls in a different toon band.
// - Sky fill: a hemisphere light, which lights faces pointing up with the sky colour and
//   faces pointing down with the ground colour. Shadowed sides stay coloured, not grey.
import { LIGHT } from "./palette";

// three.js divides light by π (≈ 3.14) when it hits a surface, so a total of about π shows
// a fully lit surface in exactly its palette colour. More would wash it out to white.
const SUN_INTENSITY = 1.8;
const SKY_FILL_INTENSITY = 1.35;

export function Lights() {
  return (
    <>
      <directionalLight color={LIGHT.sun} intensity={SUN_INTENSITY} position={[8, 14, 5]} />
      <hemisphereLight args={[LIGHT.skyFill, LIGHT.groundFill, SKY_FILL_INTENSITY]} />
    </>
  );
}
