"use client";
import { useState, type ReactNode } from "react";
import { problem } from "./client";
export function ActionForm({
  children,
  label,
  action,
}: {
  children?: ReactNode;
  label: string;
  action: (fields: FormData) => Promise<string | void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState("");
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        setStatus("");
        try {
          setStatus((await action(fields)) || "Saved.");
        } catch (err) {
          setError(problem(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <button disabled={busy}>{busy ? "Working…" : label}</button>
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
    </form>
  );
}
