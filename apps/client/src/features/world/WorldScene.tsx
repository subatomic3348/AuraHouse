// World SceneLayer: the starter plaza, sized to the current Space. The ground, lamp posts
// and benches are simple shapes; the models around the edges come from the kit's catalog.
import { useMemo } from "react";
import type { SpaceInfo } from "@aurahouse/protocol";
import { ToonModel } from "../../core/look";
import { useSpaceStore } from "../../core/space";
import { useModelUrls } from "./catalog";
import { Ground } from "./Ground";
import { benchSpots, edgeSpots, lampSpots } from "./layout";
import { Benches, LampPosts } from "./Props";

export function WorldScene() {
  const space = useSpaceStore((s) => s.space);
  // Nothing to draw until we have joined a Space. key: another Space gets a fresh plaza.
  return space && <Plaza key={space.id} size={space.size} />;
}

function Plaza({ size }: { size: SpaceInfo["size"] }) {
  const urls = useModelUrls();
  const spots = useMemo(() => ({ edge: edgeSpots(size), lamps: lampSpots(size), benches: benchSpots(size) }), [size]);

  return (
    <>
      <Ground size={size} />
      <LampPosts spots={spots.lamps} />
      <Benches spots={spots.benches} />
      {/* Go round the ring handing out the models in turn (% starts again at the first). */}
      {spots.edge.map((spot, i) => {
        const url = urls[i % urls.length];
        return url && <ToonModel key={i} url={url} position={[spot.x, 0, spot.z]} rotation={[0, spot.turn, 0]} />;
      })}
    </>
  );
}
