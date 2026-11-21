import { defineConfig } from "@playwright/test";

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    browserName: "chromium",
    viewport: { width: 1440, height: 1080 },
    trace: "retain-on-failure",
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: [
    {
      command: "npm run editor",
      url: "http://127.0.0.1:4175",
      env: { CHRONOMAP_EDITOR_DB: ":memory:" },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 4174 --strictPort",
      url: "http://127.0.0.1:4174",
      env: {
        VITE_AMAP_WEB_KEY: "chronomap-e2e",
        VITE_AMAP_SERVICE_HOST: "/_AMapService",
        AMAP_JS_SECURITY_CODE: "",
      },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
