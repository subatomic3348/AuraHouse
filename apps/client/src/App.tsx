// Top-level page: the 3D scene fills the window, and the HUD (title + server status)
// floats on top of it in the top-right corner.
import { StatusPanel } from "./StatusPanel";
import { TestScene } from "./TestScene";

export function App() {
  return (
    <>
      <TestScene />
      {/* pointerEvents "none" lets mouse drags pass through the overlay to the camera
          controls; the panel itself turns them back on so it stays clickable. */}
      <main
        style={{
          position: "fixed",
          top: 16,
          right: 16,
          fontFamily: "system-ui, sans-serif",
          pointerEvents: "none",
        }}
      >
        <h1 style={{ color: "white", margin: "0 0 8px" }}>AuraHouse</h1>
        <div style={{ pointerEvents: "auto" }}>
          <StatusPanel />
        </div>
      </main>
    </>
  );
}
