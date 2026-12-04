export type Product = {
  product_code: string;
  sku: string;
  name: string;
  description?: string | null;
  sold_count?: number;
  rating_average?: number | null;
  review_count?: number;
  color: string;
  category: string;
  specs: string;
  image: string;
  cents: number;
  regular_cents?: number;
  sale_kind?: "flash" | "discount" | null;
  sale_percent?: number;
  sale_end?: string | null;
  available: number;
  trailhead: number;
  published: boolean;
  release_date?: string | null;
  gallery?: { image: string; label: string }[];
  capacity_l?: string | null;
  laptop_inches?: string | null;
  waterproof?: boolean | null;
  torso_min_cm?: number | null;
  torso_max_cm?: number | null;
};
export type Line = Product & { quantity: number };
export type Cart = {
  profileName?: string | null;
  items: Line[];
  version: number;
  points?: number;
  defaultDelivery?: { email: string; address: string; shipping: string };
  delivery?: {
    email: string;
    address: string;
    shipping: string;
    zone?: string;
    gift?: boolean;
    giftMessage?: string;
    pickup?: string;
    promo?: string;
    points?: number;
  };
};
export type Summary = {
  items: Line[];
  total: number;
  discount?: number;
  redeemed?: number;
  estimate?: { from: string; to: string; pickup?: string };
  shipping?: string;
  promo?: string;
  subtotal: number;
  saleSavings?: number;
  giftFee?: number;
  giftMessage?: string;
  location?: string;
  freight: number;
  tax: number;
  currency: string;
};
export type Order = {
  id: string;
  status: string;
  summary: Summary;
  carrier?: string;
  tracking?: string;
  timeline?: { status: string; at: string }[];
};
export const preorder = (p: Product) =>
  Boolean(
    p.release_date &&
      p.release_date.slice(0, 10) > new Date().toISOString().slice(0, 10),
  );
export const money = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: n % 100 ? 2 : 0,
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    cache: "no-store",
    ...(body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(
      error.error ?? "The shop could not complete that request. Try again.",
    );
  }
  return res.json();
}
export const problem = (e: unknown) =>
  e instanceof Error ? e.message : "Please try again.";

export function gearLink(p: Pick<Product, "product_code" | "sku">) {
  return (
    "/products/" +
    encodeURIComponent(p.product_code) +
    "?" +
    new URLSearchParams({ variant: p.sku })
  );
}
