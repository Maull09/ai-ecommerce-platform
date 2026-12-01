import nodemailer from "nodemailer";
import { setTimeout as wait } from "node:timers/promises";
import { pool, transaction } from "../../../packages/db/index.ts";
import {
  paymentSession,
  origin,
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
          : "Your gear has shipped";
      const message =
        job.kind === "receipt"
          ? "Paid USD " + (job.summary.total / 100).toFixed(2)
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
console.log("Fulfillment worker started.");
while (true) {
  try {
    const { rows } =
      await pool.query(`SELECT o.id,o.expires,o.summary FROM orders o LEFT JOIN simulated_sessions s ON s.id=o.id
      WHERE o.status='pending' AND (o.expires<=now() OR s.due<=now() OR s.status<>'pending') ORDER BY o.expires LIMIT 30`);
    for (const order of rows) await paymentSession(order as any);
    if (await sendNext()) continue;
  } catch (error) {
    console.error(
      "Worker retry:",
      error instanceof Error ? error.message : "unknown",
    );
  }
  await wait(1500);
}
