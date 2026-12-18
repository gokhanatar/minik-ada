import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (docs/49, docs/50, docs/66 İP-17). Uses the dev server: pseudo-locales
 * (`pseudo-*`, `empty`) are enabled only in the developer build (docs/45 §3.15).
 * WebGL is forced (`?engine=webgl`) and on a machine without a GPU the software renderer (SwiftShader) is used;
 * CI runs the same path.
 * Single worker: the 3D scene is CPU-heavy on the software renderer; the trial locale folder test also triggers
 * Vite's file watcher and must not cause parallel pages to reload.
 */
const PORT = Number(process.env["MINIK_E2E_PORT"] ?? 5199);
const CI = !!process.env["CI"];

export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.spec\.ts$/,
  outputDir: "./e2e-results/artifacts",
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  forbidOnly: CI,
  timeout: 420_000,
  expect: { timeout: 30_000 },
  reporter: [["list"], ["json", { outputFile: "./e2e-results/report.json" }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-precise-memory-info"] },
      },
    },
  ],
  webServer: {
    command: `pnpm run content && pnpm exec vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !CI,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
