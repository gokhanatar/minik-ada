import { defineConfig, devices } from "@playwright/test";

/**
 * Uçtan uca testler (docs/49, docs/50, docs/66 İP-17). Geliştirme sunucusu kullanılır: sahte diller
 * (`pseudo-*`, `empty`) yalnız geliştirici derlemesinde açıktır (docs/45 §3.15).
 * WebGL zorlanır (`?engine=webgl`) ve GPU'suz makinede yazılım işleyici (SwiftShader) kullanılır;
 * CI'da da aynı yol çalışır.
 * Tek işçi: 3B sahne yazılım işleyicide CPU yoğun; ayrıca deneme dil klasörü testi Vite'ın
 * dosya izleyicisini tetikler, paralel sayfaları yeniden yükletmemelidir.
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
