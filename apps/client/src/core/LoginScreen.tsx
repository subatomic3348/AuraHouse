// The screen shown when nobody is logged in: one card that switches between "Log in" and
// "Create account".
//
// The form is checked first with the same Zod schemas the server uses (LoginBody,
// RegisterBody from @aurahouse/protocol), so obvious mistakes like a short password show
// up instantly without a request. The server still checks everything again: the client
// only asks, the server decides.
import { useState, type CSSProperties, type FormEvent } from "react";
import { LoginBody, RegisterBody } from "@aurahouse/protocol";
import { ApiError } from "./api";
import { login, register } from "./session";

type Mode = "login" | "register";

// Same format as the server's 400 answer: ["password: must be at least 8 characters"].
// (Typed by shape so the client needs no direct dependency on zod.)
function describeIssues(error: { issues: { path: PropertyKey[]; message: string }[] }): string[] {
  return error.issues.map((i) => `${i.path.map(String).join(".") || "form"}: ${i.message}`);
}

export function LoginScreen() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  // What went wrong, one line each. Empty = nothing to show.
  const [errors, setErrors] = useState<string[]>([]);
  // True while a request is on its way, so the button can't be clicked twice.
  const [busy, setBusy] = useState(false);

  function switchMode(next: Mode) {
    setMode(next);
    setErrors([]);
  }

  async function onSubmit(event: FormEvent) {
    // A <form> would normally reload the page on submit; we handle it ourselves.
    event.preventDefault();

    // Validate locally first. safeParse never throws: it returns success or the issues.
    const parsed =
      mode === "login"
        ? LoginBody.safeParse({ email, password })
        : RegisterBody.safeParse({ email, password, displayName });
    if (!parsed.success) {
      setErrors(describeIssues(parsed.error));
      return;
    }

    setBusy(true);
    setErrors([]);
    try {
      // On success the session store switches to "loggedIn" and App swaps this screen
      // for the 3D app, so this component disappears; nothing else to do here.
      if (mode === "login") await login(parsed.data as LoginBody);
      else await register(parsed.data as RegisterBody);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.issues?.length ? err.issues : [err.message]);
      } else {
        setErrors(["Can't reach the server. Is it running?"]);
      }
      setBusy(false);
    }
  }

  return (
    <div style={styles.page}>
      <form onSubmit={onSubmit} style={styles.card} noValidate>
        <h1 style={{ margin: "0 0 4px" }}>AuraHouse</h1>

        <div style={{ display: "flex", gap: 8, margin: "8px 0 16px" }}>
          <button type="button" onClick={() => switchMode("login")} style={tabStyle(mode === "login")}>
            Log in
          </button>
          <button type="button" onClick={() => switchMode("register")} style={tabStyle(mode === "register")}>
            Create account
          </button>
        </div>

        <label style={styles.label}>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={styles.input}
            autoFocus
          />
        </label>

        {mode === "register" && (
          <label style={styles.label}>
            Display name
            <input
              type="text"
              autoComplete="nickname"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              style={styles.input}
              maxLength={32}
            />
          </label>
        )}

        <label style={styles.label}>
          Password
          <input
            type="password"
            // Tells password managers whether to fill in a saved password or suggest a new one.
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.input}
          />
        </label>

        {errors.length > 0 && (
          <ul role="alert" style={styles.errors}>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <button type="submit" disabled={busy} style={styles.submit}>
          {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
        </button>
      </form>
    </div>
  );
}

function tabStyle(active: boolean): CSSProperties {
  return {
    flex: 1,
    padding: "6px 0",
    border: "none",
    borderBottom: `2px solid ${active ? "#4f8cff" : "transparent"}`,
    background: "none",
    fontWeight: active ? 600 : 400,
    color: active ? "#1e2230" : "#6e7781",
    cursor: "pointer",
  };
}

const styles = {
  page: {
    position: "fixed",
    inset: 0,
    display: "grid",
    placeItems: "center",
    background: "#1e2230",
    fontFamily: "system-ui, sans-serif",
  },
  card: {
    width: 320,
    padding: 24,
    borderRadius: 12,
    background: "white",
    display: "flex",
    flexDirection: "column",
  },
  label: { display: "flex", flexDirection: "column", gap: 4, marginBottom: 12, fontSize: 14 },
  input: { padding: 8, fontSize: 16, border: "1px solid #d0d7de", borderRadius: 6 },
  errors: { color: "#cf222e", fontSize: 14, margin: "0 0 12px", paddingLeft: 18 },
  submit: {
    padding: 10,
    fontSize: 16,
    border: "none",
    borderRadius: 6,
    background: "#4f8cff",
    color: "white",
    cursor: "pointer",
  },
} satisfies Record<string, CSSProperties>;
