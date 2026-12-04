export const pickupLocations = [
  "Fieldwork Downtown",
  "Fieldwork Trailhead",
] as const;
export function fulfillmentLocation(
  items: { available: number; trailhead: number; quantity: number }[],
  pickup?: string,
) {
  return pickupLocations.find(
    (place) =>
      (!pickup || place === pickup) &&
      items.every(
        (item) =>
          (place === pickupLocations[1]
            ? item.trailhead
            : item.available - item.trailhead) >= item.quantity,
      ),
  );
}
export type Preferences = {
  shipping: string;
  promo?: string;
  points?: number;
  zone?: string;
  pickup?: string;
};
export function estimate(
  delivery: Preferences,
  release?: string,
  orderedAt = new Date(),
) {
  const start = new Date(orderedAt);
  start.setUTCHours(0, 0, 0, 0);
  if (release && new Date(release) > start)
    start.setTime(new Date(release).getTime());
  const days =
    delivery.shipping === "pickup"
      ? 1
      : (delivery.shipping === "express" ? 1 : 3) +
        (delivery.zone === "regional" ? 2 : 0);
  const date = (n: number) =>
    new Date(start.getTime() + n * 86400000).toISOString().slice(0, 10);
  return {
    from: date(days),
    to: date(days + (delivery.shipping === "pickup" ? 0 : 2)),
    pickup: delivery.pickup,
  };
}
