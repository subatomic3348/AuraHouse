// Reads the plaza's parts list, public/assets/plaza/catalog.json. To add a model: put its
// .glb next to catalog.json and add an entry there. No code changes needed.
import { useEffect, useState } from "react";

const KIT_URL = "/assets/plaza";

type CatalogPiece = {
  id: string;
  // The .glb file name; null = built from simple shapes in code (Props.tsx).
  file: string | null;
  // Floor space it takes, in metres (x, z).
  gridSize: [number, number];
  // Which parts can be recoloured (used by building, Phase 4).
  colorSlots: string[];
  // The project phase it belongs to.
  phase: number;
};

// The addresses of the kit's models. Empty until the list has loaded.
export function useModelUrls(): string[] {
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(`${KIT_URL}/catalog.json`)
      .then((response) => response.json() as Promise<{ pieces: CatalogPiece[] }>)
      .then(({ pieces }) => {
        if (cancelled) return;
        setUrls(pieces.flatMap((piece) => (piece.file ? [`${KIT_URL}/${piece.file}`] : [])));
      })
      .catch((error: unknown) => console.warn("[world] could not read the plaza catalog:", error));
    return () => {
      cancelled = true;
    };
  }, []);

  return urls;
}
