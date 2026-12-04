import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { pool, transaction } from "../../db/index.ts";
import { ShopError } from "./catalog.ts";
import { cookie, verify } from "./local.ts";
import { guestRow } from "./cart.ts";

const derive = promisify(scrypt);
const credentials = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(250)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(10).max(128),
});
export const displayNameInput = z.string().trim().min(1).max(60);
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export async function account(header: string | undefined) {
  const session = cookie(header, "fw_account");
  if (!session) return null;
  const { rows } = await pool.query(
    `SELECT c.shopper,c.email,c.display_name,c.verified,c.points FROM customer_sessions s JOIN customers c USING(shopper)
     WHERE s.digest=$1 AND s.expires>now()`,
    [digest(session)],
  );
  return rows[0] as
    | {
        shopper: string;
        email: string;
        display_name: string | null;
        verified: boolean;
        points: number;
      }
    | undefined;
}
export async function shopper(header: string | undefined) {
  const customer = await account(header);
  if (customer) return customer.shopper;
  return verify(cookie(header), "guest");
}
export async function authenticate(
  mode: "register" | "login",
  input: unknown,
  anonymous: string,
  browser = "Browser",
) {
  const { email, password } = credentials.parse(input);
  const displayName =
    mode === "register"
      ? z.object({ displayName: displayNameInput.optional() }).parse(input)
          .displayName
      : undefined;
  const existing =
    mode === "login"
      ? (
          await pool.query(
            "SELECT shopper,password_hash FROM customers WHERE email=$1",
            [email],
          )
        ).rows[0]
      : null;
  const [salt, expected] = existing?.password_hash.split(".") ?? [
    randomBytes(16).toString("hex"),
    "",
  ];
  const hash = (await derive(password, salt, 64)) as Buffer;
  if (
    mode === "login" &&
    (!existing || !timingSafeEqual(hash, Buffer.from(expected, "hex")))
  )
    throw new ShopError(401, "Check your email and password.");
  const id = existing?.shopper ?? randomUUID();
  const session = randomBytes(32).toString("base64url");
  await transaction(async (db) => {
    if (mode === "register") {
      await db.query("INSERT INTO guests(id) VALUES($1)", [id]);
      const inserted = await db.query(
        "INSERT INTO customers(shopper,email,password_hash,display_name) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING",
        [id, email, salt + "." + hash.toString("hex"), displayName ?? null],
      );
      if (!inserted.rowCount)
        throw new ShopError(
          409,
          "Unable to create an account with this email.",
        );
    }
    const guest = await guestRow(db, anonymous);
    const customer = await guestRow(db, id);
    if (mode === "login") {
      const current = await db.query(
        "SELECT 1 FROM customers WHERE shopper=$1 AND password_hash=$2 FOR UPDATE",
        [id, existing.password_hash],
      );
      if (!current.rowCount)
        throw new ShopError(401, "Password changed. Sign in again.");
    } else {
      await db.query(
        "INSERT INTO account_links(shopper,purpose,expires) VALUES($1,'verify',now()+interval '24 hours')",
        [id],
      );
    }

    const bag: Record<string, number> = customer.cart;
    const remaining: Record<string, number> = {};
    for (const [sku, qty] of Object.entries(
      guest.cart as Record<string, number>,
    )) {
      const combined = (bag[sku] ?? 0) + qty;
      bag[sku] = Math.min(30, combined);
      if (combined > 30) remaining[sku] = combined - 30;
    }
    if (Object.keys(guest.cart).length) {
      await db.query(
        "UPDATE guests SET cart=$2,version=version+1 WHERE id=$1",
        [id, bag],
      );
      await db.query(
        "UPDATE guests SET cart=$2,version=version+1 WHERE id=$1",
        [anonymous, remaining],
      );
    }
    await db.query(
      "INSERT INTO customer_sessions(digest,shopper,expires,browser) VALUES($1,$2,now()+interval '30 days',$3)",
      [digest(session), id, browser.slice(0, 180)],
    );
  });
  return session;
}
export async function signOut(header: string | undefined) {
  await pool.query("DELETE FROM customer_sessions WHERE digest=$1", [
    digest(cookie(header, "fw_account") ?? ""),
  ]);
}
