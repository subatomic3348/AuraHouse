// The other players: a buffer of the poses the server sent for each of them, and the maths
// that turns those into a smooth pose for any moment ("interpolation").
//
// Why draw the past? Snapshots arrive every 50 ms at best, and not evenly (network jitter).
// Jumping an avatar to each new pose would look like a slideshow. Instead we draw everyone
// INTERPOLATION_DELAY_MS (100 ms) in the past: for that moment we almost always already hold
// one snapshot just before it and one just after, and we slide smoothly between the two.
//
//   snapshots:   ──●────●────●────●──── (server time)
//                        ▲         ▲
//             render time│         │now
//                        └─ 100 ms ┘
//
// Times are the server's clock (each snapshot's `time`). We estimate how far our own clock
// is from it (clockOffset), so "now" can be expressed in server time.
//
// Like corrections.ts, the poses live in plain module variables: the frame loop reads them
// 60 times a second and nothing needs to re-render. Only the *list* of players (who is
// here, and their colours) is in a Zustand store, so React adds and removes avatars.
import { create } from "zustand";
import {
  INTERPOLATION_DELAY_MS,
  SERVER_TICK_RATE_HZ,
  type AvatarAppearance,
  type MovementSnapshot,
  type Pose,
} from "@aurahouse/protocol";
import { CLOCK_OFFSET_SMOOTHING, IDLE_GAP_TICKS } from "./config";
import { lerp, turnTowards } from "./math";

// Milliseconds between two server ticks (50).
const TICK_MS = 1000 / SERVER_TICK_RATE_HZ;

// One pose the server sent, and the server time it was true at.
type Sample = { t: number; pose: Pose };

// Member id -> their samples, oldest first.
const buffers = new Map<string, Sample[]>();

// Our clock minus the server's clock, in ms (includes the network delay). Null until the
// first snapshot.
let clockOffset: number | null = null;

// Who is here and how they look. React renders one avatar per entry.
type RemoteState = { players: Record<string, AvatarAppearance> };
export const useRemoteStore = create<RemoteState>()(() => ({ players: {} }));

// Called by onMessage (index.ts) for every movement:snapshot.
export function applySnapshot(msg: MovementSnapshot) {
  // 1. Update the clock estimate, smoothly (see CLOCK_OFFSET_SMOOTHING).
  const offset = Date.now() - msg.time;
  clockOffset = clockOffset === null ? offset : lerp(clockOffset, offset, CLOCK_OFFSET_SMOOTHING);

  // 2. Add each player's new pose to their buffer.
  const added: Record<string, AvatarAppearance> = {};
  for (const p of msg.players) {
    let buffer = buffers.get(p.id);
    if (!buffer) {
      // First time we hear of them: the server includes their appearance then.
      if (!p.appearance) continue;
      buffer = [];
      buffers.set(p.id, buffer);
      added[p.id] = p.appearance;
    }
    const pose: Pose = { position: p.position, rotation: p.rotation };
    // The server only sends changes. A long silence means they stood still at their last
    // pose. Without the extra sample below we would slide from that old pose to the new one
    // over the whole silence, i.e. the avatar would jump almost instantly to the new place.
    // So we say "they were still at the old pose one tick ago", and the walk starts from there.
    const last = buffer.at(-1);
    if (last && msg.time - last.t > TICK_MS * IDLE_GAP_TICKS) {
      buffer.push({ t: msg.time - TICK_MS, pose: last.pose });
    }
    buffer.push({ t: msg.time, pose });
  }

  // 3. Forget the ones who left.
  for (const id of msg.left) buffers.delete(id);

  // 4. Tell React only if the list of players changed (not on every pose).
  const removed = msg.left.filter((id) => id in useRemoteStore.getState().players);
  if (Object.keys(added).length > 0 || removed.length > 0) {
    useRemoteStore.setState((s) => {
      const players = { ...s.players, ...added };
      for (const id of removed) delete players[id];
      return { players };
    });
  }
}

// Forget everyone (we left the Space or lost the connection; the server will send us a
// full snapshot again when we rejoin).
export function clearRemotes() {
  buffers.clear();
  clockOffset = null;
  useRemoteStore.setState({ players: {} });
}

// The moment to draw, in server time: now, minus the interpolation delay.
export function remoteRenderTime(): number {
  return Date.now() - (clockOffset ?? 0) - INTERPOLATION_DELAY_MS;
}

// A pose written into an existing object, so the frame loop makes no garbage.
export type MutablePose = { x: number; y: number; z: number; rotation: number };

// Where was player `id` at server time `time`? Writes the answer into `out` and returns
// true, or returns false if we have nothing for them.
export function sampleRemote(id: string, time: number, out: MutablePose): boolean {
  const buffer = buffers.get(id);
  if (!buffer || buffer.length === 0) return false;

  // Drop samples we will never need again: keep only the last one before `time`.
  while (buffer.length >= 2 && buffer[1]!.t <= time) buffer.shift();

  const a = buffer[0]!;
  const b = buffer[1];
  // Nothing newer yet (they stopped, or a snapshot is late), or `time` is before our oldest
  // sample: hold the pose we have.
  if (!b || time <= a.t || b.t === a.t) {
    write(out, a.pose.position.x, a.pose.position.y, a.pose.position.z, a.pose.rotation);
    return true;
  }

  // How far `time` is between a and b: 0 = at a, 1 = at b.
  const k = (time - a.t) / (b.t - a.t);
  const pa = a.pose.position;
  const pb = b.pose.position;
  write(
    out,
    lerp(pa.x, pb.x, k),
    lerp(pa.y, pb.y, k),
    lerp(pa.z, pb.z, k),
    turnTowards(a.pose.rotation, b.pose.rotation, k),
  );
  return true;
}

function write(out: MutablePose, x: number, y: number, z: number, rotation: number) {
  out.x = x;
  out.y = y;
  out.z = z;
  out.rotation = rotation;
}
