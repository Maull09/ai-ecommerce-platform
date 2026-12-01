import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  account,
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
      );
      reply.header(
        "Set-Cookie",
        "fw_account=" + session + cookieOptions + "2592000",
      );
      return { ok: true };
    });
  }
  app.post("/shop/account/logout", async (r, reply) => {
    await signOut(r.headers.cookie);
    reply.header("Set-Cookie", "fw_account=" + cookieOptions + "0");
    return { ok: true };
  });
  app.get("/shop/account", async (r) => {
    const user = await account(r.headers.cookie);
    return user
      ? { email: user.email, addresses: await addresses(user.shopper) }
      : { email: null, addresses: [] };
  });
  app.post("/shop/account/address", async (r) => {
    await saveAddress((await signedIn(r)).shopper, r.body);
    return { ok: true };
  });
  app.get("/shop/product/:code/reviews", async (r) =>
    reviews(codeOf(r), (await account(r.headers.cookie))?.shopper),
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
