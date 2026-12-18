import { ContentId, Deg, int, U, type SaveRoot, type Spatial } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler, Reject } from "../../commands/types";
import { reject } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { internId } from "../../shared/id-table";
import { actionUnlocked, buildingDef, evalCondition, factsOf, islandOf, placementKey, stateOf, type CostDef } from "./read";

/**
 * Buildings (docs/10, docs/11). A building is an island object (derives `island.placeObject`) + `BuildingState`.
 * Building and upgrading are instant (K15) and not undoable (docs/46 §3.3). The cost is a derived
 * `economy.spend`, CP a derived `progression.*`, Effort Points a derived `gather.effort`.
 *
 * The placement validator lives in the placement system; since systems do not import each other, it is
 * injected at registration (`createBuildingHandlers`).
 */

export interface PlacementPort {
  validate(
    root: SaveRoot,
    content: ContentLookup,
    cand: { ref: string; transform: { pos: [number, number, number]; yaw: number; scale: [number, number, number] }; movingUids?: readonly number[] },
    opts: { islandIx?: number; fast?: boolean },
  ): { status: string; reasons: { code: string }[] };
  confirmable: ReadonlySet<string>;
}

const BUILD_EP = 5;

const Build = z.object({
  id: ContentId,
  pos: z.tuple([U, U, U]),
  yaw: Deg,
  island: int().min(0).max(7).default(0),
});
type Build = z.infer<typeof Build>;

const Upgrade = z.object({
  id: ContentId,
  /** Idempotency: rejected if the current level differs from this (double tap). */
  expectedLevel: int().min(1).max(6),
  spec: z.string().min(1).max(32).optional(),
});
type Upgrade = z.infer<typeof Upgrade>;

const Specialize = z.object({ id: ContentId, spec: z.string().min(1).max(32) });
type Specialize = z.infer<typeof Specialize>;

const SetSkin = z.object({ id: ContentId, skin: ContentId.nullable() });
type SetSkin = z.infer<typeof SetSkin>;

function spend(cost: CostDef | undefined, reason: string): Command[] {
  const out: Command[] = [];
  for (const c of cost?.currencies ?? []) out.push({ type: "economy.spend", payload: { id: c.id, n: c.n, reason } });
  for (const m of cost?.materials ?? []) out.push({ type: "economy.spend", payload: { id: m.id, n: m.n, reason } });
  return out;
}

const fromPlacement = (v: { status: string; reasons: { code: string }[] }): Reject => ({ ok: false, code: v.status, reasons: v.reasons.map((r) => r.code) });

/** Content view that replaces the definition's spatial data with the given level's (the validator reads `def.spatial` first). */
function withSpatial(content: ContentLookup, id: string, sp: Spatial): ContentLookup {
  return {
    get: <T>(x: string) => (x === id ? ({ ...content.get(x), spatial: sp } as T) : content.get<T>(x)),
    rule: <T>(n: string) => content.rule<T>(n),
  };
}

export function createBuildingHandlers(placement: PlacementPort): CommandHandler[] {
  const build: CommandHandler<Build> = {
    type: "building.build",
    schema: Build,
    undoable: false,
    important: true,
    validate(root, p, ctx) {
      const def = buildingDef(ctx.content, p.id);
      if (!def) return reject("unknown_building", p.id);
      if (!root.islands[p.island]) return reject("no_island");
      if (stateOf(root, p.id)) return reject("already_built", p.id);
      const f = factsOf(root, p.island);
      if (def.unlock && !evalCondition(def.unlock, f)) return reject("locked", "unlock");
      const lv = def.levels[0]!;
      if (lv.requires && !evalCondition(lv.requires, f)) return reject("locked", "requires");
      // The building's spatial data is levels[0].spatial (the validator's `spatialOf` rule).
      const v = placement.validate(root, ctx.content, { ref: p.id, transform: { pos: p.pos, yaw: p.yaw, scale: [4, 4, 4] } }, { islandIx: p.island, fast: true });
      if (!placement.confirmable.has(v.status)) return fromPlacement(v);
      return null;
    },
    apply(root, p, ctx) {
      const def = buildingDef(ctx.content, p.id)!;
      const lv = def.levels[0]!;
      const { root: r0, ix } = internId(root, p.id);
      // The first derived command `island.placeObject` takes the next uid (nextUid); the building state points to it.
      const uid = r0.meta.nextUid;
      const r: SaveRoot = { ...r0, buildings: [...r0.buildings, { objectUid: uid, defIx: ix, level: 1 }] };
      const derived: Command[] = [
        { type: "island.placeObject", payload: { ref: p.id, pos: p.pos, yaw: p.yaw, island: p.island } },
        ...spend(lv.cost, "build"),
        ...(lv.cpValue > 0 ? [{ type: "progression.markUnique", payload: { defIx: ix, cp: lv.cpValue, island: p.island } }] : []),
        { type: "gather.effort", payload: { n: BUILD_EP, cat: "build", island: p.island } },
      ];
      return { root: r, events: [{ type: "building.built", data: { id: p.id, uid, level: 1 } }], inverse: [], derived };
    },
  };

  const upgrade: CommandHandler<Upgrade> = {
    type: "building.upgrade",
    schema: Upgrade,
    undoable: false,
    important: true,
    validate(root, p, ctx) {
      const def = buildingDef(ctx.content, p.id);
      const st = stateOf(root, p.id);
      if (!def || !st) return reject("not_built", p.id);
      if (st.level !== p.expectedLevel) return reject("level_mismatch", String(st.level));
      const lv = def.levels[st.level];
      if (!lv) return reject("max_level");
      const isl = islandOf(root, st.objectUid);
      if (isl < 0) return reject("not_placed");
      if (lv.requires && !evalCondition(lv.requires, factsOf(root, isl))) return reject("locked", "requires");
      if (lv.needsSpec) {
        if (!p.spec) return reject("spec_required");
        if (!def.specializations?.some((s) => s.key === p.spec)) return reject("unknown_spec", p.spec);
      } else if (p.spec) return reject("spec_not_allowed");
      // If the level's spatial data changes in a way that affects placement, revalidate with the new spatial data.
      const cur = def.levels[st.level - 1]!.spatial;
      if (placementKey(cur) !== placementKey(lv.spatial)) {
        const o = root.islands[isl]!.objects.find((x) => x[0] === st.objectUid)!;
        // Fresh object array: so the validator's index cache, keyed on the object array, is not polluted by this view.
        const view: SaveRoot = { ...root, islands: root.islands.map((x, k) => (k === isl ? { ...x, objects: [...x.objects] } : x)) };
        const v = placement.validate(
          view,
          withSpatial(ctx.content, p.id, lv.spatial),
          { ref: p.id, transform: { pos: [o[2], o[3], o[4]], yaw: o[5], scale: [o[7], o[8], o[9]] }, movingUids: [st.objectUid] },
          { islandIx: isl, fast: true },
        );
        if (!placement.confirmable.has(v.status)) return fromPlacement(v);
      }
      return null;
    },
    apply(root, p, ctx) {
      const def = buildingDef(ctx.content, p.id)!;
      const st = stateOf(root, p.id)!;
      const level = st.level + 1;
      const lv = def.levels[level - 1]!;
      const isl = islandOf(root, st.objectUid);
      const r: SaveRoot = {
        ...root,
        buildings: root.buildings.map((b) => (b === st ? { ...b, level, ...(lv.needsSpec && p.spec ? { spec: p.spec } : {}) } : b)),
      };
      // Upgrade CP is independent of uniqueness (the type was marked at build time).
      const cp: Command[] = lv.cpValue > 0 ? [{ type: "progression.grantCp", payload: { n: lv.cpValue, island: isl, reason: "upgrade" } }] : [];
      return {
        root: r,
        events: [{ type: "building.upgraded", data: { id: p.id, level, spec: lv.needsSpec ? p.spec : st.spec } }],
        inverse: [],
        derived: [...spend(lv.cost, "upgrade"), ...cp, { type: "gather.effort", payload: { n: BUILD_EP, cat: "build", island: isl } }],
      };
    },
  };

  const specialize: CommandHandler<Specialize> = {
    type: "building.specialize",
    schema: Specialize,
    undoable: false,
    important: true,
    validate(root, p, ctx) {
      const def = buildingDef(ctx.content, p.id);
      const st = stateOf(root, p.id);
      if (!def || !st) return reject("not_built", p.id);
      const at = def.levels.findIndex((l) => l.needsSpec) + 1;
      if (at === 0) return reject("no_specializations");
      if (st.level < at) return reject("level_low", String(at));
      if (!def.specializations?.some((s) => s.key === p.spec)) return reject("unknown_spec", p.spec);
      if (st.spec === p.spec) return reject("same_spec");
      return null;
    },
    apply(root, p, ctx) {
      const def = buildingDef(ctx.content, p.id)!;
      const st = stateOf(root, p.id)!;
      const target = def.specializations!.find((s) => s.key === p.spec)!;
      return {
        root: { ...root, buildings: root.buildings.map((b) => (b === st ? { ...b, spec: p.spec } : b)) },
        events: [{ type: "building.specialized", data: { id: p.id, spec: p.spec, from: st.spec ?? null } }],
        inverse: [],
        // The first choice is included in the L4 cost; switching costs the specialization's `switchCost` (L4 Coins / 2).
        derived: st.spec === undefined ? [] : spend(target.switchCost, "respec"),
      };
    },
  };

  const setSkin: CommandHandler<SetSkin> = {
    type: "building.setSkin",
    schema: SetSkin,
    undoable: true,
    important: false,
    labelKey: "undo.building.skin",
    validate(root, p, ctx) {
      const def = buildingDef(ctx.content, p.id);
      const st = stateOf(root, p.id);
      if (!def || !st) return reject("not_built", p.id);
      if (p.skin !== null) {
        if (!def.skins?.includes(p.skin)) return reject("unknown_skin", p.skin);
        if (!actionUnlocked(root, ctx.content, "skin_apply")) return reject("locked", "skin_apply");
      }
      return null;
    },
    apply(root, p) {
      const st = stateOf(root, p.id)!;
      const prev = st.skin !== undefined ? root.idTable[st.skin] ?? null : null;
      let r = root;
      let skin: number | undefined;
      if (p.skin !== null) {
        const interned = internId(root, p.skin);
        r = interned.root;
        skin = interned.ix;
      }
      const buildings = r.buildings.map((b) => {
        if (b !== st) return b;
        const { skin: _old, ...rest } = b;
        return skin === undefined ? rest : { ...rest, skin };
      });
      return {
        root: { ...r, buildings },
        events: [{ type: "building.skinSet", data: { id: p.id, skin: p.skin } }],
        inverse: [{ type: "building.setSkin", payload: { id: p.id, skin: prev } }],
      };
    },
  };

  return [build, upgrade, specialize, setSkin] as CommandHandler[];
}
