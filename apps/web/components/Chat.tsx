"use client";
import { useState, useEffect, useRef } from "react";
import { ConversationTools } from "./ConversationTools";
import { ChatReply, type ChatMessage } from "./ChatReply";
import { ArrowUp, Compass, ShoppingBag, ChevronUp } from "lucide-react";
import { api, problem, type Summary } from "./client";
export function Chat({
  inline = false,
  refresh,
  checkoutPanel,
}: {
  inline?: boolean;
  refresh: () => Promise<void>;
  checkoutPanel: (quote: (Summary & { id: string }) | null) => React.ReactNode;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]),
    [draft, setDraft] = useState(""),
    [live, setLive] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [checkout, setCheckout] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const conversation = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [quoted, setQuoted] = useState<(Summary & { id: string }) | null>(null);
  const [activity, setActivity] = useState("");
  useEffect(() => {
    let current = true;
    api<ChatMessage[]>("/assistant/history")
      .then((rows) => {
        if (current) setMessages(rows);
      })
      .catch((e) => {
        if (current) setError(problem(e));
      })
      .finally(() => {
        if (current) setLoadingHistory(false);
      });
    return () => {
      current = false;
    };
  }, []);
  useEffect(() => {
    const thread = conversation.current;
    if (inline && thread) {
      const last = end.current?.previousElementSibling;
      if (!busy && last)
        thread.scrollTop +=
          last.getBoundingClientRect().top -
          thread.getBoundingClientRect().top -
          12;
      else thread.scrollTop = thread.scrollHeight;
    } else if (busy || messages.length)
      end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, live, busy, inline]);
  async function send(value: string) {
    if (loadingHistory || busy || !value.trim()) return;
    setError("");
    setLive("");
    setActivity("Checking the local field guide…");
    setBusy(true);
    setDraft("");
    setMessages((m) => [...m, { role: "user", content: value }]);
    try {
      const response = await fetch("/assistant/turn", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: value }),
      });
      if (!response.ok || !response.body)
        throw new Error("Assistant busy or unavailable. Please retry.");
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        let at;
        while ((at = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, at);
          buffer = buffer.slice(at + 1);
          if (!line) continue;
          const event = JSON.parse(line);
          if (event.error) throw new Error(event.error);
          if (event.text) setLive((s) => s + event.text);
          if (event.tool)
            setActivity(
              (
                {
                  search_products: "Searching the catalog…",
                  get_cart: "Reading your bag…",
                  set_cart_item: "Updating your bag…",
                  quote_checkout: "Preparing your quote…",
                  get_order_status: "Checking your orders…",
                } as Record<string, string>
              )[event.tool] ?? "Checking…",
            );
          if (event.bagChanged) await refresh();
          if (event.checkout) {
            setQuoted(event.quote ?? null);
            setCheckout(true);
          }
          if (event.done) {
            setMessages((m) => [...m, event.entry]);
            setLive("");
          }
        }
      }
    } catch (e) {
      setError(problem(e));
      setDraft(value);
    } finally {
      setBusy(false);
      await refresh().catch(() => {});
    }
  }
  return (
    <section className={inline ? "chat inline-chat" : "chat"}>
      <div ref={conversation} className="conversation" aria-live="polite">
        {!inline && !messages.length && (
          <div className="welcome">
            <Compass size={32} />
            <h3>What are you packing for?</h3>
            <p>Find gear, compare sizes, or build your bag.</p>
            {[
              "Find a waterproof pack under $100",
              "Compare the two pack sizes",
            ].map((s) => (
              <button
                key={s}
                disabled={busy || loadingHistory}
                onClick={() => send(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((message, i) => (
          <ChatReply key={i} message={message} />
        ))}
        {busy &&
          (live ? (
            <ChatReply message={{ role: "assistant", content: live }} />
          ) : (
            <p className="chat-activity" role="status">
              {activity}
            </p>
          ))}
        {error && <p role="alert">{error}</p>}
        <div ref={end} />
      </div>
      {(!inline || engaged || messages.length > 0) && (
        <div className="chat-actions">
          <ConversationTools
            preview={messages
              .slice(-4)
              .map(
                (m) =>
                  (m.role === "user" ? "Shopper: " : "Field guide: ") +
                  m.content,
              )
              .join("\n")
              .slice(-3000)}
          />
          <button
            className="bag-link"
            aria-expanded={checkout}
            onClick={() => setCheckout(!checkout)}
          >
            {checkout ? (
              <ChevronUp size={16} aria-hidden="true" />
            ) : (
              <ShoppingBag size={16} aria-hidden="true" />
            )}
            {checkout ? "Close checkout" : "View bag and checkout"}
          </button>
        </div>
      )}
      {checkout && checkoutPanel(quoted)}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <input
          aria-label="Message the field guide"
          id={inline ? "home-guide-input" : undefined}
          onFocus={() => setEngaged(true)}
          placeholder="Ask about gear…"
          value={draft}
          maxLength={1200}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          aria-label="Send message"
          disabled={!draft.trim() || busy || loadingHistory}
        >
          <ArrowUp size={20} />
        </button>
      </form>
    </section>
  );
}
