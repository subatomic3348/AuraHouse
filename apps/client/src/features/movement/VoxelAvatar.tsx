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

type Props = {
  appearance: AvatarAppearance;
  // Current limb swing angle in radians, written by the movement loop. A ref, so changing
  // it every frame never re-renders this component.
  swing: RefObject<number>;
};

export function VoxelAvatar({ appearance, swing }: Props) {
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);

  // Every frame: copy the swing angle onto the limbs. Opposite arm and leg swing together
  // (left leg forward = right arm forward), like people walk.
  useFrame(() => {
    const a = swing.current;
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
