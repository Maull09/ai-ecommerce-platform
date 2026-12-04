import { ArrowLeft } from "lucide-react";
import { Timeline } from "../../../components/Timeline";
import { money, type Order } from "../../../components/client";
export const dynamic = "force-dynamic";
export default async function Track({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const res = await fetch(
    "http://127.0.0.1:3101/shop/track/" + encodeURIComponent(key),
    { cache: "no-store" },
  ).catch(() => null);
  const order: Order | null = res?.ok ? await res.json() : null;
  return (
    <main className="tracking">
      <a href="/" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" /> Fieldwork Supply
      </a>
      <h1>Order tracking</h1>
      {order ? (
        <>
          <p>
            Order {order.id.slice(0, 8)} · <strong>{order.status}</strong>
          </p>
          <ul>
            {order.summary.items.map((i) => (
              <li key={i.sku}>
                {i.quantity} × {i.name} · {i.color}
              </li>
            ))}
          </ul>
          <p>Total {money(order.summary.total)}</p>
          <Timeline order={order} />
          {order.tracking && (
            <p>
              {order.carrier} · {order.tracking}
            </p>
          )}
        </>
      ) : (
        <p>Order unavailable. Check the link in your receipt.</p>
      )}
    </main>
  );
}
