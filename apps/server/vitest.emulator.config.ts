import { defineConfig } from "vitest/config";

// Yalnizca `test:emulator` betiginden calisir (Firebase emulatoru ayakta olmali). Kok vitest bunu icermez.
export default defineConfig({
  test: {
    include: ["emulator-tests/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
