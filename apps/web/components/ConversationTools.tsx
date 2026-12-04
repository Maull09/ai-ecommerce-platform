import { Headphones, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { api, problem } from "./client";
import { ActionForm } from "./ActionForm";
type Message = {
  id: string;
  question?: string;
  excerpt?: string;
  answer?: string;
  reply?: string;
};
export function ConversationTools({
  sku,
  preview = "",
}: {
  sku?: string;
  preview?: string;
}) {
  const handoff = !sku,
    path = sku
      ? "/shop/variant/" + encodeURIComponent(sku) + "/questions"
      : "/shop/handoffs";
  const [rows, setRows] = useState<Message[]>([]),
    [error, setError] = useState("");
  async function load() {
    setRows(await api(path));
  }
  useEffect(() => {
    let current = true;
    api<Message[]>(path)
      .then((v) => {
        if (current) setRows(v);
      })
      .catch((e) => {
        if (current) setError(problem(e));
      });
    return () => {
      current = false;
    };
  }, [path]);
  const fields = (
    <>
      {rows.map((r) => (
        <blockquote key={r.id}>
          <p>{r.question ?? r.excerpt}</p>
          <small>{r.answer ?? r.reply ?? "Awaiting staff reply"}</small>
        </blockquote>
      ))}
      {error && <p role="alert">{error}</p>}
      <ActionForm
        label={handoff ? "Send to staff" : "Ask a question"}
        action={async (f) => {
          await api(path, {
            [handoff ? "excerpt" : "question"]: f.get("text"),
          });
          await load();
          return "Sent to staff.";
        }}
      >
        <label>
          {handoff
            ? "Preview and edit the excerpt to share"
            : "Question about this variant"}
          <textarea
            key={preview}
            name="text"
            defaultValue={preview}
            minLength={3}
            maxLength={handoff ? 3000 : 600}
            required
          />
        </label>
      </ActionForm>
    </>
  );
  if (!handoff)
    return (
      <>
        <h2>Product questions and answers</h2>
        {fields}
      </>
    );
  return (
    <details
      className="gear-section"
      onToggle={(e) => {
        if (e.currentTarget.open)
          void load().catch((e) => setError(problem(e)));
      }}
    >
      <summary>
        <Headphones size={16} aria-hidden="true" /> Contact store staff{" "}
        <ChevronDown className="support-chevron" size={14} aria-hidden="true" />
      </summary>
      {fields}
    </details>
  );
}
