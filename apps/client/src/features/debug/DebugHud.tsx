// The debug feature's HudLayer: the HTTP/database status panel and the realtime panel,
// stacked. A feature has one HudLayer, so this groups its panels.
import { RealtimePanel } from "./RealtimePanel";
import { StatusPanel } from "./StatusPanel";

export function DebugHud() {
  return (
    <>
      <StatusPanel />
      <RealtimePanel />
    </>
  );
}
