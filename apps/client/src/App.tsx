// Top-level page. First asks the server who is logged in, then shows either the login
// screen or the app. The app (FeatureHost: 3D canvas, HUD and the /rt connection) only
// exists while logged in, so logging out also closes the realtime connection.
// This file (not core) is where features get wired in.
import { useEffect, type CSSProperties } from "react";
import { FeatureHost } from "./core/FeatureHost";
import { LoginScreen } from "./core/LoginScreen";
import { checkSession, useSessionStore } from "./core/session";
import { features } from "./features";

export function App() {
  const status = useSessionStore((s) => s.status);

  // Ask GET /api/auth/me once when the page loads. (In development StrictMode runs this
  // twice, so you'll see two /me requests in DevTools; that's harmless.)
  useEffect(() => {
    void checkSession();
  }, []);

  switch (status) {
    case "checking":
      return <div style={messageStyle}>Loading…</div>;
    case "offline":
      return (
        <div style={messageStyle}>
          <p>Can't reach the server.</p>
          <button type="button" onClick={() => void checkSession()}>
            Retry
          </button>
        </div>
      );
    case "loggedOut":
      return <LoginScreen />;
    case "loggedIn":
      return <FeatureHost features={features} />;
  }
}

const messageStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  display: "grid",
  placeContent: "center",
  justifyItems: "center",
  background: "#1e2230",
  color: "white",
  fontFamily: "system-ui, sans-serif",
};
