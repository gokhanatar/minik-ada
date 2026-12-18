import type { Condition, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Reads of the crafting system. Since systems do not import each other, the condition evaluator and
 * storage cap live here as small copies (the originals are building/read.ts, gather/read.ts).
 */

export interface RecipeDef {
  station: string;
  stationLevel?: number;
  spec?: string;
  inputs: { id: string; n: number }[];
  coin?: number;
  inspire?: number;
  output: { kind: "placeable" | "cpart" | "resource"; id: string; n: number };
  unlock?: Condition;
}

interface LevelLike {
  capacity?: Record<string, number>;
}

export function stock(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  if (ix < 0) return 0;
  return (id.startsWith("cur.") ? root.wallet.currencies : root.inventory.materials)[String(ix)] ?? 0;
}

export function storageCap(root: SaveRoot, content: ContentLookup, resId: string): number {
  const caps = content.get<{ caps?: number[] }>(resId)?.caps;
  if (!caps || caps.length === 0) return Number.MAX_SAFE_INTEGER;
  let level = 0;
  let bonus = 0;
  for (const b of root.buildings) {
    const cap = content.get<{ levels?: LevelLike[] }>(root.idTable[b.defIx] ?? "")?.levels?.[b.level - 1]?.capacity;
    if (!cap) continue;
    level = Math.max(level, cap["storage.level"] ?? 0);
    bonus += cap[`capBonus.${b.spec ?? ""}.${resId}`] ?? 0;
  }
  return caps[Math.min(level, caps.length - 1)]! + bonus;
}

export function stationOf(root: SaveRoot, id: string) {
  const ix = idIndex(root, id);
  const st = ix < 0 ? undefined : root.buildings.find((b) => b.defIx === ix);
  if (!st || !root.islands.some((i) => i.objects.some((o) => o[0] === st.objectUid))) return undefined;
  return st;
}

export function evalCondition(c: Condition, root: SaveRoot): boolean {
  switch (c.type) {
    case "all":
      return c.of.every((x) => evalCondition(x, root));
    case "any":
      return c.of.some((x) => evalCondition(x, root));
    case "not":
      return !evalCondition(c.of, root);
    case "as_gte":
      return (root.islands[0]?.level ?? 1) >= c.value;
    case "building": {
      const ix = idIndex(root, c.id);
      const b = ix < 0 ? undefined : root.buildings.find((x) => x.defIx === ix);
      return !!b && b.level >= (c.level ?? 1) && (c.spec === undefined || b.spec === c.spec);
    }
    case "research": {
      const ix = idIndex(root, c.id);
      return ix >= 0 && root.research.done.includes(ix);
    }
    case "recipe_owned": {
      const ix = idIndex(root, c.id);
      return ix >= 0 && root.inventory.recipes.includes(ix);
    }
    case "flag":
      return root.player.flags[c.key] === true;
    default:
      return false;
  }
}
