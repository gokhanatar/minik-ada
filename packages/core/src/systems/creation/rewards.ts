import type { Creation, SaveRoot } from "@minik/schema";
import type { Command } from "../../commands/types";
import type { ContentLookup } from "../../ports";

/**
 * Creation completion reward (docs/24 §3.1 `cp.creation.finish`; §3.2 rules 3-4, 7-8; §3.8 EP). A new part type
 * counts only through the `5*yeniTür` term in the finish formula (no separate `cp.part.first` reward, to avoid double counting).
 * No separate state field is needed: the island's `uniqueSeen` set (CP "once per ID", docs/06 §6) is split into
 * key ranges. The reward comes through the derived commands `progression.markUnique` / `gather.effort`; undo collects their inverse
 * commands automatically.
 */

/** Evaluated creation (gave CP or gave 0); re-finishing/editing brings no second reward. */
const KEY_DONE = 1_000_000;
/** EP for the creation was granted once. */
const KEY_EP = 1_500_000;
/** Part type used for the first time in a finished creation (key = idTable index); its CP is in the finish formula. */
const KEY_PART = 2_000_000;
/** Similarity classes of creations that earned CP, for the novelty multiplier (dominant part family + size class), [2^29, 2^30). */
const KEY_CLASS = 2 ** 29;
/** Hash of part multisets that earned CP (duplicate check) and the counter of CP-earning creations. */
const KEY_HASH = 2 ** 30;

export const CREATION_MIN_PARTS = 3;
/** The novelty multiplier starts at AS 21; a repeated class gives 15% of the base CP (rule 8). */
const NOVELTY_FROM_AS = 21;
const NOVELTY_REPEAT_PCT = 15;

function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Hash of a part multiset (asset + count, position-independent). */
function multisetKey(c: Creation): number {
  const n = new Map<number, number>();
  for (const t of c.parts) n.set(t[1], (n.get(t[1]) ?? 0) + 1);
  const s = [...n.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${v}`).join(",");
  return KEY_HASH + (fnv(s) & (KEY_HASH - 1));
}

/** Order multiplier: creations 1-10 get 100%, 11-30 get 50%, after that 20%; floor 5 (rule 3). */
function orderScaled(base: number, order: number): number {
  const pct = order <= 10 ? 100 : order <= 30 ? 50 : 20;
  return Math.max(5, Math.floor((base * pct) / 100));
}

/** Similarity class key: dominant part family (first by name on ties) + size class (<10, <25, 25+ parts). */
function classKey(root: SaveRoot, content: ContentLookup, c: Creation): number {
  const n = new Map<string, number>();
  for (const t of c.parts) {
    if (t[1] < 0) continue;
    const id = root.idTable[t[1]];
    const fam = (id ? content.get<{ family?: string }>(id)?.family : undefined) ?? "none";
    n.set(fam, (n.get(fam) ?? 0) + 1);
  }
  let best = "none";
  let bc = 0;
  for (const [f, k] of [...n.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) if (k > bc) {
    best = f;
    bc = k;
  }
  const size = c.parts.length < 10 ? 0 : c.parts.length < 25 ? 1 : 2;
  return KEY_CLASS + (fnv(best) & 0xfffff) * 4 + size;
}

/**
 * `context`: if "free" (Free Workshop) there is no reward at all (rule 7); the rules apply once the creation is
 * moved to the island and finished in the island context.
 */
export function finishRewards(root: SaveRoot, c: Creation, content: ContentLookup, context: "island" | "free" = "island", island = 0): Command[] {
  if (context === "free") return [];
  const isl = root.islands[island];
  if (!isl) return [];
  const seen = new Set(isl.uniqueSeen);
  const out: Command[] = [];
  const done = KEY_DONE + c.id;
  const epKey = KEY_EP + c.id;
  const ep = (n: number): Command => ({ type: "gather.effort", payload: { n, cat: "create", island } });
  const mark = (defIx: number, cp: number): Command => ({ type: "progression.markUnique", payload: { defIx, cp, island } });

  const epOnce = (n: number): void => {
    if (seen.has(epKey)) return;
    out.push(mark(epKey, 0), ep(n));
  };
  if (seen.has(done)) return out;
  if (c.parts.length < CREATION_MIN_PARTS) {
    // A creation that gives no CP gives 1 EP; an open-finish loop does not yield EP a second time.
    epOnce(1);
    return out;
  }

  // Module instances (ref < 0) do not count as part types; only catalog parts do.
  const types = [...new Set(c.parts.map((t) => t[1]).filter((r) => r >= 0))];
  const fresh = types.filter((r) => !seen.has(KEY_PART + r));
  const dupe = seen.has(multisetKey(c));
  out.push(mark(done, 0));
  let cp = 0;
  if (!dupe) {
    const order = [...seen].filter((k) => k >= KEY_HASH).length + 1;
    const base = 65 + 5 * Math.min(fresh.length, 10) + (c.parts.length >= 10 ? 10 : 0);
    cp = orderScaled(base, order);
    const cls = classKey(root, content, c);
    // Novelty multiplier (rule 8): at AS 21+ and if the class already earned CP, 15% of the base CP, floor 1.
    if (isl.level >= NOVELTY_FROM_AS && seen.has(cls)) cp = Math.max(1, Math.floor((cp * NOVELTY_REPEAT_PCT) / 100));
    out.push(mark(multisetKey(c), cp));
    if (!seen.has(cls)) out.push(mark(cls, 0));
  }
  // Types are only marked as "seen"; their CP was counted in the finish formula.
  for (const r of fresh) out.push(mark(KEY_PART + r, 0));
  if (cp > 0) out.push(ep(5));
  else epOnce(1);
  return out;
}
