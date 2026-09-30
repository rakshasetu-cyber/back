import { defineConfig } from "@playwright/test";
import path from "node:path";

const localChrome = process.platform === "win32"
  ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
  : undefined;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3200",
    browserName: "chromium",
    headless: true,
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || localChrome
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || localChrome }
      : undefined,
  },
  webServer: {
    command: "npm start -- --port 3200",
    url: "http://127.0.0.1:3200/captures",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      RAKSHASETU_DATA_DIR: path.resolve("test-output/e2e-runtime"),
    },
  },
});
