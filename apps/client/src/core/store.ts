// Core client state, kept in Zustand stores.
//
// A Zustand store is a small object that lives outside React. Any component can read a
// piece of it with a hook, e.g. `useNetStore((s) => s.status)`, and re-renders only when
// that piece changes. Plain code (like net.ts) can write to it with `useNetStore.setState`,
// no component needed. That's why we use it: the WebSocket lives outside React, but the
// HUD inside React must show its state.
import { create } from "zustand";

export type NetStatus =
  // First connection attempt since the page loaded.
  | "connecting"
  // Connected: messages can be sent.
  | "open"
  // Lost the connection (or never got it); waiting to try again.
  | "reconnecting"
  // The server closed us because this user opened AuraHouse in another tab (only one avatar
  // per user). No automatic retry; reconnectNet() ("Use here") takes the place back.
  | "replaced";

type NetState = {
  status: NetStatus;
  // How many attempts in a row have failed. 0 while connected.
  attempt: number;
  // While reconnecting: how long until the next try, in ms. Otherwise null.
  retryInMs: number | null;
};

// Written only by core/net.ts. Everything else only reads it.
export const useNetStore = create<NetState>()(() => ({
  status: "connecting",
  attempt: 0,
  retryInMs: null,
}));
