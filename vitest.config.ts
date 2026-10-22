import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts", "tools/*/src/**/*.test.ts", "apps/*/src/**/*.test.ts"],
    // apps/server/emulator-tests (Firebase emulatoru gerektirir) bilerek disarida: `pnpm --filter @minik/server test:emulator`.
    exclude: [...configDefaults.exclude, "apps/server/emulator-tests/**"],
    environment: "node",
    // Paralel ajanlar CPU paylaşırken gerçek içerikli doğrulama testleri 5 sn sınırını aşabiliyor.
    testTimeout: 30_000,
    // Gerçek içerik (1800+ tanım) derlemesi yüklü makinede 10 sn kanca sınırını aşabiliyor.
    hookTimeout: 90_000,
    coverage: { provider: "v8", include: ["packages/core/src/**"] },
  },
});
