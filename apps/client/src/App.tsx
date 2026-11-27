// Top-level page. For now it only shows the server status; the 3D scene comes next.
import { StatusPanel } from "./StatusPanel";

export function App() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 24 }}>
      <h1>AuraHouse</h1>
      <StatusPanel />
    </main>
  );
}
