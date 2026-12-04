// E2E-Tests im Browser. Der Dev-Server lädt die Testinhalte aus e2e/fixtures/content, nicht aus content/.
import { defineConfig, devices } from "@playwright/test";
import { e2ePort } from "./tools/e2e/port.mjs";

// Eigener Port je Worktree, damit parallele Läufe sich nicht stören (EP-14, tools/e2e/port.mjs). CI: 5180.
const PORT = e2ePort();

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? "list" : [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure" },
  // Specs, die Dateien im Inhaltsordner ändern (*.aendert-inhalt.spec.ts, z. B. FA-DEV-07), laufen nach allen
  // anderen und nacheinander, damit keine andere Spec ihre fehlerhaften Zwischenstände sieht.
  projects: [
    { name: "chromium", testIgnore: /\.aendert-inhalt\.spec\.ts$/, use: { ...devices["Desktop Chrome"] } },
    {
      name: "aendert-inhalt", testMatch: /\.aendert-inhalt\.spec\.ts$/, dependencies: ["chromium"], workers: 1,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    env: { CONTENT_DIR: "e2e/fixtures/content" },
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
