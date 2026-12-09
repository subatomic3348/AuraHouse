// Controls of the follow camera: Q / E turn it 90° around the avatar, the mouse wheel zooms.
// Left-drag sideways turns it freely and snaps to the nearest 90° step on release; drag
// up/down tilts it (to look ahead) and it springs back to the 50° view on release.
//
// This hook only records where the player *wants* the camera (target yaw, pitch, distance) in
// a ref. The render loop in MovementScene glides the real camera towards those targets
// every frame, so a turn or zoom is smooth instead of a jump. Like useKeys, no React state.
import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import {
  CAMERA_DISTANCE,
  CAMERA_DISTANCE_MAX,
  CAMERA_DISTANCE_MIN,
  CAMERA_PITCH,
  CAMERA_PITCH_MAX,
  CAMERA_PITCH_MIN,
  CAMERA_START_YAW,
  CAMERA_TURN_STEP,
  DRAG_SENSITIVITY,
  ZOOM_SENSITIVITY,
} from "./config";
import { clamp } from "./math";

export type CameraTargets = {
  // Angle around the vertical axis the camera is turning to, in radians. 0 = camera on the
  // +z side of the avatar. A whole number of 90° steps away from the start, except during
  // a drag. Not wrapped to ±π: it just keeps counting, so gliding never goes the long way.
  yaw: number;
  // How steeply the camera looks down, in radians. CAMERA_PITCH except during a drag.
  pitch: number;
  // Meters from the camera to the point it looks at, as set by the wheel.
  distance: number;
};

// Same check as in useKeys: typing "q" in the chat box must not turn the camera.
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

// The 90° step nearest to `yaw`, counted from the start yaw (45°), so the snapped turns are
// always 45°, 135°, 225° or 315° (and the same plus whole turns).
function snapYaw(yaw: number): number {
  return CAMERA_START_YAW + Math.round((yaw - CAMERA_START_YAW) / CAMERA_TURN_STEP) * CAMERA_TURN_STEP;
}

export function useFollowCamera() {
  const targets = useRef<CameraTargets>({ yaw: CAMERA_START_YAW, pitch: CAMERA_PITCH, distance: CAMERA_DISTANCE });
  // The <canvas> element R3F draws into. Drag and wheel are read on it (not on window), so
  // dragging or scrolling a HUD panel like the chat log doesn't move the camera.
  const canvas = useThree((s) => s.gl.domElement);

  useEffect(() => {
    let dragging = false;

    const onKeyDown = (e: KeyboardEvent) => {
      // e.repeat: the browser repeats keydown while a key is held; one press = one turn.
      if (e.repeat || isTyping(e.target)) return;
      if (e.code === "KeyQ") targets.current.yaw = snapYaw(targets.current.yaw) - CAMERA_TURN_STEP;
      if (e.code === "KeyE") targets.current.yaw = snapYaw(targets.current.yaw) + CAMERA_TURN_STEP;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return; // left button (or a finger) only
      dragging = true;
      // "Capture" the pointer: we keep getting move/up events even if it leaves the
      // canvas mid-drag.
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const t = targets.current;
      // Drag right -> camera swings left around the avatar, like grabbing the world.
      t.yaw -= e.movementX * DRAG_SENSITIVITY;
      // Drag up -> camera drops lower and looks ahead; drag down -> looks more from above.
      t.pitch = clamp(t.pitch + e.movementY * DRAG_SENSITIVITY, CAMERA_PITCH_MIN, CAMERA_PITCH_MAX);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      // Let go -> glide to the nearest of the 4 turns and back to the 50° view.
      targets.current.yaw = snapYaw(targets.current.yaw);
      targets.current.pitch = CAMERA_PITCH;
    };
    const onWheel = (e: WheelEvent) => {
      // Stop the page from scrolling; scroll down (positive deltaY) = zoom out.
      e.preventDefault();
      const t = targets.current;
      t.distance = clamp(t.distance + e.deltaY * ZOOM_SENSITIVITY, CAMERA_DISTANCE_MIN, CAMERA_DISTANCE_MAX);
    };

    window.addEventListener("keydown", onKeyDown);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    // passive: false is needed for preventDefault() to work on wheel events.
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [canvas]);

  return targets;
}
