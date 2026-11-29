// The debug feature's call to the server's GET /api/debug/health.
import { apiGet } from "../../core/api";

export type HealthResponse = {
  ok: boolean;
  db: { ok: true; users: number } | { ok: false; error: string };
};

// 503 is the server answering "I'm up, but the database isn't": its body says why,
// so read it like a normal answer.
export function getHealth(): Promise<HealthResponse> {
  return apiGet<HealthResponse>("/api/debug/health", [503]);
}
