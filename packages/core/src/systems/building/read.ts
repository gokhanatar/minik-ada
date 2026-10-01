import type { BuildingState, Condition, SaveRoot, Spatial } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Bina sisteminin içerik ve durum okumaları. Koşul dili docs/47 §3.4; sistemler birbirini içe
 * aktarmadığı için zanaat sisteminde aynı küçük değerlendiricinin bir kopyası vardır.
 */

export interface CostDef {
  currencies?: { id: string; n: number }[];
  materials?: { id: string; n: number }[];
}
export interface UnlockDef {
  kind: string;
  key?: string;
  id?: string;
}
export interface LevelDef {
  level: number;
  spatial: Spatial;
  cost: CostDef;
  requires?: Condition;
  unlocks: UnlockDef[];
  capacity?: Record<string, number>;
  cpValue: number;
  needsSpec?: boolean;
}
export interface BuildingDef {
  levels: LevelDef[];
  unlock?: Condition;
  specializations?: { key: string; switchCost: CostDef }[];
  skins?: string[];
}

export function buildingDef(content: ContentLookup, id: string): BuildingDef | undefined {
  const d = content.get<BuildingDef>(id);
  return d && Array.isArray(d.levels) && d.levels.length > 0 ? d : undefined;
}

export function stateOf(root: SaveRoot, id: string): BuildingState | undefined {
  const ix = idIndex(root, id);
  return ix < 0 ? undefined : root.buildings.find((b) => b.defIx === ix);
}

/** Nesnenin bulunduğu ada; bina ada dışında (saklı) ise -1. */
export function islandOf(root: SaveRoot, uid: number): number {
  return root.islands.findIndex((isl) => isl.objects.some((o) => o[0] === uid));
}

export interface Facts {
  as: number;
  building(id: string): { level: number; spec?: string } | undefined;
  research(id: string): boolean;
  recipe(id: string): boolean;
  flag(key: string): boolean;
}

export function factsOf(root: SaveRoot, islandIx: number): Facts {
  return {
    as: root.islands[islandIx]?.level ?? 1,
    building: (id) => {
      const s = stateOf(root, id);
      return s ? { level: s.level, ...(s.spec !== undefined ? { spec: s.spec } : {}) } : undefined;
    },
    research: (id) => {
      const ix = idIndex(root, id);
      return ix >= 0 && root.research.done.includes(ix);
    },
    recipe: (id) => {
      const ix = idIndex(root, id);
      return ix >= 0 && root.inventory.recipes.includes(ix);
    },
    flag: (key) => root.player.flags[key] === true,
  };
}

/** Saf yüklem. Henüz sistemi olmayan koşul türleri (görev, koleksiyon...) karşılanmamış sayılır. */
export function evalCondition(c: Condition, f: Facts): boolean {
  switch (c.type) {
    case "all":
      return c.of.every((x) => evalCondition(x, f));
    case "any":
      return c.of.some((x) => evalCondition(x, f));
    case "not":
      return !evalCondition(c.of, f);
    case "as_gte":
      return f.as >= c.value;
    case "building": {
      const b = f.building(c.id);
      return !!b && b.level >= (c.level ?? 1) && (c.spec === undefined || b.spec === c.spec);
    }
    case "research":
      return f.research(c.id);
    case "recipe_owned":
      return f.recipe(c.id);
    case "flag":
      return f.flag(c.key);
    default:
      return false;
  }
}

/** Herhangi bir binanın ulaştığı seviyelerden biri bu eylemi açtı mı (ör. dış kaplama). */
export function actionUnlocked(root: SaveRoot, content: ContentLookup, key: string): boolean {
  for (const b of root.buildings) {
    const def = buildingDef(content, root.idTable[b.defIx] ?? "");
    if (!def) continue;
    for (let l = 0; l < b.level; l++) if (def.levels[l]?.unlocks.some((u) => u.kind === "action" && u.key === key)) return true;
  }
  return false;
}

/** Yerleşimi etkileyen uzay alanları; yalnızca bunlar değişirse yükseltmede yeniden doğrulama gerekir. */
export function placementKey(sp: Spatial): string {
  return JSON.stringify([sp.footprint, sp.collision, sp.placementRule, sp.overlapClass, sp.layer, sp.door ?? null, sp.selfSupported ?? false, sp.rotation]);
}
