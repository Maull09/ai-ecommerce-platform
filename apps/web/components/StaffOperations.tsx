"use client";
import { useEffect, useState } from "react";
import { api, problem } from "./client";
import { ActionForm } from "./ActionForm";
import { Thread, type Message } from "./OrderSupport";
export type Member = {
  login: string;
  role: "manager" | "fulfillment" | "catalog";
};
type Work = {
  kind: "ticket" | "order";
  id: string;
  order_id: string;
  status: string;
  assignee: string | null;
  since: string;
};
type Queue = { work: Work[]; people: { login: string }[] };
type Audit = {
  id: number;
  actor: string;
  subject: string;
  action: string;
  previous: Record<string, unknown> | null;
  current_value: Record<string, unknown>;
  created: string;
};

function TicketReply({
  id,
  reload,
}: {
  id: string;
  reload: () => Promise<void>;
}) {
  const [thread, setThread] = useState<Message[]>([]),
    [error, setError] = useState("");
  const path = "/shop/staff/ticket/" + id;
  useEffect(() => {
    void api<Message[]>(path)
      .then(setThread)
      .catch((e) => setError(problem(e)));
  }, [path]);
  return (
    <>
      <Thread messages={thread} />
      {error && <p role="alert">{error}</p>}
      <ActionForm
        label="Reply to ticket"
        action={async (f) => {
          await api(path, { body: f.get("body"), close: f.has("close") });
          setThread(await api(path));
          await reload();
        }}
      >
        <label>
          Ticket reply
          <textarea name="body" maxLength={2000} required />
        </label>
        <label>
          <span>
            <input type="checkbox" name="close" /> Close ticket after reply
          </span>
        </label>
      </ActionForm>
    </>
  );
}
function waitingTime(since: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(since)) / 60000),
  );
  if (minutes < 1) return "less than a minute";
  if (minutes < 60) return minutes + " min";
  if (minutes < 1440) return Math.floor(minutes / 60) + " h";
  return Math.floor(minutes / 1440) + " d";
}
export function WorkQueue({
  member,
  findOrder,
  revision,
}: {
  member: Member;
  findOrder: (id: string) => void;
  revision: unknown;
}) {
  const [owner, setOwner] = useState(""),
    [queue, setQueue] = useState<Queue>({ work: [], people: [] }),
    [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const path = "/shop/staff/work?owner=" + encodeURIComponent(owner);
  const reload = async () => setQueue(await api(path));
  useEffect(() => {
    let current = true;
    void api<Queue>(path)
      .then((q) => {
        if (current) setQueue(q);
      })
      .catch((e) => {
        if (current) setError(problem(e));
      });
    return () => {
      current = false;
    };
  }, [path, revision]);
  return (
    <details>
      <summary>Work queue</summary>
      <label>
        Queue view
        <select value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">All open work</option>
          <option value={member.login}>Assigned to me</option>
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      {!queue.work.length && <p>No open work in this view.</p>}
      {queue.work.map((w) => (
        <div key={w.kind + w.id} className="order">
          <strong>
            {w.kind === "order" ? "Order" : "Support ticket"} ·{" "}
            {w.order_id.slice(0, 8)} · {w.status}
          </strong>
          <p>
            {w.assignee ?? "Unassigned"} · Waiting {waitingTime(w.since)} ·
            Since {new Date(w.since).toLocaleString()}
          </p>
          <ActionForm
            label="Save assignment"
            action={async (f) => {
              await api("/shop/staff/assign", {
                kind: w.kind,
                id: w.id,
                owner: f.get("owner") || null,
              });
              await reload();
            }}
          >
            <label>
              Assigned staff
              <select
                name="owner"
                key={w.assignee}
                defaultValue={w.assignee ?? ""}
              >
                <option value="">Unassigned</option>
                {queue.people.map((p) => (
                  <option key={p.login}>{p.login}</option>
                ))}
              </select>
            </label>
          </ActionForm>
          {w.kind === "order" ? (
            <button onClick={() => findOrder(w.id)}>
              Open fulfillment order
            </button>
          ) : (
            <button
              aria-expanded={open === w.id}
              onClick={() => setOpen(open === w.id ? null : w.id)}
            >
              Ticket conversation
            </button>
          )}
          {w.kind === "ticket" && open === w.id && (
            <TicketReply id={w.id} reload={reload} />
          )}
        </div>
      ))}
    </details>
  );
}
export function ManagerTools({ member }: { member: Member }) {
  const [people, setPeople] = useState<Member[]>([]),
    [error, setError] = useState("");
  const load = async () => setPeople(await api("/shop/staff/accounts"));
  useEffect(() => {
    void load().catch((e) => setError(problem(e)));
  }, []);
  const [audit, setAudit] = useState<Audit[]>([]);
  return (
    <>
      <details>
        <summary>Staff accounts</summary>
        <ActionForm
          label="Create staff account"
          action={async (f) => {
            await api("/shop/staff/accounts", Object.fromEntries(f));
            await load();
            return "Account created.";
          }}
        >
          <label>
            Staff login
            <input name="login" required minLength={2} maxLength={60} />
          </label>
          <label>
            Initial password
            <input
              type="password"
              name="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
            />
          </label>
          <label>
            Role
            <select name="role">
              <option>catalog</option>
              <option>fulfillment</option>
              <option>manager</option>
            </select>
          </label>
        </ActionForm>
      </details>
      {error && <p role="alert">{error}</p>}
      <details>
        <summary>Change staff roles</summary>
        {people
          .filter((p) => p.login !== member.login && p.login !== "local-staff")
          .map((p) => (
            <ActionForm
              key={p.login + p.role}
              label="Update role"
              action={async (f) => {
                await api("/shop/staff/accounts/role", {
                  login: p.login,
                  role: f.get("role"),
                });
                await load();
              }}
            >
              <label>
                {p.login}
                <select name="role" defaultValue={p.role}>
                  <option>catalog</option>
                  <option>fulfillment</option>
                  <option>manager</option>
                </select>
              </label>
            </ActionForm>
          ))}
      </details>
      <details>
        <summary>Staff audit history</summary>
        <ActionForm
          label="Look up changes"
          action={async (f) => {
            const rows = await api<Audit[]>(
              "/shop/staff/audit?subject=" +
                encodeURIComponent(String(f.get("subject") ?? "")),
            );
            setAudit(rows);
            return rows.length + " changes.";
          }}
        >
          <label>
            SKU, order reference or staff login
            <input name="subject" maxLength={80} />
          </label>
        </ActionForm>
        {audit.map((a) => (
          <div className="order" key={a.id}>
            <strong>
              {a.actor} · {a.action} · {a.subject}
            </strong>
            <p>{new Date(a.created).toLocaleString()}</p>
            <ul>
              {Object.entries(a.current_value)
                .filter(
                  ([key, value]) =>
                    JSON.stringify(a.previous?.[key]) !== JSON.stringify(value),
                )
                .map(([key, value]) => (
                  <li key={key}>
                    {key}: {JSON.stringify(a.previous?.[key]) ?? "—"} →{" "}
                    {JSON.stringify(value)}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </details>
    </>
  );
}
