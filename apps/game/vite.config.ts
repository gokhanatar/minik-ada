import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/**
 * Development/e2e ONLY: if `MINIK_FLAGS_OVERRIDE='{"online":true,...}'` is given, the `flags.json` values are overridden
 * at build time (to test the online layer end to end). Nothing changes unless the env variable is set; the production build
 * uses `flags.json` as is (this variable is never defined in release builds).
 */
function flagsOverride(): Plugin | null {
  const raw = process.env["MINIK_FLAGS_OVERRIDE"];
  if (!raw) return null;
  const file = fileURLToPath(new URL("./flags.json", import.meta.url));
  const merged = { ...(JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>), ...(JSON.parse(raw) as Record<string, unknown>) };
  return {
    name: "minik-flags-override",
    enforce: "pre",
    load(id) {
      return id.split("?")[0]!.replace(/\\/g, "/") === file.replace(/\\/g, "/") ? JSON.stringify(merged) : null;
    },
  };
}

export default defineConfig({
  plugins: [svelte(), ...[flagsOverride()].filter((p): p is Plugin => p !== null)],
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 8000,
    // Sound board: developer page for listening to and signing off sounds one by one (docs/34 §3.12).
    rolldownOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        soundBoard: fileURLToPath(new URL("./src/audio/sound-board.html", import.meta.url)),
      },
    },
  },
});
