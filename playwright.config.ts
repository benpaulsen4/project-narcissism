import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["html", { open: "never" }], ["list"]] : "list",
  use: { baseURL: "http://localhost:4399", trace: "on-first-retry" },
  projects: [
    {
      name: "desktop",
      testMatch: [
        "map.spec.ts",
        "layout.spec.ts",
        "sheet.spec.ts",
        "no-js.spec.ts",
      ],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile",
      testMatch: ["mobile.spec.ts", "sheet.spec.ts", "no-js.spec.ts"],
      use: { ...devices["iPhone 14 Pro"] },
    },
  ],
  webServer: {
    command: "pnpm build && pnpm exec astro preview --port 4399",
    url: "http://localhost:4399",
    // Always test the real build, never a running dev server.
    reuseExistingServer: false,
    timeout: 120_000,
    // Stops Astro backgrounding the preview server when an agent runs it.
    env: { ASTRO_PREVIEW_BACKGROUND: "1" },
  },
});
