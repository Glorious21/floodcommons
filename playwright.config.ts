import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: "http://localhost:4173", channel: process.env.BROWSER_CHANNEL ?? "msedge" },
  webServer: { command: "npm run build && npm run preview", port: 4173, reuseExistingServer: false },
});
