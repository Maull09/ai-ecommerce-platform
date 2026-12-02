import type { Order } from "./client";
const labels: Record<string, string> = {
  pending: "Order placed",
  paid: "Payment received",
  ready: "Ready for pickup",
  collected: "Collected",
  shipped: "Shipped",
  delivered: "Delivered",
  refunded: "Refunded",
  declined: "Payment declined",
  expired: "Reservation expired",
  exception: "Payment under review",
};
export function Timeline({ order }: { order: Order }) {
  return (
    <details>
      <summary>Order timeline</summary>
      <ol>
        {order.timeline?.map((e) => (
          <li key={e.status}>
            {labels[e.status] ?? e.status} ·{" "}
            <time dateTime={e.at}>{new Date(e.at).toLocaleString()}</time>
          </li>
        ))}
      </ol>
      {order.status === "pending" && (
        <p>Complete the simulated payment before the reservation expires.</p>
      )}
      {order.timeline?.every((e) => e.status !== order.status) && (
        <p>Current status: {labels[order.status] ?? order.status}</p>
      )}
    </details>
  );
}
