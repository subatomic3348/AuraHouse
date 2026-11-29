// Small HTTP API client. Every call to the server's /api routes goes through here.
// URLs are relative ("/api/..."): in development Vite's proxy forwards them to the server.

// GET a JSON route. `alsoAccept` lists non-2xx status codes whose body is still a normal
// answer (e.g. 503 from a health check that explains what is down).
export async function apiGet<T>(path: string, alsoAccept: number[] = []): Promise<T> {
  const res = await fetch(path);
  if (!res.ok && !alsoAccept.includes(res.status)) {
    // fetch only throws on network errors; a 500 or 502 must be turned into an error by us.
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}
