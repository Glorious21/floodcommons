import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./", // works from any folder, including GitHub Pages
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: { globPatterns: ["**/*.{js,css,html,svg,png,woff2}"] },
      manifest: {
        name: "FloodCommons (early prototype)",
        short_name: "FloodCommons",
        description: "Compare flood-adaptation options for a house. Synthetic data only.",
        theme_color: "#0d4a57",
        background_color: "#eef4f4",
        display: "standalone",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    }),
  ],
  test: { include: ["tests/**/*.test.ts"] },
});
