import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  account,
  displayNameInput,
  digest,
  authenticate,
  shopper,
  signOut,
} from "../../../../packages/commerce/src/customers.ts";
import {
  addresses,
  saveAddress,
  reviews,
  rateProduct,
  buyAgain,
} from "../../../../packages/commerce/src/shopping.ts";
import { cookie, verify } from "../../../../packages/commerce/src/local.ts";
import { ShopError } from "../../../../packages/commerce/src/catalog.ts";
import { pool } from "../../../../packages/db/index.ts";

import {
  requestLink,
  consumeLink,
  changePassword,
  editAddress,
} from "../../../../packages/commerce/src/account-settings.ts";
const currentSession = (r: FastifyRequest) =>
  digest(cookie(r.headers.cookie, "fw_account") ?? "");
const codeOf = (r: FastifyRequest) =>
  z.object({ code: z.string().min(1).max(80) }).parse(r.params).code;
async function signedIn(r: FastifyRequest) {
  const user = await account(r.headers.cookie);
  if (!user) throw new ShopError(401, "Sign in to continue.");
  return user;
}
export function shopperRoutes(app: FastifyInstance) {
  const cookieOptions = "; HttpOnly; SameSite=Strict; Path=/; Max-Age=";
  let attempts = 0,
    reset = 0;
  for (const mode of ["register", "login"] as const) {
    app.post("/shop/account/" + mode, async (r, reply) => {
      if (Date.now() >= reset) {
        attempts = 0;
        reset = Date.now() + 60000;
      }
      if (++attempts > 40)
        throw new ShopError(
          429,
          "Too many sign-in attempts. Try again in a minute.",
        );
      if (await account(r.headers.cookie))
        throw new ShopError(409, "Sign out before switching accounts.");
      const session = await authenticate(
        mode,
        r.body,
        verify(cookie(r.headers.cookie), "guest"),
        r.headers["user-agent"],
      );
      reply.header(
        "Set-Cookie",
        "fw_account=" + session + cookieOptions + "2592000",
      );
      return { ok: true };
    });
  }
  app.post("/shop/account/reset-request", async (r) => {
    await requestLink(
      "reset",
      z.object({ email: z.string().trim().email().max(250) }).parse(r.body)
        .email,
    );
    return { ok: true };
  });
  app.post("/shop/account/verify-request", async (r) => {
    await requestLink("verify", (await signedIn(r)).email);
    return { ok: true };
  });
  app.post("/shop/account/confirm", async (r) => {
    await consumeLink(r.body);
    return { ok: true };
  });
  app.post("/shop/account/password", async (r) => {
    await changePassword(
      (await signedIn(r)).shopper,
      currentSession(r),
      r.body,
    );
    return { ok: true };
  });
  app.post("/shop/account/address/edit", async (r) => {
    await editAddress((await signedIn(r)).shopper, r.body);
    return { ok: true };
  });
  app.post("/shop/account/session/revoke", async (r) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(r.body);
    await pool.query(
      "DELETE FROM customer_sessions WHERE id=$1 AND shopper=$2",
      [id, (await signedIn(r)).shopper],
    );
    return { ok: true };
  });
  app.post("/shop/account/logout", async (r, reply) => {
    await signOut(r.headers.cookie);
    reply.header("Set-Cookie", "fw_account=" + cookieOptions + "0");
    return { ok: true };
  });
  app.get("/shop/account", async (r) => {
    const user = await account(r.headers.cookie);
    return user
      ? {
          email: user.email,
          displayName: user.display_name ?? user.email.split("@")[0],
          verified: user.verified,
          points: user.points,
          sessions: (
            await pool.query(
              "SELECT id,browser,created,expires,digest=$2 AS current FROM customer_sessions WHERE shopper=$1 AND expires>now() ORDER BY created DESC",
              [user.shopper, currentSession(r)],
            )
          ).rows,
          addresses: await addresses(user.shopper),
        }
      : { email: null, addresses: [] };
  });
  app.post("/shop/account/profile", async (r) => {
    const { shopper } = await signedIn(r);
    const { displayName } = z
      .object({ displayName: displayNameInput })
      .parse(r.body);
    await pool.query("UPDATE customers SET display_name=$2 WHERE shopper=$1", [
      shopper,
      displayName,
    ]);
    return { ok: true };
  });
  app.post("/shop/account/address", async (r) => {
    await saveAddress((await signedIn(r)).shopper, r.body);
    return { ok: true };
  });
  app.get("/shop/product/:code/reviews", async (r) =>
    reviews(codeOf(r), (await account(r.headers.cookie))?.shopper, r.query),
  );
  app.post("/shop/product/:code/reviews", async (r) => {
    await rateProduct((await signedIn(r)).shopper, codeOf(r), r.body);
    return { ok: true };
  });
  app.post("/shop/orders/:id/buy-again", async (r) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(r.params);
    const { version } = z
      .object({ version: z.number().int().nonnegative() })
      .parse(r.body);
    return buyAgain(await shopper(r.headers.cookie), id, version);
  });
  app.get("/shop/variant/:sku/questions", async (r) => {
    const { sku } = z.object({ sku: z.string().max(80) }).parse(r.params);
    return (
      await pool.query(
        "SELECT id,question,answer FROM product_questions JOIN variants USING(sku) WHERE published AND sku=$1 ORDER BY created DESC LIMIT 50",
        [sku],
      )
    ).rows;
  });
  app.post("/shop/variant/:sku/questions", async (r) => {
    await shopper(r.headers.cookie);
    const { sku } = z.object({ sku: z.string().max(80) }).parse(r.params);
    const { question } = z
      .object({ question: z.string().trim().min(3).max(600) })
      .parse(r.body);
    const wrote = await pool.query(
      "INSERT INTO product_questions(sku,question) SELECT sku,$2 FROM variants WHERE sku=$1 AND published",
      [sku, question],
    );
    if (!wrote.rowCount) throw new ShopError(404, "Variant unavailable.");
    return { ok: true };
  });
  app.get(
    "/shop/handoffs",
    async (r) =>
      (
        await pool.query(
          "SELECT id,excerpt,reply FROM handoffs WHERE guest=$1 ORDER BY created DESC LIMIT 20",
          [await shopper(r.headers.cookie)],
        )
      ).rows,
  );
  app.post("/shop/handoffs", async (r) => {
    const { excerpt } = z
      .object({ excerpt: z.string().trim().min(3).max(3000) })
      .parse(r.body);
    await pool.query("INSERT INTO handoffs(guest,excerpt) VALUES($1,$2)", [
      await shopper(r.headers.cookie),
      excerpt,
    ]);
    return { ok: true };
  });
  app.get("/shop/suggestions", async (r) => {
    const { q } = z
      .object({ q: z.string().trim().min(1).max(160) })
      .parse(r.query);
    const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    if (!words.length) return [];
    const prefixQuery = words.map((word) => word + ":*").join(" & ");
    return (
      await pool.query(
        `
      SELECT * FROM (
        (SELECT DISTINCT ON (product_code) 'product' AS kind,name AS label,product_code AS value
         FROM variants WHERE published AND to_tsvector('simple',name) @@ to_tsquery('simple',$1) ORDER BY product_code,cents,sku)
        UNION ALL
        SELECT DISTINCT 'category',category,category FROM variants WHERE published AND to_tsvector('simple',category) @@ to_tsquery('simple',$1)
      ) matches ORDER BY kind,label,value LIMIT 8`,
        [prefixQuery],
      )
    ).rows;
  });
}
