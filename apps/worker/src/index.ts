import { sendRestock } from "./restock.ts";
import nodemailer from "nodemailer";
import { setTimeout as wait } from "node:timers/promises";
import { pool, transaction } from "../../../packages/db/index.ts";
import {
  paymentSession,
  origin,
  token,
} from "../../../packages/commerce/src/local.ts";
const mail = nodemailer.createTransport({
  host: "127.0.0.1",
  port: Number(process.env.SMTP_PORT ?? 51025),
  secure: false,
  ignoreTLS: true,
  connectionTimeout: 3000,
  socketTimeout: 5000,
});
async function sendNext() {
  return transaction(async (db) => {
    const job = (
      await db.query(`SELECT o.id,o.kind,r.id AS order_id,r.delivery,r.track_key,r.summary,r.tracking,r.carrier
      FROM outbox o JOIN orders r ON r.id=o.order_id WHERE o.sent IS NULL AND o.retry_at<=now()
      ORDER BY o.id LIMIT 1 FOR UPDATE OF o SKIP LOCKED`)
    ).rows[0];
    if (!job) return false;
    try {
      const title =
        job.kind === "receipt"
          ? "Your Fieldwork receipt"
          : job.kind === "pickup"
            ? "Your order is ready for pickup"
            : "Your gear has shipped";
      const message =
        job.kind === "receipt"
          ? "Paid USD " + (job.summary.total / 100).toFixed(2)
          : job.kind === "pickup"
            ? "Collect at " + job.delivery.pickup
            : job.carrier + " · " + job.tracking;
      await mail.sendMail({
        from: "Fieldwork <shop@fieldwork.local>",
        to: job.delivery.email,
        subject: title,
        messageId: "<" + job.id + "@fieldwork.local>",
        text:
          message +
          "\nTrack your order: " +
          origin() +
          "/track/" +
          job.track_key,
      });
      await db.query("UPDATE outbox SET sent=now() WHERE id=$1", [job.id]);
    } catch {
      await db.query(
        "UPDATE outbox SET attempts=attempts+1,retry_at=now()+interval '30 seconds' WHERE id=$1",
        [job.id],
      );
      console.error("Receipt delivery will retry", job.id);
    }
    return true;
  });
}
async function sendAccountLink() {
  return transaction(async (db) => {
    const job = (
      await db.query(`SELECT l.*,c.email FROM account_links l JOIN customers c USING(shopper)
 WHERE sent IS NULL AND retry_at<=now() AND expires>now() ORDER BY created LIMIT 1 FOR UPDATE OF l SKIP LOCKED`)
    ).rows[0];
    if (!job) return false;
    try {
      const signed = token(
        job.id,
        "account-" + job.purpose,
        new Date(job.expires).getTime() - Date.now(),
      );
      const subject =
        job.purpose === "reset"
          ? "Reset your Fieldwork password"
          : "Verify your Fieldwork email";
      await mail.sendMail({
        from: "Fieldwork <shop@fieldwork.local>",
        to: job.email,
        messageId: "<account-" + job.id + "@fieldwork.local>",
        subject,
        text:
          subject +
          "\n" +
          origin() +
          "/account-link#" +
          job.purpose +
          "/" +
          signed,
      });
      await db.query("UPDATE account_links SET sent=now() WHERE id=$1", [
        job.id,
      ]);
    } catch (error) {
      console.error(
        "Account email will retry",
        job.purpose,
        error && typeof error === "object" && "code" in error
          ? error.code
          : "SMTP error",
      );
      await db.query(
        "UPDATE account_links SET retry_at=now()+interval '5 seconds' WHERE id=$1",
        [job.id],
      );
    }
    return true;
  });
}
async function reconcilePayments() {
  const { rows } =
    await pool.query(`SELECT o.id,o.expires,o.summary FROM orders o LEFT JOIN simulated_sessions s ON s.id=o.id
 WHERE o.status='pending' AND (o.expires<=now() OR s.due<=now() OR s.status<>'pending') ORDER BY o.expires LIMIT 30`);
  for (const order of rows)
    await paymentSession(order as Parameters<typeof paymentSession>[0]);
}
console.log("Fulfillment worker started.");
while (true) {
  const [payments, notifications, links, restocks] = await Promise.allSettled([
    reconcilePayments(),
    sendNext(),
    sendAccountLink(),
    sendRestock(mail),
  ]);
  for (const result of [payments, notifications, links, restocks])
    if (result.status === "rejected")
      console.error(
        "Worker retry:",
        result.reason instanceof Error
          ? result.reason.message
          : "Local service unavailable",
      );
  if (
    !(notifications.status === "fulfilled" && notifications.value) &&
    !(links.status === "fulfilled" && links.value) &&
    !(restocks.status === "fulfilled" && restocks.value)
  )
    await wait(1500);
}
