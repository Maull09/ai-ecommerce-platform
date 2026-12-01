import { createHmac, timingSafeEqual } from "node:crypto";
import { ShopError } from "./catalog.ts";
export function key(name: string) {
  const value = process.env[name];
  if (!value || value.length < 24)
    throw new Error("Run pnpm run setup to configure " + name);
  return value;
}
export function same(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function sign(value: string, secret = "SESSION_SECRET") {
  return createHmac("sha256", key(secret)).update(value).digest("hex");
}
export function token(
  subject: string,
  audience: string,
  lifetime: number,
  secret = "SESSION_SECRET",
) {
  const claims = Buffer.from(
    JSON.stringify({ subject, audience, expires: Date.now() + lifetime }),
  ).toString("base64url");
  return claims + "." + sign(claims, secret);
}
export function verify(
  value: string | undefined,
  audience: string,
  secret = "SESSION_SECRET",
): string {
  const [body, mac] = String(value ?? "").split(".");
  if (!mac || !same(sign(body, secret), mac))
    throw new ShopError(401, "A valid session is required.");
  const data = JSON.parse(Buffer.from(body, "base64url").toString());
  if (data.audience !== audience || data.expires <= Date.now())
    throw new ShopError(401, "Session expired.");
  return data.subject;
}
export function cookie(header: string | undefined, name = "fw_guest") {
  return (header ?? "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(name + "="))
    ?.slice(name.length + 1);
}
export const origin = () => process.env.WEB_ORIGIN ?? "http://127.0.0.1:3100";
export function browserOrigin(value: string | undefined) {
  if (value !== origin())
    throw new ShopError(403, "Open the shop at " + origin());
}
export const simulator = "http://127.0.0.1:3103";
export async function paymentSession(order: {
  id: string;
  expires: Date | string;
  summary: { total: number; currency: string };
}) {
  const payload = {
    id: order.id,
    expires: order.expires,
    cents: order.summary.total,
    currency: order.summary.currency,
  };
  const response = await fetch(simulator + "/session", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-signature": sign(JSON.stringify(payload), "PAYMENT_SECRET"),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok)
    throw new ShopError(
      503,
      "Payment simulator unavailable. Reopen the pending order to retry.",
    );
  return (await response.json()) as { access: string; status: string };
}
