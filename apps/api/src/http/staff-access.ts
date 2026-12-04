import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { pool, transaction } from "../../../../packages/db/index.ts";
import { ShopError } from "../../../../packages/commerce/src/catalog.ts";
import { cookie, key, same } from "../../../../packages/commerce/src/local.ts";
import { digest } from "../../../../packages/commerce/src/customers.ts";
import { hashPassword } from "../../../../packages/commerce/src/account-settings.ts";

const role = z.enum(["manager", "catalog", "fulfillment"]);
const login = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{1,59}$/);
const derive = promisify(scrypt);
const options = "; HttpOnly; SameSite=Strict; Path=/shop/staff; Max-Age=";
export async function staff(
  req: FastifyRequest,
  required?: z.infer<typeof role>,
) {
  const result = await pool.query<{
    login: string;
    role: z.infer<typeof role>;
  }>(
    "SELECT login,role FROM staff_sessions JOIN staff_accounts USING(login) WHERE digest=$1 AND expires>now()",
    [digest(cookie(req.headers.cookie, "fw_staff") ?? "")],
  );
  const member = result.rows[0];
  if (!member) throw new ShopError(401, "Sign in to the staff workspace.");
  if (required && member.role !== "manager" && member.role !== required)
    throw new ShopError(403, "Your staff role cannot perform this action.");
  return member;
}
export function staffAccess(app: FastifyInstance) {
  let attempts = 0,
    reset = 0;
  app.post("/shop/staff/login", async (req, reply) => {
    if (Date.now() >= reset) {
      attempts = 0;
      reset = Date.now() + 60_000;
    }
    if (++attempts > 40) throw new ShopError(429, "Try again in a minute.");
    const input = z
      .object({ login: login.optional(), password: z.string().min(1).max(256) })
      .parse(req.body);
    const name = input.login ?? "local-staff";
    let valid: boolean;
    if (name === "local-staff") valid = same(input.password, key("STAFF_KEY"));
    else {
      const row = (
        await pool.query(
          "SELECT password_hash FROM staff_accounts WHERE login=$1",
          [name],
        )
      ).rows[0];
      const [salt, expected] = row?.password_hash?.split(".") ?? [
        "fieldwork-staff-login",
        "",
      ];
      valid = same(
        ((await derive(input.password, salt, 64)) as Buffer).toString("hex"),
        expected,
      );
    }
    if (!valid) throw new ShopError(403, "Invalid staff credentials.");
    const session = randomBytes(32).toString("base64url");
    await pool.query(
      "INSERT INTO staff_sessions VALUES($1,$2,now()+interval '1 hour')",
      [digest(session), name],
    );
    reply.header("Set-Cookie", "fw_staff=" + session + options + "3600");
    return { ok: true };
  });
  app.post("/shop/staff/logout", async (req, reply) => {
    await pool.query("DELETE FROM staff_sessions WHERE digest=$1", [
      digest(cookie(req.headers.cookie, "fw_staff") ?? ""),
    ]);
    reply.header("Set-Cookie", "fw_staff=" + options + "0");
    return { ok: true };
  });
  app.get("/shop/staff/accounts", async (req) => {
    await staff(req, "manager");
    return (
      await pool.query("SELECT login,role FROM staff_accounts ORDER BY login")
    ).rows;
  });
  app.post("/shop/staff/accounts/role", async (req) => {
    const manager = await staff(req, "manager");
    const input = z.object({ login, role }).parse(req.body);
    if (input.login === manager.login || input.login === "local-staff")
      throw new ShopError(409, "Choose another individual account.");
    await transaction(async (db) => {
      const previous = (
        await db.query(
          "SELECT role FROM staff_accounts WHERE login=$1 FOR UPDATE",
          [input.login],
        )
      ).rows[0];
      if (!previous) throw new ShopError(404, "Staff member unavailable.");
      if (previous.role === input.role) return;
      await db.query("UPDATE staff_accounts SET role=$2 WHERE login=$1", [
        input.login,
        input.role,
      ]);
      await db.query("DELETE FROM staff_sessions WHERE login=$1", [
        input.login,
      ]);
      await db.query(
        "INSERT INTO staff_audit(actor,subject,action,previous,current_value) VALUES($1,$2,'change role',$3,$4)",
        [manager.login, input.login, previous, { role: input.role }],
      );
      if (input.role === "catalog") {
        await db.query("SELECT set_config('fieldwork.actor',$1,true)", [
          manager.login,
        ]);
        await db.query(
          "UPDATE orders SET assignee=NULL WHERE assignee=$1 AND status IN ('paid','ready','shipped','exception')",
          [input.login],
        );
        await db.query(
          "UPDATE support_tickets SET assignee=NULL WHERE assignee=$1 AND NOT closed",
          [input.login],
        );
      }
    });
    return { ok: true };
  });
  app.post("/shop/staff/accounts", async (req) => {
    const manager = await staff(req, "manager");
    const input = z
      .object({ login, role, password: z.string().min(12).max(128) })
      .parse(req.body);
    if (input.login === "local-staff")
      throw new ShopError(409, "Choose an individual login.");
    const hash = await hashPassword(input.password);
    await transaction(async (db) => {
      const added = await db.query(
        "INSERT INTO staff_accounts VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
        [input.login, input.role, hash],
      );
      if (!added.rowCount)
        throw new ShopError(409, "That login already exists.");
      await db.query(
        "INSERT INTO staff_audit(actor,subject,action,current_value) VALUES($1,$2,'create account',$3)",
        [manager.login, input.login, { role: input.role }],
      );
    });
    return { ok: true };
  });
}
