import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts", "tools/*/src/**/*.test.ts", "apps/*/src/**/*.test.ts"],
    // apps/server/emulator-tests (requires the Firebase emulator) is deliberately excluded: `pnpm --filter @minik/server test:emulator`.
    exclude: [...configDefaults.exclude, "apps/server/emulator-tests/**"],
    environment: "node",
    // When parallel agents share the CPU, validation tests with real content can exceed the 5 s limit.
    testTimeout: 30_000,
    // Building real content (1800+ definitions) can exceed the 10 s hook limit on a loaded machine.
    hookTimeout: 90_000,
    coverage: { provider: "v8", include: ["packages/core/src/**"] },
  },
});
