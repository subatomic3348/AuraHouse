// Top-level page: hands the enabled features to the core FeatureHost, which renders the
// 3D canvas and the HUD. This file (not core) is where features get wired in.
import { FeatureHost } from "./core/FeatureHost";
import { features } from "./features";

export function App() {
  return <FeatureHost features={features} />;
}
