import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/demo",
  timeout: 90_000,
  use: { baseURL: "http://127.0.0.1:3011" },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3011",
    url: "http://127.0.0.1:3011/auth/signin",
    timeout: 60_000,
  },
});
