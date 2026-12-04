"use client";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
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
export function OrderSupport({
  id,
  card = false,
}: {
  id: string;
  card?: boolean;
}) {
  const [open, setOpen] = useState(card);
  const Container = card ? "section" : "details";
  const Heading = card ? "h4" : "summary";
  const path = "/shop/orders/" + id + "/ticket";
  const [ticket, setTicket] = useState<{
      messages: Message[];
      closed: boolean;
    } | null>(null),
    [error, setError] = useState("");
  const reload = async () => setTicket(await api(path));
  useEffect(() => {
    if (!open) return;
    let current = true;
    setError("");
    api<NonNullable<typeof ticket>>(path)
      .then((data) => {
        if (current) setTicket(data);
      })
      .catch((e) => {
        if (current) setError(problem(e));
      });
    return () => {
      current = false;
    };
  }, [open, path]);
  return (
    <Container
      className={card ? "order-service" : undefined}
      onToggle={
        card
          ? undefined
          : (e) => setOpen((e.currentTarget as HTMLDetailsElement).open)
      }
    >
      <Heading>
        {card && <MessageCircle size={16} aria-hidden="true" />} Order support
      </Heading>
      {error && (
        <p role="alert">
          {error}{" "}
          <button
            onClick={() =>
              void reload()
                .then(() => setError(""))
                .catch((e) => setError(problem(e)))
            }
          >
            Retry
          </button>
        </p>
      )}
      {!error && !ticket && <p>Loading support…</p>}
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
    </Container>
  );
}
