import { useState } from "react";
import { KeyRound, MountainSnow, UserRound } from "lucide-react";
import { api, problem } from "./client";

export function StaffLogin({ signedIn }: { signedIn: () => Promise<void> }) {
  const [individual, setIndividual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <section className="staff-login">
      <div className="staff-login-photo">
        <img src="/gear/ridge.jpg" alt="A hiker on an alpine ridge" />
        <a href="/" className="staff-brand">
          <MountainSnow /> Fieldwork Supply
        </a>
      </div>
      <div className="staff-login-card">
        <h1>Staff workspace</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const credentials = Object.fromEntries(
              new FormData(e.currentTarget),
            );
            delete credentials.method;
            setBusy(true);
            setError("");
            try {
              await api("/shop/staff/login", credentials);
              await signedIn();
            } catch (e) {
              setError(problem(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset className="login-method">
            <legend>Sign-in method</legend>
            {[false, true].map((personal) => (
              <label key={String(personal)}>
                <input
                  type="radio"
                  name="method"
                  value={personal ? "individual" : "key"}
                  checked={individual === personal}
                  disabled={busy}
                  onChange={() => {
                    setIndividual(personal);
                    setError("");
                  }}
                />
                {personal ? <UserRound size={16} /> : <KeyRound size={16} />}{" "}
                {personal ? "Staff account" : "Local key"}
              </label>
            ))}
          </fieldset>
          {individual && (
            <label>
              Staff login
              <input name="login" autoComplete="username" required />
            </label>
          )}
          <label>
            {individual ? "Staff password" : "Local staff key"}
            <input
              key={String(individual)}
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </section>
  );
}
