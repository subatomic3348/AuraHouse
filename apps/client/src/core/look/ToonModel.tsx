// Draws a .glb model from public/assets in our cartoon look:
//
//   <ToonModel url="/assets/plaza/tree.glb" position={[2, 0, 3]} />
//
// Three steps:
// 1. Load. useGLTF downloads and reads the file once and remembers it, however many copies
//    are on screen.
// 2. Clone. A three.js object can only be in one place, so each copy gets its own clone.
//    The heavy part (the shapes) is still shared between clones.
// 3. Swap materials. Models come with realistic materials; each is replaced by a toon one
//    with the same colour and texture, and every shape gets the dark outline.
import { Component, Fragment, Suspense, useMemo, type ReactNode } from "react";
import { createPortal, type ThreeElements } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Mesh, MeshToonMaterial, type Material, type MeshStandardMaterial } from "three";
import { Outline } from "./Outline";
import { TOON_GRADIENT } from "./toon";

// Outline thickness in metres.
const OUTLINE = 0.03;

type ToonModelProps = ThreeElements["group"] & { url: string };

// While a model loads, or if its file is missing or broken, nothing is drawn for it and the
// rest of the world carries on. The <group> takes position, rotation, etc.
export function ToonModel({ url, ...groupProps }: ToonModelProps) {
  return (
    <group {...groupProps}>
      <SkipOnError key={url} url={url}>
        <Suspense fallback={null}>
          <LoadedModel url={url} />
        </Suspense>
      </SkipOnError>
    </group>
  );
}

function LoadedModel({ url }: { url: string }) {
  // false = no Draco, a compression we don't use (its decoder would come from Google's
  // servers). Our pipeline compresses with meshopt, which is on by default.
  const { scene } = useGLTF(url, false);

  // useMemo: make the clone once per loaded model, not on every render.
  const { model, meshes } = useMemo(() => {
    const model = scene.clone(true);
    model.updateMatrixWorld(true);
    const meshes: { mesh: Mesh; scale: number }[] = [];
    model.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const material: Material | Material[] = object.material;
      object.material = Array.isArray(material) ? material.map(toToon) : toToon(material);
      // How much the model's own nodes enlarge this shape, so its outline can be thinned to
      // match (the thickness is in the shape's own units).
      meshes.push({ mesh: object, scale: object.matrixWorld.getMaxScaleOnAxis() || 1 });
    });
    return { model, meshes };
  }, [scene]);

  return (
    <>
      {/* <primitive> puts an existing three.js object in the scene. dispose={null}: the
          shapes are shared with the other clones, so don't free them with this one. */}
      <primitive object={model} dispose={null} />
      {/* createPortal adds JSX inside an object we didn't write as JSX: here, an outline
          inside each of the model's shapes. */}
      {meshes.map(({ mesh, scale }) => (
        <Fragment key={mesh.uuid}>{createPortal(<Outline thickness={OUTLINE / scale} />, mesh)}</Fragment>
      ))}
    </>
  );
}

// One toon material per original material, so all clones share it. A WeakMap forgets an
// entry by itself when the original material is gone.
const toonVersions = new WeakMap<Material, MeshToonMaterial>();

function toToon(original: Material): MeshToonMaterial {
  let toon = toonVersions.get(original);
  if (!toon) {
    // .glb files always load as MeshStandardMaterial, or as MeshBasicMaterial (unlit), which
    // has no emissive or flatShading; hence Partial.
    const source = original as Material & Partial<MeshStandardMaterial>;
    toon = new MeshToonMaterial({
      name: source.name,
      gradientMap: TOON_GRADIENT,
      color: source.color,
      map: source.map ?? null, // the texture image
      vertexColors: source.vertexColors, // colours painted on the shape itself
      transparent: source.transparent,
      opacity: source.opacity,
      alphaTest: source.alphaTest, // cut-out leaves
      side: source.side,
    });
    if (source.emissive) toon.emissive.copy(source.emissive);
    if (source.emissiveMap) toon.emissiveMap = source.emissiveMap;
    toonVersions.set(original, toon);
  }
  return toon;
}

// An "error boundary": if anything inside it throws while rendering (here: a model that
// can't load), React draws nothing instead of crashing the whole canvas. React only offers
// this as a class component.
class SkipOnError extends Component<{ url: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn(`[look] could not load model ${this.props.url}:`, error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
