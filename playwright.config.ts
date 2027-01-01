import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  // Avoid DB race conditions across tests
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:8088",
    trace: "on-first-retry",
    // A production build has the real Google Analytics ID, and the tests are not visits.
    launchOptions: { args: ["--host-resolver-rules=MAP *.googletagmanager.com 127.0.0.1, MAP *.google-analytics.com 127.0.0.1"] },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
