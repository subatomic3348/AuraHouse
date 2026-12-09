// Who is logged in: the client's auth store plus the actions that change it.
//
// The real session is the httpOnly cookie, which only the server can read. This store is
// the client's copy of the answer to "who am I?" (GET /api/auth/me), so React can decide
// what to show: the login screen or the 3D app. Like net.ts, the actions are plain
// functions that write the store with setState; components only read it.
import { create } from "zustand";
import { MeResponse, type AvatarLooks, type LoginBody, type RegisterBody } from "@aurahouse/protocol";
import { ApiError, apiGet, apiPost } from "./api";

export type SessionStatus =
  // Page just loaded, asking the server /me.
  | "checking"
  // The server says nobody is logged in: show the login screen.
  | "loggedOut"
  // Logged in: `me` is filled in, show the app.
  | "loggedIn"
  // Couldn't ask the server (down, or answered 5xx): we don't know, so offer a retry.
  | "offline";

type SessionState = {
  status: SessionStatus;
  // Who is logged in and their avatar. Null unless status is "loggedIn".
  me: MeResponse | null;
};

export const useSessionStore = create<SessionState>()(() => ({
  status: "checking",
  me: null,
}));

// Check the server's answer before trusting it: a wrong shape fails loudly here instead
// of crashing some component later.
function setLoggedIn(data: unknown) {
  useSessionStore.setState({ status: "loggedIn", me: MeResponse.parse(data) });
}

// Ask the server who we are. Called once when the page loads, and by the Retry button.
export async function checkSession(): Promise<void> {
  useSessionStore.setState({ status: "checking" });
  try {
    setLoggedIn(await apiGet<unknown>("/api/auth/me"));
  } catch (err) {
    // 401 is a normal answer: "not logged in". Anything else means we couldn't find out.
    if (err instanceof ApiError && err.status === 401) {
      useSessionStore.setState({ status: "loggedOut", me: null });
    } else {
      console.warn("[session] could not check the session:", err);
      useSessionStore.setState({ status: "offline", me: null });
    }
  }
}

// A quiet re-check of the session while the app is showing, used by net.ts when the
// server refuses the realtime connection. The browser can't see why a WebSocket was
// refused, so we ask /me: a 401 means the session expired or was removed, and we go to the
// login screen (which unmounts the app and stops the reconnect loop). Unlike
// checkSession() it never shows "Loading…", and any other answer (server down, 5xx)
// changes nothing, so we stay in the app and net.ts keeps retrying.
export async function revalidateSession(): Promise<void> {
  try {
    await apiGet<unknown>("/api/auth/me");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      useSessionStore.setState({ status: "loggedOut", me: null });
    }
  }
}

// Log in. On success the server sets the cookie and we switch to the app. On failure it
// throws (ApiError, or a network error) and the login form shows the message.
export async function login(body: LoginBody): Promise<void> {
  setLoggedIn(await apiPost<unknown>("/api/auth/login", body));
}

// Create an account; the server logs us in right away (sets the cookie).
export async function register(body: RegisterBody): Promise<void> {
  setLoggedIn(await apiPost<unknown>("/api/auth/register", body));
}

// Our own look changed (the avatar feature saved it with PUT /api/avatar). Update our copy
// so our own avatar, its name tag and the "Signed in as" bar change at once.
export function setMyLooks(looks: AvatarLooks): void {
  useSessionStore.setState((s) =>
    s.me
      ? {
          me: {
            user: { ...s.me.user, displayName: looks.displayName },
            avatar: { ...s.me.avatar, appearance: looks.appearance },
          },
        }
      : {},
  );
}

// Log out: the server deletes the cookie, then we go back to the login screen. If the
// request fails we stay logged in, so what we show matches what the server thinks.
export async function logout(): Promise<void> {
  await apiPost<void>("/api/auth/logout");
  useSessionStore.setState({ status: "loggedOut", me: null });
}
