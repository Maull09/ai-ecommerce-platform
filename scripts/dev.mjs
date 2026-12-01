import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
process.loadEnvFile(".env");
const processes = [];
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) child.kill();
  process.exitCode = code;
}
for (const entry of [
  "apps/api/src/index.ts",
  "apps/chat/src/index.ts",
  "apps/worker/src/index.ts",
  "dev/payment-simulator/index.ts",
]) {
  const child = spawn(process.execPath, ["--import", "tsx", "--watch", entry], {
    stdio: "inherit",
  });
  processes.push(child);
  child.once("exit", (code) => stop(code ?? 1));
}
const web = spawn(
  process.execPath,
  [
    require.resolve("next/dist/bin/next"),
    "dev",
    "apps/web",
    "-H",
    "127.0.0.1",
    "-p",
    "3100",
    "--webpack",
  ],
  { stdio: "inherit" },
);
processes.push(web);
web.once("exit", (code) => stop(code ?? 1));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
