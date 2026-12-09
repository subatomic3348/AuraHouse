// Small HTTP API client. Every call to the server's /api routes goes through here.
// URLs are relative ("/api/..."): in development Vite's proxy forwards them to the server.
//
// Cookies: the session cookie is httpOnly, so our code can never read it, and it doesn't
// need to. The browser attaches it to every request to the same origin by itself
// (fetch's default `credentials: "same-origin"`). Thanks to the Vite proxy, /api is the
// same origin as the page, so no extra fetch options are needed.

// Thrown when the server answers with an error status (4xx/5xx). Network failures (server
// unreachable) still throw fetch's own TypeError, so callers can tell the two apart.
export class ApiError extends Error {
  constructor(
    // HTTP status code, e.g. 401.
    readonly status: number,
    // The server's `error` text, e.g. "invalid email or password".
    message: string,
    // The server's list of what was wrong with the request body, when it sent one.
    readonly issues?: string[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// Turn an error response into an ApiError. Our routes answer { error, issues? }; anything
// else (e.g. the proxy's 502 page when the server is down) falls back to "HTTP 502".
async function toApiError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // not JSON: keep body null
  }
  const b = body as { error?: unknown; issues?: unknown } | null;
  const message = typeof b?.error === "string" ? b.error : `HTTP ${res.status}`;
  const issues = Array.isArray(b?.issues) ? b.issues.filter((i): i is string => typeof i === "string") : undefined;
  return new ApiError(res.status, message, issues);
}

// GET a JSON route. `alsoAccept` lists non-2xx status codes whose body is still a normal
// answer (e.g. 503 from a health check that explains what is down).
export async function apiGet<T>(path: string, alsoAccept: number[] = []): Promise<T> {
  const res = await fetch(path);
  if (!res.ok && !alsoAccept.includes(res.status)) {
    // fetch only throws on network errors; a 401 or 500 must be turned into an error by us.
    throw await toApiError(res);
  }
  return (await res.json()) as T;
}

// POST a JSON body (or nothing) to a route. Returns the parsed JSON answer, or undefined
// for "204 No Content". Throws ApiError for error statuses.
export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return sendJson<T>("POST", path, body);
}

// PUT = "replace this thing with what I send", e.g. PUT /api/avatar with the complete new
// look. Same answers and errors as apiPost.
export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  return sendJson<T>("PUT", path, body);
}

// Shared by apiPost and apiPut: send a JSON body (or nothing) with this method.
async function sendJson<T>(method: "POST" | "PUT", path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
