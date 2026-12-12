// Vite dev server + build settings for the browser app.
// The proxy forwards /api and /rt to the Fastify server, so the browser only ever
// talks to one address (localhost:5173) and we need no CORS setup.
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // "" = load every variable from apps/client/.env, not only VITE_* ones.
  const env = loadEnv(mode, import.meta.dirname, "");
  const serverUrl = env.SERVER_URL ?? "http://127.0.0.1:3000";

  return {
    plugins: [react()],
    server: {
      // true = listen on every network address of this computer, not only 127.0.0.1, so a
      // phone on the same Wi-Fi can open http://<this computer's IP>:5173. The phone only
      // talks to Vite; Vite forwards /api and /rt to the server, which stays private.
      host: true,
      proxy: {
        "/api": { target: serverUrl },
        // ws: true also forwards WebSocket upgrades (used by the realtime layer later).
        "/rt": { target: serverUrl, ws: true },
      },
    },
  };
});
