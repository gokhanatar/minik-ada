import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { duplicateKeys, mergeParts, SPLIT_FILES, type Notes, type PackFile, type PackSource } from "../src/index";

/** Node file source over the repo root and `locales/` (tool scripts and tests). */
export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const LOCALES_DIR = join(REPO_ROOT, "locales");

const FILE_PATH: Record<PackFile, string> = {
  "locale.config": "locale.config.json",
  ui: "ui.json",
  content: "content.json",
  notes: "notes.json",
  fonts: join("fonts", "fonts.json"),
};

type SplitFile = (typeof SPLIT_FILES)[number];
const isSplit = (f: PackFile): f is SplitFile => (SPLIT_FILES as readonly string[]).includes(f);

function readJson(path: string): unknown {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined;
}

/** The legacy single file (`ui.json`) and shards (`ui/*.json`, by name), with their relative names. */
export function readParts(dir: string, code: string, file: SplitFile): Array<{ name: string; data: unknown }> {
  const out: Array<{ name: string; data: unknown }> = [];
  const base = readJson(join(dir, code, FILE_PATH[file]));
  if (base !== undefined) out.push({ name: FILE_PATH[file], data: base });
  const sub = join(dir, code, file);
  if (existsSync(sub) && statSync(sub).isDirectory()) {
    for (const n of readdirSync(sub).filter((x) => x.endsWith(".json")).sort()) out.push({ name: `${file}/${n}`, data: readJson(join(sub, n)) });
  }
  return out;
}

export function fsSource(dir = LOCALES_DIR): PackSource {
  return {
    codes: () =>
      readdirSync(dir)
        .filter((d) => statSync(join(dir, d)).isDirectory() && existsSync(join(dir, d, "locale.config.json")))
        .sort(),
    read: async (code, file) => (isSplit(file) ? mergeParts(readParts(dir, code, file).map((p) => p.data)) : readJson(join(dir, code, FILE_PATH[file]))),
  };
}

export function readNotes(code: string, dir = LOCALES_DIR): Notes | undefined {
  return mergeParts(readParts(dir, code, "notes").map((p) => p.data)) as Notes | undefined;
}

/** Files that define the same key in more than one shard (prevents silent overwrites). */
export function fragmentConflicts(code: string, dir = LOCALES_DIR): Array<{ file: SplitFile; key: string; names: string[] }> {
  const out: Array<{ file: SplitFile; key: string; names: string[] }> = [];
  for (const file of SPLIT_FILES) for (const [key, names] of duplicateKeys(readParts(dir, code, file))) out.push({ file, key, names });
  return out;
}

/**
 * Every text key under `packages/content/defs` (L15): the definition's `nameKey` and nested
 * `nameKey` / `labelKey` fields (building specialties, resident requests, story steps).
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
