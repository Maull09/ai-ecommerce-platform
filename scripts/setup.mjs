import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
const template = await readFile(".env.example", "utf8");
try {
  const keys = ["SESSION_SECRET", "PAYMENT_SECRET", "STAFF_KEY"].map(
    (name) => name + "=" + randomBytes(32).toString("hex"),
  );
  await writeFile(".env", [template, ...keys, ""].join("\n"), {
    flag: "wx",
    mode: 0o600,
  });
  console.log("Created .env with local development keys.");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log("Using existing .env.");
}
