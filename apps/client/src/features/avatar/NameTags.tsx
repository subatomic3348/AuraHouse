// Avatar SceneLayer: a name tag over every avatar in the Space, yours included
// (docs/art-style.md, "Name tags": a dark pill with white Fredoka text).
//
// Who is here and what they're called comes from core's looks store, so a renamed avatar's
// tag changes at once. The avatars themselves are drawn by movement; core's FollowAvatar
// keeps each tag on its avatar without this feature importing movement.
//
// drei's <Html> renders a normal DOM <div> (not 3D geometry) and, every frame, moves it to
// where its 3D point lands on the screen. So the text is crisp, always faces the camera and
// keeps the same size on screen. React escapes the text, so a name like "<b>hi</b>" shows
// as typed and is never run as HTML.
import type { CSSProperties } from "react";
import { Html } from "@react-three/drei";
import { NAME_TAG_HEIGHT } from "../../core/avatars";
import { FollowAvatar } from "../../core/FollowAvatar";
import { UI } from "../../core/look";
import { useLooksStore } from "../../core/looks";

export function NameTags() {
  const byMember = useLooksStore((s) => s.byMember);
  return (
    <>
      {Object.entries(byMember).map(([memberId, looks]) => (
        <FollowAvatar key={memberId} memberId={memberId}>
          {/* center: the div's middle sits on the point. pointerEvents "none": a drag that
              starts on a tag still turns the camera. */}
          <Html position={[0, NAME_TAG_HEIGHT, 0]} center pointerEvents="none">
            <div style={style}>{looks.displayName}</div>
          </Html>
        </FollowAvatar>
      ))}
    </>
  );
}

const style: CSSProperties = {
  padding: "3px 11px 4px",
  // UI.nameTag at 92% opacity: "eb" is 92% of 255 in hexadecimal.
  background: `${UI.nameTag}eb`,
  color: "white",
  font: "600 14px Fredoka, system-ui, sans-serif",
  borderRadius: 999, // more than half its height = fully round ends (a pill)
  whiteSpace: "nowrap",
  userSelect: "none",
};
