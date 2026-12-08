// A name label floating above an avatar. Put it inside the avatar's <group>, so it moves
// with the avatar for free.
//
// drei's <Html> renders a normal DOM <div> (not 3D geometry) and, every frame, moves it to
// where its 3D point lands on the screen. So the text is always crisp, always faces the
// camera and keeps the same size on screen; and it needs no font file, unlike 3D text.
// React escapes the text, so a name like "<b>hi</b>" shows as typed and is never run as HTML.
import { Html } from "@react-three/drei";
import type { CSSProperties } from "react";
import { NAME_TAG_HEIGHT } from "./config";

export function NameTag({ name }: { name: string }) {
  return (
    // center: the div's middle sits on the point (not its top-left corner).
    // pointerEvents "none": a drag that starts on a label still turns the camera.
    <Html position={[0, NAME_TAG_HEIGHT, 0]} center pointerEvents="none">
      <div style={style}>{name}</div>
    </Html>
  );
}

const style: CSSProperties = {
  padding: "2px 6px",
  background: "rgba(20, 22, 30, 0.75)",
  color: "white",
  font: "600 13px ui-monospace, monospace",
  borderRadius: 3,
  whiteSpace: "nowrap",
  userSelect: "none",
};
