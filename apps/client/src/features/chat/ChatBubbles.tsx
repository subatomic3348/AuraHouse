// Chat SceneLayer: a speech bubble over the head of whoever just said something, for
// CHAT_BUBBLE_MS (5 s). Yours too.
//
// The avatars are drawn by the movement feature, which chat must not import. Movement
// registers each avatar in core (core/avatars.ts) under its member id; a chat:message carries
// the sender's member id, so each bubble looks its avatar up there and, every frame, copies
// the avatar's position onto itself. If that avatar isn't drawn (yet), the bubble is hidden.
//
// The text is a drei <Html> label, like the name tags: a normal DOM <div> placed over the
// 3D point, so it is crisp and faces the camera. React escapes the text, so "<b>hi</b>" shows
// as typed and is never run as HTML.
import { useEffect, useRef, type CSSProperties } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
import { getAvatarAnchor } from "../../core/avatars";
import { useSpaceStore } from "../../core/space";
import { BUBBLE_HEIGHT, BUBBLE_LIFT_PX, BUBBLE_MAX_WIDTH_PX } from "./config";
import { clearBubbles, useChatStore } from "./store";

export function ChatBubbles() {
  const bubbles = useChatStore((s) => s.bubbles);
  const spaceId = useSpaceStore((s) => s.space?.id);

  // When we leave the Space or lose the connection (spaceId changes), drop every bubble: they
  // belong to avatars that are gone. Same pattern as clearRemotes in movement.
  useEffect(() => () => clearBubbles(), [spaceId]);

  return (
    <>
      {Object.entries(bubbles).map(([memberId, text]) => (
        <Bubble key={memberId} memberId={memberId} text={text} />
      ))}
    </>
  );
}

function Bubble({ memberId, text }: { memberId: string; text: string }) {
  const group = useRef<Group>(null);
  // The bubble's <div>. Hidden (display: none) until we know where the avatar is, so it never
  // flashes at the middle of the floor for a frame.
  const box = useRef<HTMLDivElement>(null);

  useFrame(() => {
    const anchor = getAvatarAnchor(memberId);
    if (!group.current || !box.current) return;
    if (!anchor) {
      box.current.style.display = "none";
      return;
    }
    // Writes the avatar's position (in world space) straight into our group's position.
    anchor.getWorldPosition(group.current.position);
    box.current.style.display = "";
  });

  return (
    <group ref={group}>
      {/* No `center`: the div's top-left sits on the point, and the CSS transform below moves
          it up and left by its own size, so its bottom-middle sits just above the name tag. */}
      <Html position={[0, BUBBLE_HEIGHT, 0]} pointerEvents="none">
        <div ref={box} style={{ ...bubbleStyle, display: "none" }}>
          {text}
        </div>
      </Html>
    </group>
  );
}

const bubbleStyle: CSSProperties = {
  // -50%: half its own width to the left (centred). calc(-100% - lift): its whole height
  // plus a gap upwards, so a long, wrapped bubble grows upwards and never covers the name.
  transform: `translate(-50%, calc(-100% - ${BUBBLE_LIFT_PX}px))`,
  width: "max-content",
  maxWidth: BUBBLE_MAX_WIDTH_PX,
  padding: "4px 8px",
  background: "white",
  color: "#14161e",
  font: "13px system-ui, sans-serif",
  lineHeight: 1.3,
  borderRadius: 6,
  boxShadow: "0 1px 3px rgba(0, 0, 0, 0.4)",
  overflowWrap: "anywhere",
  userSelect: "none",
};
