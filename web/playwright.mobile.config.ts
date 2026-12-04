import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/mobile-demo",
  timeout: 90_000,
  use: { baseURL: "http://localhost:8088", viewport: { width: 430, height: 900 }, actionTimeout: 10_000 },
  webServer: {
    command: "npm run web -- --offline --port 8088",
    cwd: "../mobile",
    url: "http://localhost:8088",
    timeout: 90_000,
  },
});
