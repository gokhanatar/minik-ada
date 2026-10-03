import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts", "tools/*/src/**/*.test.ts", "apps/*/src/**/*.test.ts"],
    environment: "node",
    // Paralel ajanlar CPU paylaşırken gerçek içerikli doğrulama testleri 5 sn sınırını aşabiliyor.
    testTimeout: 30_000,
    coverage: { provider: "v8", include: ["packages/core/src/**"] },
  },
});
