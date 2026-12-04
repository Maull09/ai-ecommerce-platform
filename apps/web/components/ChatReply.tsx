import { memo, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUpRight, Compass } from "lucide-react";
import { gearLink, money, type Product } from "./client";

export type ChatMessage = {
  role: string;
  content: string;
  products?: Product[];
};

function GearMatch({ variants }: { variants: Product[] }) {
  const [selected, setSelected] = useState(variants[0].sku);
  const item = variants.find((p) => p.sku === selected) ?? variants[0];
  return (
    <article className="gear-match">
      <a
        href={gearLink(item)}
        onClick={() => {
          void fetch("/shop/metric", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ event: "assistant_product_click" }),
            keepalive: true,
          }).catch(() => {});
        }}
      >
        <img
          src={item.image}
          alt={item.name + " in " + item.color}
          loading="lazy"
        />
        <div>
          <h4>
            {item.name} <ArrowUpRight size={15} aria-hidden="true" />
          </h4>
          <p className="match-price">{money(item.cents)}</p>
          <p className="match-specs">{item.specs}</p>
          {variants.length === 1 && <p className="match-color">{item.color}</p>}
        </div>
      </a>
      {variants.length > 1 && (
        <label className="match-variant">
          Variant
          <select
            aria-label={"Variant of " + item.name}
            value={item.sku}
            onChange={(e) => setSelected(e.target.value)}
          >
            {variants.map((p) => (
              <option key={p.sku} value={p.sku}>
                {p.color} · {p.specs.split(" · ")[0]}
              </option>
            ))}
          </select>
        </label>
      )}
    </article>
  );
}

export const ChatReply = memo(function ChatReply({
  message,
}: {
  message: ChatMessage;
}) {
  if (message.role === "user")
    return (
      <div className="bubble user">
        <small className="chat-author">You</small>
        <p>{message.content}</p>
      </div>
    );
  const groups = new Map<string, Product[]>();
  for (const product of message.products ?? []) {
    const variants = groups.get(product.product_code);
    if (variants) variants.push(product);
    else groups.set(product.product_code, [product]);
  }
  return (
    <div className="bubble assistant">
      <small className="chat-author">
        <Compass size={16} aria-hidden="true" /> Field guide
      </small>
      <div className="chat-markdown">
        <Markdown
          skipHtml
          remarkPlugins={[remarkGfm]}
          disallowedElements={["img"]}
          components={{
            table: ({ children }) => (
              <div className="chat-table">
                <table>{children}</table>
              </div>
            ),
          }}
        >
          {message.content}
        </Markdown>
      </div>
      {groups.size > 0 && (
        <div className="gear-matches">
          {Array.from(groups, ([code, variants]) => (
            <GearMatch key={code} variants={variants} />
          ))}
        </div>
      )}
    </div>
  );
});
