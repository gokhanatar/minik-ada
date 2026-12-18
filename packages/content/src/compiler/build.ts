import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { OverlapClass } from "@minik/schema";
import { loadIslandSources, validateIslands } from "./islands";
import { validateDefs, validateParcelRules, type Issue, type SourceDef, type ValidatedSet } from "./validate";

/**
 * `pnpm content:build` (docs/48): collect definitions -> validate -> bundle + manifest.
 * The bundle ships inside the app (K0); from 1.5+ the same manifest comes from a CDN.
 */

export interface PackOutput {
  manifest: { contentVersion: string; packs: { name: string; sha256: string; count: number }[] };
  packs: Record<string, { contentVersion: string; defs: Record<string, unknown>[]; rules?: Record<string, unknown> }>;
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

/** Stable JSON: keys sorted alphabetically; the bundle hash is platform-independent. */
function stable(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stable);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable((v as Record<string, unknown>)[k])]));
  return v;
}

/** Rule files (conflict matrix etc.): shape and symmetry check. */
export function loadRules(rulesDir: string, issues: Issue[], defs?: ValidatedSet["defs"]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  let names: string[];
  try {
    names = readdirSync(rulesDir).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return out;
  }
  for (const n of names) {
    const data = JSON.parse(readFileSync(join(rulesDir, n), "utf8")) as { matrix?: Record<string, Record<string, unknown>> };
    const name = basename(n, ".json");
    if (name === "overlap-matrix") {
      const m = data.matrix ?? {};
      const classes = OverlapClass.options as readonly string[];
      for (const a of classes) {
        for (const c of classes) {
          const v = m[a]?.[c];
          if (v === undefined) issues.push({ rule: "V-O01", file: n, message: "eksik hücre " + a + "/" + c });
          else if (JSON.stringify(v) !== JSON.stringify(m[c]?.[a])) issues.push({ rule: "V-O02", file: n, message: "simetrik değil " + a + "/" + c });
        }
      }
    }
    if (name === "parcels" && defs) issues.push(...validateParcelRules(data, n, defs));
    out[name] = data;
  }
  return out;
}

export function buildContent(defsDir: string, contentVersion: string, rulesDir = join(defsDir, "..", "rules"), islandsDir = join(defsDir, "..", "islands")): BuildResult {
  const { defs, issues } = validateDefs(loadSources(defsDir));
  const rules = loadRules(rulesDir, issues, defs);
  issues.push(...validateIslands(loadIslandSources(islandsDir), defs));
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
    const body = name === "core" ? { contentVersion, defs: list, rules } : { contentVersion, defs: list };
    packs[name] = body;
    const sha256 = createHash("sha256").update(JSON.stringify(body)).digest("hex");
    manifest.packs.push({ name, sha256, count: list.length });
  }
  return { ok: true, issues: [], output: { manifest, packs } };
}
