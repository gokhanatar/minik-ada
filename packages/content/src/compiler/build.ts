import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { validateDefs, type Issue, type SourceDef } from "./validate.ts";

/**
 * `pnpm content:build` (docs/48): tanımları topla -> doğrula -> paket + manifest.
 * Paket uygulamanın içinde gelir (K0); 1.5+'ta aynı manifest CDN'den.
 */

export interface PackOutput {
  manifest: { contentVersion: string; packs: { name: string; sha256: string; count: number }[] };
  packs: Record<string, { contentVersion: string; defs: Record<string, unknown>[] }>;
}

export interface BuildResult {
  ok: boolean;
  issues: Issue[];
  output: PackOutput | null;
}

function* jsonFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* jsonFiles(p);
    else if (name.endsWith(".json")) yield p;
  }
}

export function loadSources(defsDir: string): SourceDef[] {
  const out: SourceDef[] = [];
  for (const file of jsonFiles(defsDir)) {
    const rel = relative(defsDir, file).replace(/\\/g, "/");
    try {
      out.push({ file: rel, data: JSON.parse(readFileSync(file, "utf8")) });
    } catch (e) {
      out.push({ file: rel, data: { __parseError: String(e) } });
    }
  }
  return out;
}

/** Kararlı JSON: anahtarlar alfabetik; paket özeti platformdan bağımsız. */
function stable(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stable);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable((v as Record<string, unknown>)[k])]));
  return v;
}

export function buildContent(defsDir: string, contentVersion: string): BuildResult {
  const { defs, issues } = validateDefs(loadSources(defsDir));
  if (issues.length > 0) return { ok: false, issues, output: null };
  const byPack = new Map<string, Record<string, unknown>[]>();
  for (const id of [...defs.keys()].sort()) {
    const d = defs.get(id)!.def;
    const pack = String(d["pack"]);
    if (!byPack.has(pack)) byPack.set(pack, []);
    byPack.get(pack)!.push(stable(d) as Record<string, unknown>);
  }
  const packs: PackOutput["packs"] = {};
  const manifest: PackOutput["manifest"] = { contentVersion, packs: [] };
  for (const [name, list] of byPack) {
    const body = { contentVersion, defs: list };
    packs[name] = body;
    const sha256 = createHash("sha256").update(JSON.stringify(body)).digest("hex");
    manifest.packs.push({ name, sha256, count: list.length });
  }
  return { ok: true, issues: [], output: { manifest, packs } };
}
