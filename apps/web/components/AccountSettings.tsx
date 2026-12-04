import { api } from "./client";
import { ActionForm } from "./ActionForm";
export type Address = {
  id: string;
  label: string;
  address: string;
  is_default: boolean;
};
export type Session = {
  id: string;
  browser: string;
  current: boolean;
  created: string;
  expires: string;
};
export function ForgotPassword() {
  return (
    <section className="dash-block">
      <h3>Reset password</h3>
      <ActionForm
        label="Send reset link"
        action={async (f) => {
          await api("/shop/account/reset-request", { email: f.get("email") });
          return "If that account exists, a link will arrive in the local inbox.";
        }}
      >
        <label>
          Account email
          <input required type="email" name="email" />
        </label>
      </ActionForm>
    </section>
  );
}
export function AddressEditor({
  address: a,
  reload,
}: {
  address: Address;
  reload: () => Promise<void>;
}) {
  return (
    <section className="dash-block">
      <h3>
        Edit {a.label || "address"}
        {a.is_default ? " (default)" : ""}
      </h3>
      <ActionForm
        label="Update address"
        action={async (f) => {
          await api("/shop/account/address/edit", {
            id: a.id,
            action: "save",
            label: f.get("label"),
            address: f.get("address"),
            isDefault: f.has("default"),
          });
          await reload();
        }}
      >
        <label>
          Address label
          <input name="label" maxLength={60} defaultValue={a.label} />
        </label>
        <label>
          Street address
          <textarea
            name="address"
            defaultValue={a.address}
            required
            minLength={5}
            maxLength={400}
          />
        </label>
        <label>
          <span>
            <input
              type="checkbox"
              name="default"
              defaultChecked={a.is_default}
            />{" "}
            Default for checkout
          </span>
        </label>
      </ActionForm>
      <ActionForm
        label="Remove address"
        action={async () => {
          await api("/shop/account/address/edit", {
            id: a.id,
            action: "remove",
          });
          await reload();
        }}
      />
    </section>
  );
}
export function AccountSettings({
  verified,
  sessions,
  reload,
}: {
  verified: boolean;
  sessions: Session[];
  reload: () => Promise<void>;
}) {
  return (
    <section className="dash-block">
      <h3>Account security</h3>
      <p>{verified ? "Email verified" : "Email verification pending"}</p>
      {!verified && (
        <ActionForm
          label="Send verification link"
          action={async () => {
            await api("/shop/account/verify-request", {});
            return "Check the local inbox.";
          }}
        />
      )}
      <ActionForm
        label="Change password"
        action={async (f) => {
          await api("/shop/account/password", {
            current: f.get("current"),
            password: f.get("password"),
            revoke: f.has("revoke"),
          });
          await reload();
          return "Password changed.";
        }}
      >
        <label>
          Current password
          <input
            type="password"
            autoComplete="current-password"
            name="current"
            required
          />
        </label>
        <label>
          New password
          <input
            type="password"
            autoComplete="new-password"
            name="password"
            minLength={10}
            maxLength={128}
            required
          />
        </label>
        <label>
          <span>
            <input type="checkbox" name="revoke" defaultChecked /> Sign out
            other devices
          </span>
        </label>
      </ActionForm>
      <h3>Active sessions</h3>
      {sessions.map((s) => (
        <div key={s.id} className="order">
          <p>
            {s.current ? "This browser" : "Other browser"} · Signed in{" "}
            {new Date(s.created).toLocaleString()}
          </p>
          <small>{s.browser}</small>
          {!s.current && (
            <ActionForm
              label="Sign out this device"
              action={async () => {
                await api("/shop/account/session/revoke", { id: s.id });
                await reload();
              }}
            />
          )}
        </div>
      ))}
    </section>
  );
}
