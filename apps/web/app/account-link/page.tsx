"use client";
import { useEffect, useState } from "react";
import { ActionForm } from "../../components/ActionForm";
import { api } from "../../components/client";
export default function AccountLink() {
  const [link, setLink] = useState<{ purpose: string; token: string } | null>(
      null,
    ),
    [done, setDone] = useState(false);
  useEffect(() => {
    const [purpose, token] = location.hash.slice(1).split("/");
    if (["reset", "verify"].includes(purpose) && token)
      setLink({ purpose, token });
  }, []);
  return (
    <main className="tracking">
      <h1>{link?.purpose === "reset" ? "Reset password" : "Verify email"}</h1>
      {done ? (
        <p>
          {link?.purpose === "reset"
            ? "Password changed. Sign in with your new password."
            : "Your email is verified."}
        </p>
      ) : link ? (
        <ActionForm
          label={
            link.purpose === "reset" ? "Set new password" : "Confirm email"
          }
          action={async (f) => {
            await api("/shop/account/confirm", {
              ...link,
              password: f.get("password") ?? undefined,
            });
            history.replaceState(null, "", location.pathname);
            setDone(true);
          }}
        >
          {link.purpose === "reset" && (
            <label>
              New password
              <input
                name="password"
                autoComplete="new-password"
                type="password"
                minLength={10}
                maxLength={128}
                required
              />
            </label>
          )}
        </ActionForm>
      ) : (
        <p>Open the link from your account email.</p>
      )}
      <a href="/account">Return to your account</a>
    </main>
  );
}
