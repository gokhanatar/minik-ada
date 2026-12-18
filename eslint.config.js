import js from "@eslint/js";
import tseslint from "typescript-eslint";

/** Rules: docs/46 §3.9. The layer matrix is in dependency-cruiser (.dependency-cruiser.cjs). */
export default tseslint.config(
  {
    ignores: [".claude/**", "**/dist/**", "apps/server/functions/lib/**", "**/node_modules/**", "**/android/**", "**/ios/**", "**/coverage/**", "**/*.svelte"],
  },
  js.configs.recommended,
  {
    files: ["**/*.mjs", "**/*.cjs"],
    languageOptions: { globals: { console: "readonly", process: "readonly", module: "writable", require: "readonly" } },
  },
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@minik/*/src/*", "@minik/*/src"], message: "layers/no-deep-import: yalnızca paketin index dışa aktarımlarını kullan." }] },
      ],
    },
  },
  {
    // core/no-ambient: core does not touch the clock, randomness or IO (docs/46 §3.1).
    files: ["packages/core/src/**/*.ts"],
    ignores: ["packages/core/src/**/*.test.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        ...["Date", "performance", "setTimeout", "setInterval", "window", "document", "fetch", "navigator", "localStorage", "indexedDB"].map(
          (name) => ({ name, message: "core/no-ambient: saat, IO ve tarayıcı API'leri core'a port üzerinden girer." }),
        ),
      ],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "core/no-ambient: durumdaki Rng'yi kullan." },
        { object: "Date", property: "now", message: "core/no-ambient: Clock portunu kullan." },
      ],
      "no-restricted-syntax": [
        "error",
        { selector: "Program > VariableDeclaration[kind='let']", message: "core/no-module-state: modül düzeyinde değişken durum yasak." },
      ],
    },
  },
);
