// Chat SceneLayer: a speech bubble over the head of whoever just said something, for
// CHAT_BUBBLE_MS (6 s), yours too (docs/art-style.md, "Chat bubbles": a white pill with an
// outline and a tail, above the name tag, fading out at the end). One per person: a new
// line replaces their old bubble and starts the 6 s again.
//
// The avatars are drawn by movement, which chat must not import. A chat:message carries the
// sender's member id; core's FollowAvatar finds that avatar in core's registry and keeps the
// bubble on it. If that avatar isn't drawn, there's no bubble.
//
// The text is a drei <Html> label, like the name tags: a normal DOM <div> placed over the
// 3D point, so it is crisp and faces the camera. React escapes the text, so "<b>hi</b>" shows
// as typed and is never run as HTML.
import { useEffect, useRef, type CSSProperties } from "react";
import { Html } from "@react-three/drei";
import { NAME_TAG_HEIGHT } from "../../core/avatars";
import { FollowAvatar } from "../../core/FollowAvatar";
import { UI } from "../../core/look";
import { useSpaceStore } from "../../core/space";
import { BUBBLE_FADE_MS, BUBBLE_LIFT_PX, BUBBLE_MAX_WIDTH_PX, BUBBLE_POP_MS, CHAT_BUBBLE_MS } from "./config";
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
        <FollowAvatar key={memberId} memberId={memberId}>
          {/* No `center`: the div's top-left sits on the point, and the CSS transform below
              moves it up and left by its own size, so its tail sits just above the name tag. */}
          <Html position={[0, NAME_TAG_HEIGHT, 0]} pointerEvents="none">
            <Bubble text={text} />
          </Html>
        </FollowAvatar>
      ))}
    </>
  );
}

function Bubble({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null);

  // Animations, started again whenever the text changes (a new line from the same person):
  // pop in with a small overshoot, then fade out over the last BUBBLE_FADE_MS. element.animate
  // is the browser's built-in animation tool (the Web Animations API). We animate `scale` and
  // `opacity` only, so they don't fight the `transform` that positions the bubble.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const pop = el.animate([{ scale: "0.9" }, { scale: "1.04", offset: 0.7 }, { scale: "1" }], {
      duration: BUBBLE_POP_MS,
      easing: "ease-out",
    });
    const fade = el.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: BUBBLE_FADE_MS,
      delay: CHAT_BUBBLE_MS - BUBBLE_FADE_MS,
      fill: "forwards", // stay invisible after the fade, until the store removes the bubble
    });
    return () => {
      pop.cancel();
      fade.cancel();
    };
  }, [text]);

  return (
    <div ref={box} style={bubbleStyle}>
      {text}
      <div style={tailStyle} />
    </div>
  );
}

const OUTLINE = `2px solid ${UI.panelBorder}`;

const bubbleStyle: CSSProperties = {
  // -50%: half its own width to the left (centred). calc(-100% - lift): its whole height
  // plus a gap upwards, so a long, wrapped bubble grows upwards and never covers the name.
  position: "relative",
  transform: `translate(-50%, calc(-100% - ${BUBBLE_LIFT_PX}px))`,
  transformOrigin: "bottom center", // pop in from the tail
  width: "max-content",
  maxWidth: BUBBLE_MAX_WIDTH_PX,
  padding: "5px 12px 6px",
  background: "white",
  color: UI.panelBorder,
  border: OUTLINE,
  font: "600 14px Nunito, system-ui, sans-serif",
  lineHeight: 1.3,
  borderRadius: 16,
  overflowWrap: "anywhere",
  userSelect: "none",
};

// The tail: a small white square turned 45°, with the outline on two sides only, sticking
// out of the bubble's bottom edge so it looks like a point aimed at the speaker.
const tailStyle: CSSProperties = {
  position: "absolute",
  left: "50%",
  bottom: -7,
  width: 10,
  height: 10,
  marginLeft: -6,
  background: "white",
  borderRight: OUTLINE,
  borderBottom: OUTLINE,
  transform: "rotate(45deg)",
};
