import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [svelte()],
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 8000,
    // Ses tahtası: sesleri tek tek dinleyip onaylamak için geliştirici sayfası (docs/34 §3.12).
    rolldownOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        soundBoard: fileURLToPath(new URL("./src/audio/sound-board.html", import.meta.url)),
      },
    },
  },
});
