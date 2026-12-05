// The avatar, built in our art style (true voxels): only axis-aligned boxes with flat
// colours. It is drawn facing +z, with its feet at y = 0 of its own group, so the parent
// can place it with one position and turn it with one rotation.
//
//        ┌──┐        head   0.5 × 0.5 × 0.5   (headColor, two dark eye pixels on the front)
//      ┌─┴──┴─┐
//      │ │  │ │      body   0.6 × 0.6 × 0.3   (bodyColor), arms 0.2 × 0.6 × 0.2 on its sides
//      └─┬──┬─┘
//        │  │        legs   0.25 × 0.7 × 0.25 (darker)
//                    total height 1.8 m
//
// Arms and legs hang from a pivot (a <group>) at the shoulder / hip, so rotating the group
// swings the limb like a pendulum instead of spinning it around its middle.
import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { AvatarAppearance } from "@aurahouse/protocol";
import { LIMB_SWING_ANGLE, LIMB_SWING_PER_METER, TURN_SHARPNESS } from "./config";
import { damp } from "./math";

const LEG_COLOR = "#2d3142";
const EYE_COLOR = "#1b1b1b";

type Vec = [number, number, number];

// One box: `size` in meters, `position` of its centre.
function Box({ size, position, color }: { size: Vec; position: Vec; color: string }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

// The walk cycle of one avatar: how far through it the limbs are (radians, grows as it
// walks) and the resulting swing angle that VoxelAvatar shows.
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

export function VoxelAvatar({ appearance, walk }: Props) {
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);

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
      {/* Legs: pivot at the hip (y = 0.7), the box hangs 0.35 below it. */}
      <group ref={leftLeg} position={[0.15, 0.7, 0]}>
        <Box size={[0.25, 0.7, 0.25]} position={[0, -0.35, 0]} color={LEG_COLOR} />
      </group>
      <group ref={rightLeg} position={[-0.15, 0.7, 0]}>
        <Box size={[0.25, 0.7, 0.25]} position={[0, -0.35, 0]} color={LEG_COLOR} />
      </group>

      {/* Body: from y = 0.7 to 1.3. */}
      <Box size={[0.6, 0.6, 0.3]} position={[0, 1.0, 0]} color={appearance.bodyColor} />

      {/* Arms: pivot at the shoulder (y = 1.3), next to the body. */}
      <group ref={leftArm} position={[0.4, 1.3, 0]}>
        <Box size={[0.2, 0.6, 0.2]} position={[0, -0.3, 0]} color={appearance.bodyColor} />
      </group>
      <group ref={rightArm} position={[-0.4, 1.3, 0]}>
        <Box size={[0.2, 0.6, 0.2]} position={[0, -0.3, 0]} color={appearance.bodyColor} />
      </group>

      {/* Head: from y = 1.3 to 1.8. Eyes stick out 1 cm from its front face (z = 0.25). */}
      <Box size={[0.5, 0.5, 0.5]} position={[0, 1.55, 0]} color={appearance.headColor} />
      <Box size={[0.08, 0.08, 0.02]} position={[0.11, 1.6, 0.26]} color={EYE_COLOR} />
      <Box size={[0.08, 0.08, 0.02]} position={[-0.11, 1.6, 0.26]} color={EYE_COLOR} />
    </group>
  );
}
