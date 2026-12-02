import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { pool, transaction } from "../../db/index.ts";
import { ShopError } from "./catalog.ts";
import { verify } from "./local.ts";
const derive = promisify(scrypt);
const password = z.string().min(10).max(128);
export async function hashPassword(value: string) {
  const salt = randomBytes(16).toString("hex");
  return (
    salt + "." + ((await derive(value, salt, 64)) as Buffer).toString("hex")
  );
}
export async function requestLink(purpose: "reset" | "verify", email: string) {
  await pool.query(
    `INSERT INTO account_links(shopper,purpose,expires)
    SELECT shopper,$2,now()+CASE WHEN $2='reset' THEN interval '20 minutes' ELSE interval '24 hours' END FROM customers
    WHERE email=$1 AND ($2='reset' OR NOT verified)
    ON CONFLICT(shopper,purpose) DO UPDATE SET id=excluded.id,expires=excluded.expires,created=now(),sent=NULL,retry_at=now()
    WHERE account_links.created<now()-interval '30 seconds'`,
    [email.toLowerCase(), purpose],
  );
}
export async function consumeLink(input: unknown) {
  const data = z
    .object({
      purpose: z.enum(["reset", "verify"]),
      token: z.string().max(1500),
      password: password.optional(),
    })
    .parse(input);
  const id = verify(data.token, "account-" + data.purpose);
  const encoded =
    data.purpose === "reset" ? await hashPassword(password.parse(data.password)) : null;
  await transaction(async (db) => {
    const user = (
      await db.query(
        "SELECT c.shopper FROM customers c JOIN account_links l USING(shopper) WHERE l.id=$1 FOR UPDATE OF c",
        [id],
      )
    ).rows[0];
    const link = (
      await db.query(
        "DELETE FROM account_links WHERE id=$1 AND purpose=$2 AND expires>now() RETURNING shopper",
        [id, data.purpose],
      )
    ).rows[0];
    if (!user || !link)
      throw new ShopError(400, "This link has expired or was already used.");
    if (encoded) {
      await db.query("UPDATE customers SET password_hash=$2 WHERE shopper=$1", [
        link.shopper,
        encoded,
      ]);
      await db.query("DELETE FROM customer_sessions WHERE shopper=$1", [
        link.shopper,
      ]);
    } else
      await db.query("UPDATE customers SET verified=true WHERE shopper=$1", [
        link.shopper,
      ]);
  });
}
export async function changePassword(
  shopper: string,
  currentSession: string,
  input: unknown,
) {
  const data = z
    .object({ current: password, password, revoke: z.boolean() })
    .parse(input);
  const old = (
    await pool.query("SELECT password_hash FROM customers WHERE shopper=$1", [
      shopper,
    ])
  ).rows[0].password_hash;
  const [salt, expected] = old.split(".");
  if (
    !timingSafeEqual(
      (await derive(data.current, salt, 64)) as Buffer,
      Buffer.from(expected, "hex"),
    )
  )
    throw new ShopError(403, "Current password is incorrect.");
  const encoded = await hashPassword(data.password);
  await transaction(async (db) => {
    if (
      !(
        await db.query(
          "UPDATE customers SET password_hash=$3 WHERE shopper=$1 AND password_hash=$2",
          [shopper, old, encoded],
        )
      ).rowCount
    )
      throw new ShopError(409, "Password changed. Sign in again.");
    await db.query(
      "DELETE FROM account_links WHERE shopper=$1 AND purpose='reset'",
      [shopper],
    );
    if (data.revoke)
      await db.query(
        "DELETE FROM customer_sessions WHERE shopper=$1 AND digest<>$2",
        [shopper, currentSession],
      );
  });
}
export async function editAddress(shopper: string, input: unknown) {
  const data = z
    .discriminatedUnion("action", [
      z.object({ action: z.literal("remove"), id: z.string().uuid() }),
      z.object({
        action: z.literal("save"),
        id: z.string().uuid(),
        label: z.string().trim().max(60),
        address: z.string().trim().min(5).max(400),
        isDefault: z.boolean(),
      }),
    ])
    .parse(input);
  await transaction(async (db) => {
    await db.query("SELECT id FROM guests WHERE id=$1 FOR UPDATE", [shopper]);
    await db.query(
      "SELECT shopper FROM customers WHERE shopper=$1 FOR UPDATE",
      [shopper],
    );
    const original = (
      await db.query(
        "SELECT address FROM customer_addresses WHERE id=$1 AND shopper=$2",
        [data.id, shopper],
      )
    ).rows[0];
    if (!original) throw new ShopError(404, "Address unavailable.");
    if (data.action === "save" && data.isDefault)
      await db.query(
        "UPDATE customer_addresses SET is_default=false WHERE shopper=$1 AND is_default",
        [shopper],
      );
    const changed =
      data.action === "remove"
        ? await db.query(
            "DELETE FROM customer_addresses WHERE id=$1 AND shopper=$2",
            [data.id, shopper],
          )
        : await db.query(
            "UPDATE customer_addresses SET label=$3,address=$4,is_default=$5 WHERE id=$1 AND shopper=$2",
            [data.id, shopper, data.label, data.address, data.isDefault],
          );
    if (!changed.rowCount) throw new ShopError(404, "Address unavailable.");
    if (data.action === "remove") {
      await db.query(
        "UPDATE guests SET delivery=NULL,version=version+1 WHERE id=$1 AND delivery->>'address'=$2",
        [shopper, original.address],
      );
    } else if (data.isDefault) {
      await db.query(
        "UPDATE guests SET delivery=NULL,version=version+1 WHERE id=$1",
        [shopper],
      );
    } else {
      await db.query(
        "UPDATE guests SET delivery=jsonb_set(delivery,'{address}',to_jsonb($3::text)),version=version+1 WHERE id=$1 AND delivery->>'address'=$2",
        [shopper, original.address, data.address],
      );
    }
  }).catch((e) => {
    if (e.code === "23505")
      throw new ShopError(409, "This address is already saved.");
    throw e;
  });
}
