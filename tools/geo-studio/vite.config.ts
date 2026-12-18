import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const OUT_DIR = fileURLToPath(new URL("./out", import.meta.url));

// Dev server endpoint that writes the contact sheet PNG to disk (tools/geo-studio/out/).
function saveEndpoint(): Plugin {
  return {
    name: "geo-studio-save",
    configureServer(server) {
      server.middlewares.use("/__save", (req, res) => {
        const name = new URL(req.url ?? "", "http://x").searchParams.get("name") ?? "";
        if (req.method !== "POST" || !/^[a-z0-9._-]+\.png$/.test(name)) {
          res.statusCode = 400;
          res.end();
          return;
        }
        const chunks: Buffer[] = [];
        req.on("data", (c: Buffer) => chunks.push(c));
        req.on("end", () => {
          const b64 = Buffer.concat(chunks).toString().replace(/^data:image\/png;base64,/, "");
          mkdirSync(OUT_DIR, { recursive: true });
          const path = join(OUT_DIR, name);
          writeFileSync(path, Buffer.from(b64, "base64"));
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ path }));
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [saveEndpoint()],
  server: { fs: { allow: ["../.."] } },
  build: { target: "es2022", chunkSizeWarningLimit: 8000 },
});
