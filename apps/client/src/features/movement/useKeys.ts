// Which keys are held down right now, kept in a ref (not React state).
//
// The browser tells us "key went down" and "key went up"; we keep the set of keys that are
// down in between. The render loop reads it every frame. Storing it in React state would
// re-render the component on every key press for no reason, since nothing on screen
// is drawn by React from it.
import { useEffect, useRef } from "react";

// True when the user is typing in a text field (e.g. chat later): then WASD is text,
// not movement.
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

export function useKeys() {
  // A Set of KeyboardEvent.code values, like "KeyW" or "ShiftLeft". `code` is the
  // physical key position, so W/A/S/D are in the same place on QWERTY and AZERTY.
  const keys = useRef(new Set<string>());

  useEffect(() => {
    const held = keys.current;
    const onDown = (e: KeyboardEvent) => {
      if (!isTyping(e.target)) held.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => held.delete(e.code);
    // If the window loses focus (alt-tab) while a key is down, we never get its keyup;
    // forget everything so the avatar doesn't keep walking on its own.
    const onBlur = () => held.clear();

    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    // Cleanup: remove the listeners when the component goes away.
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      held.clear();
    };
  }, []);

  return keys;
}
