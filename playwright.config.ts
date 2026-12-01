import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  timeout: 60000,
  webServer: {
    command: "node scripts/dev.mjs",
    url: "http://127.0.0.1:3100/shop/products",
    reuseExistingServer: true,
    timeout: 60000,
  },
  use: {
    baseURL: "http://127.0.0.1:3100",
    channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
    viewport: { width: 1280, height: 900 },
  },
});
