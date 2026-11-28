// Small HTTP API client. Every call to the server's /api routes goes through here.
// URLs are relative ("/api/..."): in development Vite's proxy forwards them to the server.

export type HealthResponse = {
  ok: boolean;
  db: { ok: true; users: number } | { ok: false; error: string };
};

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health");
  // 503 is the server answering "I'm up, but the database isn't": its body says why,
  // so read it like a normal answer.
  if (!res.ok && res.status !== 503) {
    // fetch only throws on network errors; a 500 or 502 must be turned into an error by us.
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as HealthResponse;
}
