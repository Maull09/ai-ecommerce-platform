import type { Transporter } from "nodemailer";
import { transaction } from "../../../packages/db/index.ts";
import { origin } from "../../../packages/commerce/src/local.ts";
export async function sendRestock(mail: Pick<Transporter, "sendMail">) {
  return transaction(async (db) => {
    const job = (
      await db.query(`SELECT m.id,m.sku,m.shopper,c.email,v.name,v.product_code FROM restock_mail m
      JOIN wishes w USING(shopper,sku) JOIN variants v USING(sku) JOIN customers c USING(shopper)
      WHERE m.retry_at<=now() AND w.alert AND v.available>0 AND v.published
      ORDER BY m.id LIMIT 1 FOR UPDATE OF w,m SKIP LOCKED`)
    ).rows[0];
    if (!job) return false;
    try {
      await mail.sendMail({
        from: "Fieldwork <shop@fieldwork.local>",
        to: job.email,
        subject: job.name + " is back in stock",
        messageId: "<restock-" + job.id + "@fieldwork.local>",
        text:
          job.name +
          " · " +
          job.sku +
          "\n" +
          origin() +
          "/?product=" +
          encodeURIComponent(job.product_code) +
          "&variant=" +
          encodeURIComponent(job.sku),
      });
    } catch {
      await db.query(
        "UPDATE restock_mail SET retry_at=now()+interval '30 seconds' WHERE id=$1",
        [job.id],
      );
      return false;
    }
    await db.query(
      "UPDATE wishes SET alert=false WHERE shopper=$1 AND sku=$2",
      [job.shopper, job.sku],
    );
    await db.query("DELETE FROM restock_mail WHERE id=$1", [job.id]);
    return true;
  });
}
