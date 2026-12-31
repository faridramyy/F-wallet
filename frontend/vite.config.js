import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The API only accepts requests from this address (CORS_ORIGIN).
  server: { port: 5174, strictPort: true },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{js,jsx}"],
    setupFiles: "tests/setup.js",
    // Never the real API: tests answer every request themselves.
    env: { VITE_API_BASE_URL: "http://api.test/api/v1" },
  },
});
