// The plaza's lamp posts and benches, built from simple shapes.
//
// They use "instancing": the graphics card draws every copy of a shape in one go. Each part
// below (say, "bench seat") costs one draw call plus one for its outline, whether there are
// 4 benches or 400.
import { useLayoutEffect, useRef } from "react";
import {
  CylinderGeometry,
  Object3D,
  SphereGeometry,
  type BufferGeometry,
  type InstancedMesh,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CLOTHING, glowMaterial, Outline, PALETTE, toonMaterial } from "../../core/look";
import type { Spot } from "./layout";

// Shapes, made once. Sizes in metres; the last RoundedBox number is the bevel radius.
const LAMP_BASE = new CylinderGeometry(0.2, 0.26, 0.25, 16).translate(0, 0.125, 0);
const LAMP_POST = new CylinderGeometry(0.09, 0.09, 2.3, 12).translate(0, 1.4, 0);
const LAMP_BULB = new SphereGeometry(0.28, 20, 14).translate(0, 2.75, 0);
const LAMP_ROOF = new CylinderGeometry(0.06, 0.22, 0.16, 16).translate(0, 3.03, 0);

const BENCH_SEAT = new RoundedBoxGeometry(1.7, 0.14, 0.6, 2, 0.05).translate(0, 0.52, 0);
const BENCH_BACK = new RoundedBoxGeometry(1.7, 0.45, 0.14, 2, 0.05).translate(0, 0.9, -0.28);
const BENCH_LEG_LEFT = new RoundedBoxGeometry(0.2, 0.5, 0.5, 2, 0.04).translate(-0.6, 0.25, 0);
const BENCH_LEG_RIGHT = new RoundedBoxGeometry(0.2, 0.5, 0.5, 2, 0.04).translate(0.6, 0.25, 0);

export function LampPosts({ spots }: { spots: Spot[] }) {
  const metal = toonMaterial(CLOTHING.charcoal);
  return (
    <>
      <Copies spots={spots} geometry={LAMP_BASE} material={metal} />
      <Copies spots={spots} geometry={LAMP_POST} material={metal} />
      <Copies spots={spots} geometry={LAMP_BULB} material={glowMaterial(PALETTE.lampGlow)} />
      <Copies spots={spots} geometry={LAMP_ROOF} material={metal} />
    </>
  );
}

export function Benches({ spots }: { spots: Spot[] }) {
  const wood = toonMaterial(PALETTE.wood);
  const stone = toonMaterial(PALETTE.stone);
  return (
    <>
      <Copies spots={spots} geometry={BENCH_SEAT} material={wood} />
      <Copies spots={spots} geometry={BENCH_BACK} material={wood} />
      <Copies spots={spots} geometry={BENCH_LEG_LEFT} material={stone} />
      <Copies spots={spots} geometry={BENCH_LEG_RIGHT} material={stone} />
    </>
  );
}

// Draws one shape at every spot.
function Copies({ spots, geometry, material }: { spots: Spot[]; geometry: BufferGeometry; material: Material }) {
  const ref = useRef<InstancedMesh>(null);

  // An instanced mesh wants a "matrix" (position + turn, packed as numbers) per copy. We let
  // a throwaway Object3D do that maths. useLayoutEffect runs before anything is drawn.
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const helper = new Object3D();
    spots.forEach((spot, i) => {
      helper.position.set(spot.x, 0, spot.z);
      helper.rotation.y = spot.turn;
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    // How far the copies reach, so three.js knows when they are all off screen.
    mesh.computeBoundingSphere();
  }, [spots]);

  return (
    <instancedMesh ref={ref} args={[geometry, material, spots.length]}>
      <Outline />
    </instancedMesh>
  );
}
