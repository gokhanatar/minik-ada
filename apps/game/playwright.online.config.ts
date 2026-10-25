import { defineConfig, devices } from "@playwright/test";

/**
 * Çevrim içi katman e2e (B2): geliştirme sunucusu `VITE_ONLINE=1` + emülatör yapılandırmasıyla AYRI bir portta açılır;
 * `flags.json` bayrakları yalnız bu sunucuda `MINIK_FLAGS_OVERRIDE` ile açılır (vite.config.ts). Varsayılan `playwright.config.ts`
 * (yakinda/network/textless...) çevrim içi katmansız çalışır ve bu dosyadan etkilenmez. GERÇEK Firebase'e bağlanılmaz:
 * proje `demo-minik`, emülatör bayrağı açık, anahtar sahte; bu spec'ler sunucuya hiç çağrı yapmaz (yaş ekranı yereldir).
 * Kitle kipi: `MINIK_E2E_AUDIENCE=kids` ile `VITE_AUDIENCE_MODE=kids` sunucusu (aynı spec iki kipi sınar).
 */
const PORT = Number(process.env["MINIK_E2E_ONLINE_PORT"] ?? 5198);
const AUDIENCE = process.env["MINIK_E2E_AUDIENCE"] ?? "mixed";

export default defineConfig({
  testDir: "./e2e",
  testMatch: /online-.*\.spec\.ts$/,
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
  webServer: {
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
      MINIK_FLAGS_OVERRIDE: JSON.stringify({ online: true, "online.account": true, "online.sync": true, "online.friends": true, "online.visit": true }),
    },
  },
});
