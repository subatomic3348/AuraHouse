// Small HTTP API client. Every call to the server's /api routes goes through here.
// URLs are relative ("/api/..."): in development Vite's proxy forwards them to the server.

export type HealthResponse = { ok: boolean };

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health");
  if (!res.ok) {
    // fetch only throws on network errors; a 500 or 502 must be turned into an error by us.
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as HealthResponse;
}
