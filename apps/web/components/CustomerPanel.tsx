import {
  UserRound,
  LayoutDashboard,
  MapPin,
  ShoppingBag,
  ShieldCheck,
  Heart,
} from "lucide-react";
import { OrderLines } from "./DashboardGear";
import { ActionForm } from "./ActionForm";
import { Timeline } from "./Timeline";
import { Wishlist } from "./SavedGear";
import { OrderSupport } from "./OrderSupport";
import { useEffect, useState } from "react";
import { api, money, problem, type Cart, type Order } from "./client";

export function BuyAgain({
  order,
  bag,
  refresh,
}: {
  order: Order;
  bag: Cart;
  refresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  if (
    !["paid", "shipped", "ready", "delivered", "collected"].includes(
      order.status,
    )
  )
    return null;
  async function repeat() {
    setBusy(true);
    try {
      const result = await api<{
        added: { sku: string; quantity: number; cents: number }[];
        unavailable: string[];
      }>("/shop/orders/" + order.id + "/buy-again", { version: bag.version });
      function itemName(sku: string) {
        const line = order.summary.items.find((item) => item.sku === sku);
        return line
          ? [line.name, line.color, line.specs?.split(" · ")[0]]
              .filter(Boolean)
              .join(" · ")
          : "Item";
      }
      setMessage(
        [
          ...result.added.map(
            (v) =>
              "Added " +
              v.quantity +
              " × " +
              itemName(v.sku) +
              " at " +
              money(v.cents) +
              " each.",
          ),
          ...result.unavailable.map(
            (v) =>
              "Unavailable in the requested quantity: " + itemName(v) + ".",
          ),
        ].join(" "),
      );
    } catch (e) {
      setMessage(problem(e));
    } finally {
      await refresh().catch((e) => setMessage(problem(e)));
      setBusy(false);
    }
  }
  return (
    <>
      <button disabled={busy} onClick={repeat}>
        Buy again
      </button>
      <small role="status">{message}</small>
    </>
  );
}

import {
  AccountSettings,
  AddressEditor,
  ForgotPassword,
  type Address,
  type Session,
} from "./AccountSettings";
type Profile = {
  verified: boolean;
  points: number;
  sessions: Session[];
  email: string | null;
  displayName?: string;
  addresses: Address[];
};
export function CustomerPanel({
  bag,
  refresh,
  openBag,
  onIdentityChange,
}: {
  bag: Cart;
  refresh: () => Promise<void>;
  openBag: () => void;
  onIdentityChange: () => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null),
    [orders, setOrders] = useState<Order[]>([]);
  const [more, setMore] = useState(false);
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [area, setArea] = useState("Overview");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    const user = await api<Profile>("/shop/account");
    setProfile(user);
    if (user.email) {
      const first = await api<Order[]>("/shop/orders");
      setOrders(first);
      setMore(first.length === 30);
    }
  }
  useEffect(() => {
    void load().catch((e) => setError(problem(e)));
  }, []);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  async function identity(path: string, data: unknown) {
    await api("/shop/account/" + path, data);
    sessionStorage.removeItem("fw_recent");
    onIdentityChange();
  }
  return (
    <section className="shop-panel">
      {error && <p role="alert">{error}</p>}
      {!profile ? (
        <p>Loading account…</p>
      ) : !profile.email ? (
        <div className="account-entry">
          <section className="account-card">
            {mode === "reset" ? (
              <>
                <ForgotPassword />
                <button onClick={() => setMode("login")}>
                  Back to sign in
                </button>
              </>
            ) : (
              <>
                <form
                  className="form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    if (!String(data.displayName ?? "").trim())
                      delete data.displayName;
                    void run(() => identity(mode, data));
                  }}
                >
                  <h2>{mode === "login" ? "Sign in" : "Create an account"}</h2>
                  {mode === "register" && (
                    <label>
                      Profile name (optional)
                      <input
                        name="displayName"
                        autoComplete="nickname"
                        maxLength={60}
                      />
                    </label>
                  )}
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      autoComplete="username"
                      required
                      maxLength={250}
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      name="password"
                      minLength={10}
                      maxLength={128}
                      required
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                    />
                  </label>
                  {mode === "register" && (
                    <small>Use at least 10 characters.</small>
                  )}
                  <button className="primary" disabled={busy}>
                    {mode === "login" ? "Sign in" : "Create account"}
                  </button>
                </form>
                <button
                  disabled={busy}
                  onClick={() => {
                    setMode(mode === "login" ? "register" : "login");
                    setError("");
                  }}
                >
                  {mode === "login"
                    ? "Create an account"
                    : "Use an existing account"}
                </button>
                {mode === "login" && (
                  <button onClick={() => setMode("reset")}>
                    Forgot password?
                  </button>
                )}
              </>
            )}
          </section>
          <img
            className="account-landscape"
            src="/gear/ridge.jpg"
            alt="Sunlit mountain trail"
          />
        </div>
      ) : (
        <div className="customer-workspace">
          <aside className="account-rail">
            <UserRound size={26} aria-hidden="true" />
            <strong>{profile.displayName || "Your account"}</strong>
            <small>{profile.email}</small>
            <nav aria-label="Account navigation">
              {(
                [
                  ["Overview", LayoutDashboard],
                  ["Orders", ShoppingBag],
                  ["Wishlist", Heart],
                  ["Addresses", MapPin],
                  ["Profile & security", ShieldCheck],
                ] as const
              ).map(([name, Icon]) => (
                <button
                  key={name}
                  aria-current={area === name ? "page" : undefined}
                  onClick={() => {
                    setArea(name);
                    setSelected(null);
                  }}
                >
                  <Icon size={18} aria-hidden="true" />
                  {name}
                </button>
              ))}
            </nav>
            <button
              disabled={busy}
              onClick={() => run(() => identity("logout", {}))}
            >
              Sign out
            </button>
          </aside>
          <div className="account-pane">
            {area === "Overview" && (
              <section className="account-card">
                <h2>Account overview</h2>
                <div className="account-stats">
                  <div>
                    <strong>{profile.points}</strong>
                    <small>Loyalty points</small>
                  </div>
                  <div>
                    <strong>{profile.addresses.length}</strong>
                    <small>Saved addresses</small>
                  </div>
                </div>
                <h3>Latest order</h3>
                {orders[0] ? (
                  <>
                    <div className="record-head">
                      <strong>#{orders[0].id.slice(0, 8)}</strong>
                      <span className="staff-status">{orders[0].status}</span>
                      <b>{money(orders[0].summary.total)}</b>
                    </div>
                    <OrderLines items={orders[0].summary.items} />
                    <button
                      onClick={() => {
                        setArea("Orders");
                        setSelected(orders[0].id);
                      }}
                    >
                      View order
                    </button>
                  </>
                ) : (
                  <p>Your first order will appear here after checkout.</p>
                )}
              </section>
            )}
            {area === "Orders" && (
              <section className="account-card account-orders">
                <h2>
                  <ShoppingBag size={21} /> Order history
                </h2>
                {!orders.length && (
                  <p>Your account orders will appear here after checkout.</p>
                )}
                {selected && (
                  <button onClick={() => setSelected(null)}>
                    Back to order history
                  </button>
                )}
                {orders
                  .filter((o) => !selected || o.id === selected)
                  .map((o) => (
                    <article className="dash-record" key={o.id}>
                      <div className="record-head">
                        <strong>#{o.id.slice(0, 8)}</strong>
                        <span className="staff-status">{o.status}</span>
                        <b>{money(o.summary.total)}</b>
                      </div>
                      <OrderLines items={o.summary.items} />
                      {selected ? (
                        <div className="order-services">
                          <Timeline order={o} card />
                          <OrderSupport id={o.id} card />
                        </div>
                      ) : (
                        <button onClick={() => setSelected(o.id)}>
                          View order
                        </button>
                      )}
                      <BuyAgain order={o} bag={bag} refresh={refresh} />
                    </article>
                  ))}
                {more && !selected && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const page = await api<Order[]>(
                          "/shop/orders?before=" + orders[orders.length - 1].id,
                        );
                        setOrders((previous) => [...previous, ...page]);
                        setMore(page.length === 30);
                      })
                    }
                  >
                    Older orders
                  </button>
                )}
              </section>
            )}
            {area === "Profile & security" && (
              <section className="account-card account-settings">
                <h2>
                  <ShieldCheck size={21} /> Profile &amp; security
                </h2>
                <section className="dash-block">
                  <h3>Edit profile name</h3>
                  <ActionForm
                    label="Save profile name"
                    action={async (f) => {
                      await api("/shop/account/profile", {
                        displayName: f.get("displayName"),
                      });
                      await Promise.all([load(), refresh()]);
                      return "Profile name saved.";
                    }}
                  >
                    <label>
                      Profile name
                      <input
                        name="displayName"
                        defaultValue={profile.displayName}
                        required
                        maxLength={60}
                        autoComplete="nickname"
                      />
                    </label>
                  </ActionForm>
                </section>
                <AccountSettings
                  verified={profile.verified}
                  sessions={profile.sessions}
                  reload={load}
                />
              </section>
            )}
            {area === "Addresses" && (
              <section className="account-card account-addresses">
                <h2>
                  <MapPin size={21} /> Delivery addresses
                </h2>
                {profile.addresses.map((a) => (
                  <div key={a.id} className="dash-record">
                    <p>
                      {a.label && a.label + " · "}
                      {a.address}
                      {a.is_default ? " · Default" : ""}
                    </p>
                    <AddressEditor
                      address={a}
                      reload={async () => {
                        await load();
                        await refresh();
                      }}
                    />
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await api("/shop/delivery", {
                            email: profile.email,
                            address: a.address,
                            shipping:
                              bag.delivery?.shipping === "express"
                                ? "express"
                                : "standard",
                          });
                          await refresh();
                          openBag();
                        })
                      }
                    >
                      Use for checkout
                    </button>
                  </div>
                ))}
                <form
                  className="form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const data = Object.fromEntries(new FormData(form));
                    void run(async () => {
                      await api("/shop/account/address", data);
                      await load();
                      form.reset();
                    });
                  }}
                >
                  <label>
                    New delivery address
                    <textarea
                      name="address"
                      minLength={5}
                      maxLength={400}
                      required
                    />
                  </label>
                  <button disabled={busy}>Save address</button>
                </form>
              </section>
            )}
            {area === "Wishlist" && (
              <section className="account-card account-saved">
                <h2>
                  <Heart size={21} /> Saved gear
                </h2>
                <Wishlist />
              </section>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
