import { defineConfig, devices } from "@playwright/test";

/**
 * Online layer e2e (B2): the dev server is started on a SEPARATE port with `VITE_ONLINE=1` + emulator config;
 * `flags.json` flags are enabled only on this server via `MINIK_FLAGS_OVERRIDE` (vite.config.ts). The default `playwright.config.ts`
 * (yakinda/network/textless...) runs without the online layer and is not affected by this file. Never connects to REAL Firebase:
 * project `demo-minik`, emulator flag on, fake key; these specs make no server calls at all (the age screen is local).
 * Audience mode: `MINIK_E2E_AUDIENCE=kids` uses a `VITE_AUDIENCE_MODE=kids` server (the same spec tests both modes).
 */
const PORT = Number(process.env["MINIK_E2E_ONLINE_PORT"] ?? 5198);
const AUDIENCE = process.env["MINIK_E2E_AUDIENCE"] ?? "mixed";
/** If the emulator is running (`pnpm --filter @minik/server test:e2e-online`), the server-side scenarios run too. */
const EMULATOR = process.env["MINIK_FIREBASE_EMULATOR"] === "1";
const ACTOR_PORT = Number(process.env["MINIK_E2E_ACTOR_PORT"] ?? 5297);

export default defineConfig({
  testDir: "./e2e",
  testMatch: /online-.*\.spec\.ts$/,
  ...(process.env["MINIK_E2E_GREP"] ? { grep: new RegExp(process.env["MINIK_E2E_GREP"]) } : {}),
  outputDir: "./e2e-results/artifacts-online",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 420_000,
  expect: { timeout: 30_000 },
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure", serviceWorkers: "block" },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } },
    },
  ],
  webServer: [
    {
      command: `pnpm run content && pnpm exec vite --host 127.0.0.1 --port ${PORT} --strictPort`,
      url: `http://127.0.0.1:${PORT}/`,
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: "ignore",
      stderr: "pipe",
      env: {
        VITE_ONLINE: "1",
        VITE_FIREBASE_API_KEY: "emulator",
        VITE_FIREBASE_PROJECT_ID: "demo-minik",
        VITE_FIREBASE_APP_ID: "emulator",
        VITE_FIREBASE_EMULATOR: "1",
        VITE_AUDIENCE_MODE: AUDIENCE,
        MINIK_FLAGS_OVERRIDE: JSON.stringify({ online: true, "online.account": true, "online.sync": true, "online.friends": true, "online.visit": true, "online.publish": true, "online.challenge": true, "online.discover": true }),
      },
    },
    // "Other side" accounts (friend, sticker, island publishing): only when the emulator is available.
    ...(EMULATOR
      ? [
          {
            command: "pnpm exec tsx ../../packages/services-firebase/src/testing/e2e-actors.ts",
            url: `http://127.0.0.1:${ACTOR_PORT}/health`,
            reuseExistingServer: false,
            timeout: 120_000,
            stdout: "pipe" as const,
            stderr: "pipe" as const,
            env: { MINIK_E2E_ACTOR_PORT: String(ACTOR_PORT) },
          },
        ]
      : []),
  ],
});
