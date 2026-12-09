// The avatar placeholder in our art style (docs/art-style.md, "Characters"): a 1.9 m chibi
// figure made of simple rounded shapes, toon-shaded with dark outlines. Our real character
// models replace it in Phase 3. It is drawn facing +z, with its feet at y = 0 of its own
// group, so the parent can place it with one position and turn it with one rotation.
//
//         .-""-.
//        /      \      head   sphere, 0.8 m across (42% of the height), skin colour,
//       |  o  o  |            two dark oval eyes on the front
//        \      /
//      o _'-..-'_ o    hands  small spheres at the end of the arms, skin colour
//       / |    | \     body   cylinder, narrower at the top (pear shape), body colour
//         |____|              arms in body colour
//          |  |        legs   short cylinders, navy, with rounded charcoal shoes
//         (_)(_)
//
// Colours: the body colour is snapped to the nearest clothing colour and the head colour to
// the nearest skin tone, so any saved appearance is drawn in palette colours.
//
// Arms and legs hang from a pivot (a <group>) at the shoulder / hip, so rotating the group
// swings the limb like a pendulum instead of spinning it around its middle.
import { useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { AvatarAppearance } from "@aurahouse/protocol";
import {
  CLOTHING,
  CLOTHING_COLORS,
  nearestColor,
  Outline,
  PALETTE,
  SKIN,
  toonMaterial,
  type PaletteColor,
} from "../../core/look";
import { LIMB_SWING_ANGLE, LIMB_SWING_PER_METER, TURN_SHARPNESS } from "./config";
import { damp } from "./math";

const LEG_COLOR = CLOTHING.navy;
const SHOE_COLOR = CLOTHING.charcoal;
// Eyes use the outline colour: the style never uses pure black.
const EYE_COLOR = PALETTE.outline;
// Outline thickness for avatar parts, in metres (they are all small).
const OUTLINE = 0.02;

type Vec = [number, number, number];

type PartProps = {
  color: PaletteColor;
  position: Vec;
  scale?: Vec;
  outline?: boolean;
  // The shape: one geometry element, e.g. <sphereGeometry args={[0.4, 24, 16]} />.
  children: ReactNode;
};

// One body part: a shape in the shared toon material, with an outline unless it is a tiny
// detail like an eye.
function Part({ color, position, scale, outline = true, children }: PartProps) {
  return (
    <mesh position={position} scale={scale} material={toonMaterial(color)}>
      {children}
      {outline && <Outline thickness={OUTLINE} />}
    </mesh>
  );
}

// The walk cycle of one avatar: how far through it the limbs are (radians, grows as it
// walks) and the resulting swing angle that ToonAvatar shows.
export type WalkCycle = { phase: number; swing: number };

// Advance a walk cycle by one frame. The swing is a sine wave driven by distance walked, not
// by time, so legs go faster when running and stop when the avatar stops (or walks into a
// wall). Used for your own avatar and for the others alike.
export function stepWalkCycle(walk: WalkCycle, movedMeters: number, dt: number) {
  if (movedMeters > 0) {
    walk.phase += movedMeters * LIMB_SWING_PER_METER;
    walk.swing = Math.sin(walk.phase) * LIMB_SWING_ANGLE;
  } else {
    walk.phase = 0;
    walk.swing *= 1 - damp(TURN_SHARPNESS, dt); // ease limbs back to straight
  }
}

type Props = {
  appearance: AvatarAppearance;
  // The walk cycle, advanced by the movement loop with stepWalkCycle. A ref, so changing
  // it every frame never re-renders this component.
  walk: RefObject<WalkCycle>;
};

export function ToonAvatar({ appearance, walk }: Props) {
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);

  const body = nearestColor(appearance.bodyColor, CLOTHING_COLORS);
  const skin = nearestColor(appearance.headColor, SKIN);

  // Every frame: copy the swing angle onto the limbs. Opposite arm and leg swing together
  // (left leg forward = right arm forward), like people walk.
  useFrame(() => {
    const a = walk.current.swing;
    if (leftLeg.current) leftLeg.current.rotation.x = a;
    if (rightLeg.current) rightLeg.current.rotation.x = -a;
    if (leftArm.current) leftArm.current.rotation.x = -a;
    if (rightArm.current) rightArm.current.rotation.x = a;
  });

  return (
    <group>
      {/* Legs: pivot at the hip (y = 0.5). Each leg hangs below it, with a shoe (a
          squashed sphere, a bit longer at the front) at the bottom. */}
      {[0.13, -0.13].map((x) => (
        <group key={x} ref={x > 0 ? leftLeg : rightLeg} position={[x, 0.5, 0]}>
          <Part color={LEG_COLOR} position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.4, 12]} />
          </Part>
          <Part color={SHOE_COLOR} position={[0, -0.43, 0.03]} scale={[1, 0.6, 1.4]}>
            <sphereGeometry args={[0.12, 12, 8]} />
          </Part>
        </group>
      ))}

      {/* Body: from y = 0.5 to 1.1, narrower at the top (radius 0.22) than at the bottom (0.28). */}
      <Part color={body} position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.22, 0.28, 0.6, 16]} />
      </Part>

      {/* Arms: pivot at the shoulder (y = 1.02), next to the body; a round hand at the end
          reaches about mid-thigh. */}
      {[0.31, -0.31].map((x) => (
        <group key={x} ref={x > 0 ? leftArm : rightArm} position={[x, 1.02, 0]}>
          <Part color={body} position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.48, 10]} />
          </Part>
          <Part color={skin} position={[0, -0.54, 0]}>
            <sphereGeometry args={[0.09, 12, 8]} />
          </Part>
        </group>
      ))}

      {/* Head: a sphere from y = 1.1 to 1.9. Eyes are tall flattened ovals sitting on its
          front surface (z ≈ 0.37), no outline. */}
      <Part color={skin} position={[0, 1.5, 0]}>
        <sphereGeometry args={[0.4, 24, 16]} />
      </Part>
      {[0.13, -0.13].map((x) => (
        <Part key={x} color={EYE_COLOR} position={[x, 1.53, 0.36]} scale={[0.8, 1.3, 0.5]} outline={false}>
          <sphereGeometry args={[0.05, 10, 8]} />
        </Part>
      ))}
    </group>
  );
}
