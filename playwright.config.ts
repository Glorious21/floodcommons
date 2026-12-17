import { defineConfig } from "@playwright/test";

// Set LIVE_URL to test the published site instead of a local build.
const live = process.env.LIVE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: live ?? "http://localhost:4173/", channel: process.env.BROWSER_CHANNEL ?? "msedge" },
  webServer: live ? undefined : { command: "npm run build && npm run preview", port: 4173, reuseExistingServer: false },
});
