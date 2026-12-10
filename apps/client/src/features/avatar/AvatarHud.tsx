// HUD panel: "Edit avatar" opens a small form with your display name and body colour.
// Save sends PUT /api/avatar. On success:
//   - our own copy (core session store) is updated at once, so our avatar, its name tag and
//     the "Signed in as" bar change without waiting for the server's broadcast;
//   - the server sends avatar:update to everyone in the Room (index.ts handles it), so
//     others see the change too.
//
// The form keeps a *draft* in React state while you edit. Nothing changes in the world until
// you press Save; Cancel just throws the draft away.
import { useState, type CSSProperties, type FormEvent } from "react";
import { AvatarLooks, UpdateAvatarBody } from "@aurahouse/protocol";
import { ApiError, apiPut } from "../../core/api";
import { avatarColorsFor, CLOTHING_COLORS, nearestColor } from "../../core/look";
import { setMyLooks, useSessionStore } from "../../core/session";

// The body colours you can pick: the palette's clothing colours (docs/art-style.md).
const SWATCHES = CLOTHING_COLORS;

export function AvatarHud() {
  const me = useSessionStore((s) => s.me);
  // Null = panel closed. Otherwise the look being edited.
  const [draft, setDraft] = useState<AvatarLooks | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  if (!me) return null;

  function open() {
    if (!me) return;
    // Start from how we look now.
    setDraft({ displayName: me.user.displayName, appearance: me.avatar.appearance });
    setErrors([]);
  }

  function setBodyColor(color: string) {
    setDraft((d) => d && { ...d, appearance: { ...d.appearance, bodyColor: color.toLowerCase() } });
  }

  async function onSave(event: FormEvent) {
    // A <form> would reload the page on submit; we send the request ourselves instead.
    event.preventDefault();
    if (!draft) return;

    // Check with the same schema the server uses, so obvious mistakes (empty name) are
    // shown at once. The server checks again anyway: it never trusts the client.
    const checked = UpdateAvatarBody.safeParse(draft);
    if (!checked.success) {
      setErrors(checked.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
      return;
    }

    setBusy(true);
    setErrors([]);
    try {
      const saved = AvatarLooks.parse(await apiPut<unknown>("/api/avatar", checked.data));
      setMyLooks(saved);
      setDraft(null); // close the panel
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.issues?.length ? err.issues : [err.message]);
      } else {
        setErrors(["Could not reach the server. Try again."]);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!draft) {
    return (
      <button type="button" onClick={open} style={styles.openButton}>
        Edit avatar
      </button>
    );
  }

  // An older look may hold a colour from before the palette; show the nearest palette one,
  // the same colour the 3D avatar is drawn in.
  const body = nearestColor(draft.appearance.bodyColor, SWATCHES);
  // Skin and hair come from your user id (core/look/avatarColors.ts), not from the form.
  const { skin, hair } = avatarColorsFor(me.user.id);

  return (
    <form onSubmit={onSave} style={styles.panel}>
      <strong>Your avatar</strong>

      <label style={styles.label}>
        Display name
        <input
          type="text"
          value={draft.displayName}
          maxLength={32}
          onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
          style={styles.input}
          autoFocus
        />
      </label>

      <div style={styles.label}>
        Body colour
        <div style={styles.swatches}>
          {SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              title={color}
              aria-label={`body colour ${color}`}
              aria-pressed={body === color}
              onClick={() => setBodyColor(color)}
              style={{ ...styles.swatch, background: color, outline: body === color ? "2px solid #1b1f24" : "none" }}
            />
          ))}
        </div>
      </div>

      {/* Preview: a tiny head over a body, with the name as it will show. */}
      <div style={styles.preview}>
        <div>
          <div style={{ ...styles.previewHead, background: skin, borderTop: `5px solid ${hair}` }} />
          <div style={{ ...styles.previewBody, background: body }} />
        </div>
        <span>{draft.displayName.trim() || "…"}</span>
      </div>

      {errors.length > 0 && (
        <ul style={styles.errors}>
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div style={styles.actions}>
        <button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={() => setDraft(null)} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}

const styles = {
  openButton: { marginTop: 8, cursor: "pointer" },
  panel: {
    display: "grid",
    gap: 10,
    border: "2px solid #4f8cff",
    borderRadius: 8,
    padding: 12,
    maxWidth: 360,
    marginTop: 8,
    background: "white",
  },
  label: { display: "grid", gap: 4, fontSize: 14 },
  input: { padding: "4px 6px", fontSize: 14 },
  swatches: { display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" },
  swatch: { width: 24, height: 24, border: "1px solid #0003", borderRadius: 3, cursor: "pointer", padding: 0 },
  preview: { display: "flex", alignItems: "center", gap: 10, fontFamily: "ui-monospace, monospace" },
  previewHead: { width: 16, height: 16, margin: "0 auto", borderRadius: "50%" },
  previewBody: { width: 20, height: 20 },
  errors: { margin: 0, paddingLeft: 18, color: "#cf222e", fontSize: 13 },
  actions: { display: "flex", gap: 8 },
} satisfies Record<string, CSSProperties>;
