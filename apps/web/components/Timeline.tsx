import {
  BadgeCheck,
  Circle,
  CircleAlert,
  Clock3,
  CreditCard,
  MapPin,
  Package,
  RotateCcw,
  ShoppingBag,
  Store,
  Truck,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { Order } from "./client";

const stages: Record<string, [string, LucideIcon]> = {
  pending: ["Order placed", ShoppingBag],
  paid: ["Payment received", CreditCard],
  ready: ["Ready for pickup", Store],
  collected: ["Collected", BadgeCheck],
  shipped: ["Shipped", Truck],
  delivered: ["Delivered", Package],
  refunded: ["Refunded", RotateCcw],
  declined: ["Payment declined", XCircle],
  expired: ["Reservation expired", Clock3],
  exception: ["Payment under review", CircleAlert],
};

export function Timeline({
  order,
  card = false,
}: {
  order: Order;
  card?: boolean;
}) {
  const Container = card ? "section" : "details";
  const Heading = card ? "h4" : "summary";
  const events = order.timeline ?? [];
  const steps = events.some((e) => e.status === order.status)
    ? events
    : [...events, { status: order.status, at: "" }];
  return (
    <Container
      className={card ? "order-timeline order-service" : "order-timeline"}
    >
      <Heading>
        <MapPin size={16} aria-hidden="true" /> Order timeline
      </Heading>
      <ol>
        {steps.map((event) => {
          const [label, Icon] = stages[event.status] ?? [event.status, Circle];
          return (
            <li
              key={event.status}
              aria-current={event.status === order.status ? "step" : undefined}
            >
              <span className="timeline-icon">
                <Icon size={16} aria-hidden="true" />
              </span>
              <div>
                <strong>{label}</strong>
                {event.at && (
                  <time dateTime={event.at}>
                    {new Date(event.at).toLocaleString()}
                  </time>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {order.status === "pending" && (
        <p>Complete the simulated payment before the reservation expires.</p>
      )}
    </Container>
  );
}
