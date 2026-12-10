// The avatar placeholder in our art style (docs/art-style.md, "Characters"): a 1.9 m chibi
// figure made of spheres and cylinders, toon-shaded with dark outlines. Our real character
// models replace it in Phase 3. It is drawn facing +z, with its feet at y = 0 of its own
// group, so the parent can place it with one position and turn it with one rotation.
//
// It lives in core (not in a feature) because more than one feature draws avatars, and
// features may import core but not each other.
//
//         .-""-.       hair   short and messy with a fringe, colour from the user id
//        /      \      head   sphere, 0.8 m across (42% of the height), skin colour from
//       |  o  o  |            the user id, two dark oval eyes on the front
//        \      /
//      o _'-..-'_ o    hands  small spheres at the end of the arms, skin colour
//       / |    | \     body   cylinder, narrower at the top (pear shape), and arms: the
//         |____|              chosen body colour, snapped to the nearest clothing colour
//          |  |        legs   short cylinders, navy, with rounded charcoal shoes
//         (_)(_)
//
// Motion: arms and legs swing from a pivot at the shoulder / hip, as far as the walk cycle
// says (worked out by the movement feature). Standing still, the upper body breathes: it
// rises and falls a few millimetres and the chest swells a little.
import { useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { AvatarAppearance } from "@aurahouse/protocol";
import { avatarColorsFor, hashString } from "./avatarColors";
import { Outline } from "./Outline";
import { CLOTHING, CLOTHING_COLORS, nearestColor, PALETTE, type PaletteColor } from "./palette";
import { toonMaterial } from "./toon";

const LEG_COLOR = CLOTHING.navy;
const SHOE_COLOR = CLOTHING.charcoal;
// Eyes use the outline colour: the style never uses pure black.
const EYE_COLOR = PALETTE.outline;
// Outline thickness for avatar parts, in metres (they are all small).
const OUTLINE = 0.02;

// Idle breathing: one breath every BREATH_SECONDS; the upper body rises BREATH_RISE metres
// and the chest grows by BREATH_SWELL (2%) at the top of a breath. It fades in and out at
// BREATH_FADE_SHARPNESS when you stop or start walking.
const BREATH_SECONDS = 3;
const BREATH_RISE = 0.015;
const BREATH_SWELL = 0.02;
const BREATH_FADE_SHARPNESS = 4;

// The walk cycle of one avatar: how far through it the limbs are (radians, grows as it
// walks; 0 = standing still) and the swing angle the limbs show. The movement feature
// advances it every frame; this component only reads it.
export type WalkCycle = { phase: number; swing: number };

type Vec = [number, number, number];

type PartProps = {
  color: PaletteColor;
  position: Vec;
  scale?: Vec;
  rotation?: Vec;
  outline?: boolean;
  // The shape: one geometry element, e.g. <sphereGeometry args={[0.4, 24, 16]} />.
  children: ReactNode;
};

// One body part: a shape in the shared toon material, with an outline unless it is a tiny
// detail like an eye.
function Part({ color, position, scale, rotation, outline = true, children }: PartProps) {
  return (
    <mesh position={position} scale={scale} rotation={rotation} material={toonMaterial(color)}>
      {children}
      {outline && <Outline thickness={OUTLINE} />}
    </mesh>
  );
}

// Tufts of hair: flattened balls, deliberately uneven so the hairline isn't a straight rim
// (a smooth dome with a straight rim looks like a cap). `tilt` leans a tuft sideways.
const HAIR_TUFTS: { position: Vec; stretch: Vec; tilt: number }[] = [
  // Fringe across the forehead, swept to one side; it ends just above the eyes.
  { position: [-0.25, 1.7, 0.24], stretch: [1.2, 1, 1], tilt: 0.7 },
  { position: [-0.09, 1.75, 0.31], stretch: [1.6, 1, 1], tilt: 0.35 },
  { position: [0.12, 1.74, 0.31], stretch: [1.5, 1, 1], tilt: -0.25 },
  { position: [0.27, 1.68, 0.22], stretch: [1.1, 1, 1], tilt: -0.7 },
  // Messy locks over the crown, low and spread out (bunched together they look like a bun).
  { position: [-0.22, 1.83, 0.06], stretch: [1.7, 0.9, 1.6], tilt: 0.6 },
  { position: [0.04, 1.88, 0.06], stretch: [1.9, 0.9, 1.6], tilt: -0.1 },
  { position: [0.24, 1.82, -0.02], stretch: [1.6, 0.9, 1.6], tilt: -0.7 },
  { position: [-0.08, 1.85, -0.17], stretch: [1.9, 1, 1.5], tilt: 0.25 },
  // Back of the head, in two rows, so it isn't a smooth ball.
  { position: [-0.24, 1.64, -0.3], stretch: [1.3, 1.8, 1], tilt: 0.3 },
  { position: [0.02, 1.62, -0.38], stretch: [1.5, 1.9, 1], tilt: 0 },
  { position: [0.25, 1.64, -0.29], stretch: [1.3, 1.8, 1], tilt: -0.3 },
  { position: [-0.25, 1.28, -0.24], stretch: [1.2, 1.8, 1], tilt: -0.3 },
  { position: [-0.09, 1.21, -0.28], stretch: [1.2, 1.9, 1], tilt: -0.1 },
  { position: [0.1, 1.23, -0.28], stretch: [1.2, 1.8, 1], tilt: 0.15 },
  { position: [0.26, 1.29, -0.23], stretch: [1.2, 1.8, 1], tilt: 0.3 },
];

// Short messy hair. The base is part of a sphere slightly bigger than the head, tipped far
// back: it starts above the forehead, comes down past the ears and reaches the neck.
// (sphereGeometry's last two numbers say which slice to build, from the top down.)
function Hair({ color }: { color: PaletteColor }) {
  return (
    <>
      <Part color={color} position={[0, 1.5, 0]} rotation={[-0.75, 0, 0]}>
        <sphereGeometry args={[0.44, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
      </Part>
      {HAIR_TUFTS.map(({ position, stretch, tilt }, i) => (
        <Part key={i} color={color} position={position} scale={stretch} rotation={[0, 0, tilt]}>
          <sphereGeometry args={[0.1, 12, 8]} />
        </Part>
      ))}
    </>
  );
}

type Props = {
  // Picks skin tone and hair colour (the same on every screen). Missing while we don't
  // know who this is yet: then the first skin tone and hair colour are used.
  userId: string | undefined;
  appearance: AvatarAppearance;
  // The walk cycle (see WalkCycle). A ref, so changing it every frame never re-renders this
  // component.
  walk: RefObject<WalkCycle>;
};

export function ToonAvatar({ userId, appearance, walk }: Props) {
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  // Everything above the hips, so breathing can lift it as one piece.
  const upperBody = useRef<Group>(null);
  const torso = useRef<Group>(null);
  // How much breathing shows: 1 standing still, 0 walking, gliding in between.
  const breathing = useRef(1);

  const { skin, hair } = avatarColorsFor(userId ?? "");
  const shirt = nearestColor(appearance.bodyColor, CLOTHING_COLORS);
  // Start each avatar at a different point of its breath, so a crowd doesn't breathe in sync.
  const breathOffset = ((hashString(userId ?? "") >>> 16) % 1000) / 1000;

  useFrame(({ clock }, delta) => {
    const w = walk.current;

    // Limbs: copy the swing angle on. Opposite arm and leg swing together (left leg forward
    // = right arm forward), like people walk.
    const a = w.swing;
    if (leftLeg.current) leftLeg.current.rotation.x = a;
    if (rightLeg.current) rightLeg.current.rotation.x = -a;
    if (leftArm.current) leftArm.current.rotation.x = -a;
    if (rightArm.current) rightArm.current.rotation.x = a;

    // Breathing: glide its strength towards 1 when standing (phase 0), 0 when walking.
    const goal = w.phase === 0 ? 1 : 0;
    breathing.current += (goal - breathing.current) * (1 - Math.exp(-BREATH_FADE_SHARPNESS * delta));
    // A sine wave from 0 (breathed out) to 1 (breathed in), one cycle per breath.
    const breath = (1 - Math.cos(2 * Math.PI * (clock.elapsedTime / BREATH_SECONDS + breathOffset))) / 2;
    const amount = breath * breathing.current;
    if (upperBody.current) upperBody.current.position.y = amount * BREATH_RISE;
    if (torso.current) torso.current.scale.set(1 + amount * BREATH_SWELL, 1, 1 + amount * BREATH_SWELL);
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

      <group ref={upperBody}>
        {/* Body: from y = 0.5 to 1.1, narrower at the top (radius 0.22) than at the bottom
            (0.28). Inside its own group so breathing can widen it. */}
        <group ref={torso} position={[0, 0.8, 0]}>
          <Part color={shirt} position={[0, 0, 0]}>
            <cylinderGeometry args={[0.22, 0.28, 0.6, 16]} />
          </Part>
        </group>

        {/* Arms: pivot at the shoulder (y = 1.02), next to the body; a round hand at the
            end reaches about mid-thigh. */}
        {[0.31, -0.31].map((x) => (
          <group key={x} ref={x > 0 ? leftArm : rightArm} position={[x, 1.02, 0]}>
            <Part color={shirt} position={[0, -0.24, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.48, 10]} />
            </Part>
            <Part color={skin} position={[0, -0.54, 0]}>
              <sphereGeometry args={[0.09, 12, 8]} />
            </Part>
          </group>
        ))}

        {/* Head: a sphere from y = 1.1 to 1.9. */}
        <Part color={skin} position={[0, 1.5, 0]}>
          <sphereGeometry args={[0.4, 24, 16]} />
        </Part>

        <Hair color={hair} />

        {/* Eyes: tall flattened ovals sitting on the front of the head (z ≈ 0.37), no
            outline. */}
        {[0.13, -0.13].map((x) => (
          <Part key={x} color={EYE_COLOR} position={[x, 1.53, 0.36]} scale={[0.8, 1.3, 0.5]} outline={false}>
            <sphereGeometry args={[0.05, 10, 8]} />
          </Part>
        ))}
      </group>
    </group>
  );
}
