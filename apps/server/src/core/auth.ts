// Login sessions: create, check and remove the session cookie.
//
// After a successful login the server signs a small token (a JWT) that says "this is user
// <id>, valid until <time>" and stores it in a cookie. The browser sends the cookie back on
// every request to our site, and the server checks the signature. Nobody without
// JWT_SECRET can make a valid token, so the user id inside it can be trusted.
//
// This lives in core (not in the auth feature) because the realtime gateway also uses
// verifySession() to recognise users on /rt (core/realtime.ts). Never log the token itself.
import type { FastifyReply, FastifyRequest } from "fastify";
import { SignJWT, jwtVerify } from "jose";
import type { Config } from "./config";

export const SESSION_COOKIE = "aurahouse_session";

export type Sessions = ReturnType<typeof createSessions>;

export function createSessions(config: Config) {
  const secret = new TextEncoder().encode(config.JWT_SECRET);
  const ttlSeconds = config.SESSION_TTL_HOURS * 60 * 60;

  // Make a signed token for this user. `sub` (subject) is the standard JWT field for
  // "who this token is about".
  async function signSession(userId: string): Promise<string> {
    return new SignJWT()
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime(`${ttlSeconds}s`)
      .sign(secret);
  }

  // Check a token. Returns the user id, or null if it is missing, forged, or expired.
  async function verifySession(token: string | undefined): Promise<string | null> {
    if (!token) return null;
    try {
      const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
      return payload.sub ?? null;
    } catch {
      return null;
    }
  }

  // Cookie settings, shared by set and clear (a cookie is only removed if path etc. match).
  const cookieOptions = {
    httpOnly: true, // page JavaScript can't read it, so an XSS bug can't steal it
    sameSite: "lax", // not sent with requests that other sites trigger (CSRF protection)
    // Secure = the browser only sends it over HTTPS. On in production, where we have HTTPS;
    // off in dev, where a phone on the Wi-Fi reaches us over plain http and would never send
    // it. Tied to NODE_ENV so it can't be forgotten.
    secure: config.NODE_ENV === "production",
    path: "/",
  } as const;

  async function setSessionCookie(reply: FastifyReply, userId: string): Promise<void> {
    const token = await signSession(userId);
    reply.setCookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: ttlSeconds });
  }

  function clearSessionCookie(reply: FastifyReply): void {
    reply.clearCookie(SESSION_COOKIE, cookieOptions);
  }

  // The logged-in user's id for this request, or null if not logged in.
  async function getUserId(request: FastifyRequest): Promise<string | null> {
    return verifySession(request.cookies[SESSION_COOKIE]);
  }

  return { signSession, verifySession, setSessionCookie, clearSessionCookie, getUserId };
}
