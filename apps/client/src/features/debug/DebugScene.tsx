// Debug SceneLayer: an FPS panel in the top-left corner (click it to switch to ms / MB), only
// while developing. import.meta.env.DEV is true under `pnpm dev` and false in a production
// build (`pnpm build`), where Vite also leaves the panel's code out.
import { Stats } from "@react-three/drei";

export function DebugScene() {
  return import.meta.env.DEV ? <Stats /> : null;
}
