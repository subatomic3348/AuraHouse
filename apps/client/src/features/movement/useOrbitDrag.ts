// Mouse control of the follow camera: left-drag on the 3D canvas turns it around the
// avatar, the scroll wheel zooms. The result is three numbers in a ref (yaw, pitch,
// distance) that the render loop reads every frame. Like useKeys, no React state.
import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import {
  CAMERA_DISTANCE,
  CAMERA_DISTANCE_MAX,
  CAMERA_DISTANCE_MIN,
  CAMERA_PITCH,
  CAMERA_PITCH_MAX,
  CAMERA_PITCH_MIN,
  DRAG_SENSITIVITY,
  ZOOM_SENSITIVITY,
} from "./config";

export type Orbit = {
  // Angle around the vertical axis, in radians. 0 = camera on the +z side of the avatar.
  yaw: number;
  // Angle up from level, in radians (see CAMERA_PITCH in config.ts).
  pitch: number;
  // Meters from the camera to the point it looks at.
  distance: number;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function useOrbitDrag() {
  const orbit = useRef<Orbit>({ yaw: 0, pitch: CAMERA_PITCH, distance: CAMERA_DISTANCE });
  // The <canvas> element R3F draws into. We listen on it (not on window) so dragging on a
  // HUD panel doesn't turn the camera.
  const canvas = useThree((s) => s.gl.domElement);

  useEffect(() => {
    let dragging = false;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return; // left button only
      dragging = true;
      // "Capture" the pointer: we keep getting move/up events even if the mouse leaves
      // the canvas mid-drag.
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const o = orbit.current;
      // Drag right -> camera swings left around the avatar, like grabbing the world.
      o.yaw -= e.movementX * DRAG_SENSITIVITY;
      // Drag down -> camera goes up (look more from above).
      o.pitch = clamp(o.pitch + e.movementY * DRAG_SENSITIVITY, CAMERA_PITCH_MIN, CAMERA_PITCH_MAX);
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      // Stop the page from scrolling; scroll down (positive deltaY) = zoom out.
      e.preventDefault();
      const o = orbit.current;
      o.distance = clamp(o.distance + e.deltaY * ZOOM_SENSITIVITY, CAMERA_DISTANCE_MIN, CAMERA_DISTANCE_MAX);
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    // passive: false is needed for preventDefault() to work on wheel events.
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [canvas]);

  return orbit;
}
