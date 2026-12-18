import { defineConfig } from "vitest/config";

// Runs only from the `test:emulator` script (the Firebase emulator must be up). The root vitest does not include this.
export default defineConfig({
  test: {
    include: ["emulator-tests/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
