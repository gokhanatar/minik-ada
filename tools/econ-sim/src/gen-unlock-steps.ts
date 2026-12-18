import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { granularSteps } from "./catalog";
import { DEFAULT_CONFIG } from "./config";
import { defsDir } from "./content";

/**
 * `pnpm --filter @minik/econ-sim exec tsx src/gen-unlock-steps.ts`
 * Intermediate unlock data (docs/24 §3.12): the intermediate unlock steps of release 1.0 (`granular`, release gate <= the 1.0 AS cap) are
 * distributed over decor variants. The first variant of each family is open from the start; the rest are locked by a `progress_gte` threshold.
 * Order: variant number first, then family ID (each step brings a new color/pattern in a few families). The output is deterministic; running it
 * again produces the same files.
 */

const dir = join(defsDir(), "deco");
const cap = DEFAULT_CONFIG.versions[0]!.asCap;
const steps = granularSteps(DEFAULT_CONFIG).filter((s) => s.minCap <= cap);

interface V {
  file: string;
  id: string;
  root: string;
  no: number;
  def: Record<string, unknown>;
}
const variants: V[] = [];
for (const f of readdirSync(dir).sort()) {
  if (!f.endsWith(".json")) continue;
  const def = JSON.parse(readFileSync(join(dir, f), "utf8")) as Record<string, unknown>;
  const root = def["variantOf"];
  if (typeof root !== "string") continue;
  const m = /_(\d+)$/.exec(String(def["id"]));
  variants.push({ file: f, id: String(def["id"]), root, no: m ? Number(m[1]) : 0, def });
}
const byRoot = new Map<string, V[]>();
for (const v of variants) byRoot.set(v.root, [...(byRoot.get(v.root) ?? []), v]);
const free = new Set<string>();
for (const list of byRoot.values()) free.add(list.sort((a, b) => a.no - b.no || a.id.localeCompare(b.id))[0]!.id);
const gated = variants.filter((v) => !free.has(v.id)).sort((a, b) => a.no - b.no || a.root.localeCompare(b.root) || a.id.localeCompare(b.id));

let changed = 0;
gated.forEach((v, i) => {
  const step = steps[Math.min(steps.length - 1, Math.floor((i * steps.length) / gated.length))]!;
  setUnlock(v, { type: "progress_gte", value: Math.round(step.ep) });
});
for (const v of variants) if (free.has(v.id)) setUnlock(v, null);

function setUnlock(v: V, cond: { type: string; value: number } | null): void {
  const next: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v.def)) {
    if (k === "unlock") continue;
    next[k] = val;
    if (k === "origin" && cond) next["unlock"] = cond;
  }
  const text = JSON.stringify(next, null, 2) + "\n";
  const path = join(dir, v.file);
  if (readFileSync(path, "utf8") !== text) {
    writeFileSync(path, text, "utf8");
    changed++;
  }
}
process.stdout.write(`ara açılım adımı ${steps.length}; varyant ${variants.length} (baştan açık ${free.size}, kilitli ${gated.length}); değişen dosya ${changed}\n`);
