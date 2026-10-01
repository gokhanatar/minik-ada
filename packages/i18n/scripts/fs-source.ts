import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Notes, PackFile, PackSource } from "../src/index";

/** Depo kökü ve `locales/` üzerinden Node dosya kaynağı (araç betikleri ve testler). */
export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const LOCALES_DIR = join(REPO_ROOT, "locales");

const FILE_PATH: Record<PackFile, string> = {
  "locale.config": "locale.config.json",
  ui: "ui.json",
  content: "content.json",
  fonts: join("fonts", "fonts.json"),
};

function readJson(path: string): unknown {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined;
}

export function fsSource(dir = LOCALES_DIR): PackSource {
  return {
    codes: () =>
      readdirSync(dir)
        .filter((d) => statSync(join(dir, d)).isDirectory() && existsSync(join(dir, d, "locale.config.json")))
        .sort(),
    read: async (code, file) => readJson(join(dir, code, FILE_PATH[file])),
  };
}

export function readNotes(code: string, dir = LOCALES_DIR): Notes | undefined {
  return readJson(join(dir, code, "notes.json")) as Notes | undefined;
}

/**
 * `packages/content/defs` altındaki her metin anahtarı (L15): tanımın `nameKey`'i ve iç içe
 * `nameKey` / `labelKey` alanları (bina uzmanlıkları, sakin istekleri, öykü adımları).
 */
export function contentNameKeys(defsDir = join(REPO_ROOT, "packages", "content", "defs")): string[] {
  const out = new Set<string>();
  const scan = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(scan);
    else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        if ((k === "nameKey" || k === "labelKey") && typeof x === "string") out.add(x);
        else scan(x);
      }
    }
  };
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith(".json")) scan(JSON.parse(readFileSync(p, "utf8")));
    }
  };
  walk(defsDir);
  return [...out].sort();
}
