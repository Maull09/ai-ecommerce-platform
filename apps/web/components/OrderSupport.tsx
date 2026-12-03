"use client";
import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { api, problem } from "./client";
export type Message = { staff: string | null; body: string; created: string };
export function Thread({ messages }: { messages: Message[] }) {
  return (
    <ol>
      {messages.map((m, i) => (
        <li key={i}>
          <strong>{m.staff ?? "Customer"}</strong> ·{" "}
          {new Date(m.created).toLocaleString()}
          <p>{m.body}</p>
        </li>
      ))}
    </ol>
  );
}
export function OrderSupport({ id }: { id: string }) {
  const path = "/shop/orders/" + id + "/ticket";
  const [ticket, setTicket] = useState<{
      messages: Message[];
      closed: boolean;
    } | null>(null),
    [error, setError] = useState("");
  const reload = async () => setTicket(await api(path));
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open)
          void reload().catch((e) => setError(problem(e)));
      }}
    >
      <summary>Order support</summary>
      {error && <p role="alert">{error}</p>}
      {ticket && (
        <>
          <Thread messages={ticket.messages} />
          {ticket.closed && <p>Ticket closed. Sending a message reopens it.</p>}
          <ActionForm
            key={ticket.messages.length}
            label="Send support message"
            action={async (f) => {
              await api(path, { body: f.get("body") });
              await reload();
            }}
          >
            <label>
              Message about this order
              <textarea name="body" maxLength={2000} required />
            </label>
          </ActionForm>
        </>
      )}
    </details>
  );
}
