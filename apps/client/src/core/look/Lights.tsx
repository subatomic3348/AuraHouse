// The lighting of every Space (docs/art-style.md, "Sun" and "Sky fill"). It never moves.
//
// - Sun: a directional light, parallel rays like real sunlight, warm white, from high up
//   and to the side, so each side of an object falls in a different toon band.
// - Sky fill: a hemisphere light, which lights faces pointing up with the sky colour and
//   faces pointing down with the ground colour. Shadowed sides stay coloured, not grey.
import { LIGHT } from "./palette";

const SUN_INTENSITY = 0.85;
const SKY_FILL_INTENSITY = 0.65;

export function Lights() {
  return (
    <>
      <directionalLight color={LIGHT.sun} intensity={SUN_INTENSITY} position={[8, 14, 5]} />
      <hemisphereLight args={[LIGHT.skyFill, LIGHT.groundFill, SKY_FILL_INTENSITY]} />
    </>
  );
}
