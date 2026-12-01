import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as pause } from "node:timers/promises";
import { mkdir, writeFile } from "node:fs/promises";
import { cpus, totalmem } from "node:os";
import pg from "pg";
process.loadEnvFile(".env");
const schema = "bench_" + randomUUID().replaceAll("-", "");
const admin = new pg.Client({ connectionString: process.env.DATABASE_URL });
const target = new URL(process.env.DATABASE_URL);
target.searchParams.set("options", "-c search_path=" + schema);
const env = { ...process.env, DATABASE_URL: target.href, API_PORT: "3111" };
const rows = Number(process.env.BENCH_VARIANTS || 100000);
const hold = process.env.BENCH_HOLD || "30m";
let api;
function run(program, args, capture = false) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      env,
      stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
      windowsHide: true,
    });
    let log = "";
    if (capture) {
      child.stdout.on("data", (c) => (log += c));
      child.stderr.on("data", (c) => (log += c));
    }
    child.on("error", reject);
    child.on("exit", (code) => resolve({ code, log }));
  });
}
async function measure(rate, duration) {
  console.log("Testing", rate, "requests/s for", duration);
  const result = await run(
    "docker",
    [
      "compose",
      "--profile",
      "load",
      "run",
      "--rm",
      "k6",
      "run",
      "--quiet",
      "-e",
      "BASE_URL=http://host.docker.internal:3111",
      "-e",
      "RATE=" + rate,
      "-e",
      "DURATION=" + duration,
      "/suite/mixed-catalog.js",
    ],
    true,
  );
  console.log(result.log);
  return { rate, duration, ...result };
}
await admin.connect();
const report = {
  timestamp: new Date().toISOString(),
  cpu: cpus()[0]?.model,
  logicalCpus: cpus().length,
  memoryBytes: totalmem(),
  syntheticVariants: rows,
  measurements: [],
};
try {
  await admin.query("CREATE SCHEMA " + schema);
  for (const args of [
    ["packages/db/migrate.ts"],
    ["tests/load/seed.ts", String(rows)],
  ]) {
    if ((await run(process.execPath, ["--import", "tsx", ...args])).code !== 0)
      throw new Error("Benchmark database setup failed.");
  }
  api = spawn(process.execPath, ["--import", "tsx", "apps/api/src/index.ts"], {
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  for (let i = 0; i < 60; i++) {
    if (api.exitCode !== null)
      throw new Error("Benchmark API failed to start.");
    if (
      await fetch("http://127.0.0.1:3111/shop/products?category=Packs")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await pause(500);
  }
  let best = 0;
  for (const rate of [10, 50, 125, 250, 463]) {
    const result = await measure(rate, "20s");
    report.measurements.push(result);
    if (result.code !== 0) break;
    best = rate;
  }
  if (!best) throw new Error("The initial load stage failed.");
  const final = await measure(best, hold);
  report.measurements.push(final);
  if (final.code !== 0) process.exitCode = 1;
} finally {
  if (api && api.exitCode === null) {
    const stopped = once(api, "exit");
    api.kill();
    await stopped;
  }
  await mkdir(".local", { recursive: true });
  const filename =
    ".local/benchmark-" + report.timestamp.replaceAll(":", "-") + ".json";
  await writeFile(filename, JSON.stringify(report, null, 2));
  console.log("Saved benchmark report to", filename);
  if (/^bench_[a-f0-9]{32}$/.test(schema))
    await admin.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
  await admin.end();
}
