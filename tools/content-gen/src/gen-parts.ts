/**
 * Build part content generator (docs/14 §3.22, docs/47 §4.1.1): builds the `assets/src/part.*.geo.ts`
 * recipes, derives the space definition from geometry and writes `packages/content/defs/part/<id>.json`.
 * Base families are free and have no recipe (K20); research families have `origin: "research"` and
 * unlock with a docs/65 node; for special parts with materials (opening, fence, ornament) an `rcp.part.*`
 * recipe is generated. Handles come from the recipe's `handles` field, color channels from the mesh's palette cells.
 */
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildRecipe, cellRegion, deriveFootprint, uvToCell, type BoxU, type Recipe } from "@minik/geo";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const assetsDir = join(root, "assets", "src");
const partDir = join(root, "packages", "content", "defs", "part");
const rcpDir = join(root, "packages", "content", "defs", "rcp");

type Material = "wood" | "stone" | "metal" | "fabric" | "glass" | "clay" | "plant" | "paper";
type ScaleClass = "FREE" | "LIMITED" | "FIXED";
type Cond = Record<string, unknown>;

interface Family {
  category: string;
  scale: ScaleClass;
  rotation: { step: 90 | 45 | 15 | 1; axes: "yaw" | "yaw+tilt" };
  material: Material;
  /** Whether this is a special part with materials (needs a recipe). */
  crafted: boolean;
  unlock?: Cond;
  research?: string;
}

const WORKSHOP = "bld.home.workshop_01";
const atWorkshop = (level: number): Cond => ({ type: "building", id: WORKSHOP, level });

// docs/14 §3.22 family table; docs/15 §3.11 rotation classes, §3.12 scale classes.
const FAMILIES: Record<string, Family> = {
  prim: { category: "basic", scale: "FREE", rotation: { step: 1, axes: "yaw+tilt" }, material: "clay", crafted: false },
  curve: { category: "curved", scale: "FREE", rotation: { step: 1, axes: "yaw+tilt" }, material: "clay", crafted: false, research: "research.yapi.kavisli_01" },
  wall: { category: "wall", scale: "FIXED", rotation: { step: 1, axes: "yaw" }, material: "stone", crafted: false },
  roof: { category: "roof", scale: "FIXED", rotation: { step: 1, axes: "yaw" }, material: "clay", crafted: false },
  post: { category: "post", scale: "FIXED", rotation: { step: 1, axes: "yaw" }, material: "wood", crafted: false },
  floor: { category: "floor", scale: "FIXED", rotation: { step: 1, axes: "yaw" }, material: "wood", crafted: false },
  open: { category: "opening", scale: "FIXED", rotation: { step: 90, axes: "yaw" }, material: "wood", crafted: true, unlock: atWorkshop(2) },
  fence: { category: "fence", scale: "FIXED", rotation: { step: 1, axes: "yaw" }, material: "wood", crafted: true, unlock: atWorkshop(2) },
  trim: { category: "trim", scale: "FIXED", rotation: { step: 15, axes: "yaw" }, material: "wood", crafted: true, unlock: atWorkshop(2) },
  magic: { category: "magic", scale: "LIMITED", rotation: { step: 1, axes: "yaw" }, material: "fabric", crafted: false },
};

interface PartOverride {
  material?: Material;
  scale?: ScaleClass;
  unlock?: Cond | null;
  research?: string;
  selfSupported?: boolean;
  toggle?: boolean;
  /** Recipe inputs and Coins of a part with materials (docs/22 band; finalized with econ-sim). */
  inputs?: Array<[string, number]>;
  coin?: number;
  stationLevel?: number;
}

const OVERRIDES: Record<string, PartOverride> = {
  "part.open.door_01": { toggle: true, inputs: [["res.proc.plank_01", 3], ["res.raw.metal_01", 1]], coin: 8 },
  "part.open.door_double_01": { toggle: true, inputs: [["res.proc.plank_01", 5], ["res.raw.metal_01", 2]], coin: 12 },
  "part.open.window_square_01": { material: "glass", toggle: true, inputs: [["res.proc.plank_01", 1], ["res.proc.glass_01", 1]], coin: 6 },
  "part.open.window_round_01": { material: "glass", toggle: true, inputs: [["res.proc.plank_01", 1], ["res.proc.glass_01", 1]], coin: 8, stationLevel: 3, unlock: atWorkshop(3) },
  "part.open.shutter_01": { toggle: true, inputs: [["res.proc.plank_01", 2]], coin: 4 },
  "part.open.awning_01": { material: "fabric", inputs: [["res.proc.cloth_01", 2], ["res.raw.wood_01", 1]], coin: 6 },
  "part.fence.panel_01": { inputs: [["res.proc.plank_01", 1], ["res.raw.wood_01", 1]], coin: 2 },
  "part.fence.post_01": { inputs: [["res.raw.wood_01", 1]], coin: 1 },
  "part.fence.gate_01": { toggle: true, inputs: [["res.proc.plank_01", 2], ["res.raw.metal_01", 1]], coin: 6 },
  "part.fence.chain_01": { material: "metal", inputs: [["res.raw.fiber_01", 2], ["res.raw.metal_01", 1]], coin: 3 },
  // the sign and flag are needed in the first Creation flow: unlocked from the start (docs/14 §3.22 note)
  "part.trim.sign_01": { unlock: null, inputs: [["res.proc.plank_01", 1], ["res.raw.wood_01", 1]], coin: 2, stationLevel: 1 },
  "part.trim.flag_01": { material: "fabric", unlock: null, inputs: [["res.proc.cloth_01", 2], ["res.raw.wood_01", 1]], coin: 3, stationLevel: 1 },
  "part.trim.lantern_01": { material: "metal", scale: "LIMITED", inputs: [["res.raw.metal_01", 2], ["res.proc.plank_01", 1]], coin: 8 },
  "part.trim.planter_01": { material: "clay", inputs: [["res.proc.plank_01", 2], ["res.raw.clay_01", 1]], coin: 4 },
  "part.trim.wheel_01": { research: "research.yapi.mekanik_01", inputs: [["res.proc.plank_01", 2], ["res.raw.metal_01", 1]], coin: 9 },
  "part.trim.chimney_01": { material: "stone", unlock: atWorkshop(3), inputs: [["res.proc.brick_01", 4]], coin: 6, stationLevel: 3 },
  "part.magic.balloon_01": { selfSupported: true },
  "part.magic.cloud_01": { material: "paper", selfSupported: true, research: "research.yapi.sihirli_01" },
  "part.magic.magnet_01": { material: "stone", selfSupported: true, research: "research.yapi.sihirli_01" },
  "part.magic.rope_01": { scale: "FIXED" },
};

// Animate behaviors (docs/14 §3.9); open/close only on hinged parts.
const BEHAVIORS = ["beh.motion.spin_01", "beh.motion.sway_01", "beh.motion.bounce_01", "beh.light.blink_01", "beh.sound.play_01", "beh.fx.emit_01"];
const TOGGLE = "beh.motion.toggle_01";

const NORMAL: Record<string, [number, number, number]> = { "+x": [1, 0, 0], "-x": [-1, 0, 0], "+y": [0, 1, 0], "-y": [0, -1, 0], "+z": [0, 0, 1], "-z": [0, 0, -1] };
const aabb = (b: BoxU) => ({
  min: [b.min[0], b.min[1], b.min[2]],
  size: [Math.max(1, b.max[0] - b.min[0]), Math.max(1, b.max[1] - b.min[1]), Math.max(1, b.max[2] - b.min[2])],
});

/**
 * Build parts must touch face to face (docs/15 §3.8.2 T1): the 1 U inset of the derived boxes from the
 * visual bounds is undone. On FREE/LIMITED parts the coordinates are rounded outward to a multiple of 4 U
 * (so they stay integers after scaling, docs/15 §3.1); the visual bounds grow along with them.
 */
function partBoxes(vb: BoxU, boxes: readonly BoxU[], snap4: boolean): { vb: BoxU; boxes: BoxU[] } {
  const f = (x: number) => (snap4 ? Math.floor(x / 4) * 4 : x);
  const c = (x: number) => (snap4 ? Math.ceil(x / 4) * 4 : x);
  const z = (x: number) => (x === 0 ? 0 : x);
  const v: BoxU = { min: [z(f(vb.min[0])), z(f(vb.min[1])), z(f(vb.min[2]))], max: [z(c(vb.max[0])), z(c(vb.max[1])), z(c(vb.max[2]))] };
  const out = boxes.map((b): BoxU => {
    const min: number[] = [], max: number[] = [];
    for (let a = 0; a < 3; a++) {
      let lo = b.min[a]!, hi = b.max[a]!;
      if (lo === vb.min[a]! + 1) lo = vb.min[a]!;
      if (hi === vb.max[a]! - 1) hi = vb.max[a]!;
      lo = Math.max(v.min[a]!, f(lo));
      hi = Math.min(v.max[a]!, c(hi));
      if (hi <= lo) hi = Math.min(v.max[a]!, lo + (snap4 ? 4 : 1));
      if (hi <= lo) lo = hi - (snap4 ? 4 : 1);
      min.push(z(lo));
      max.push(z(hi));
    }
    return { min: [min[0]!, min[1]!, min[2]!], max: [max[0]!, max[1]!, max[2]!] };
  });
  return { vb: v, boxes: out };
}

/** Color channels: the most used (at most 3) palette cells by LOD0 surface area; the emissive cell is fixed. */
function colorChannels(r: ReturnType<typeof buildRecipe>): number[] {
  const m = r.mesh;
  const P = m.positions, I = m.indices, T = m.uvs;
  const area = new Map<number, number>();
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t]!, b = I[t + 1]!, c = I[t + 2]!;
    const cell = uvToCell(T[a * 2]!, T[a * 2 + 1]!);
    if (!cell) continue;
    const reg = cellRegion(cell.cx, cell.cy);
    if (reg !== "A" && reg !== "D") continue;
    const u = [P[b * 3]! - P[a * 3]!, P[b * 3 + 1]! - P[a * 3 + 1]!, P[b * 3 + 2]! - P[a * 3 + 2]!];
    const v = [P[c * 3]! - P[a * 3]!, P[c * 3 + 1]! - P[a * 3 + 1]!, P[c * 3 + 2]! - P[a * 3 + 2]!];
    const s = Math.hypot(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!) / 2;
    const ix = cell.cx * 4 + (cell.cy % 4);
    area.set(ix, (area.get(ix) ?? 0) + s);
  }
  return [...area.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 3).map(([ix]) => ix);
}

async function main(): Promise<void> {
  mkdirSync(partDir, { recursive: true });
  mkdirSync(rcpDir, { recursive: true });
  const files = readdirSync(assetsDir).filter((n) => n.startsWith("part.") && n.endsWith(".geo.ts")).sort();
  let parts = 0, recipes = 0;
  for (const file of files) {
    const mod = (await import(pathToFileURL(join(assetsDir, file)).href)) as { default: Recipe };
    const recipe = mod.default;
    const [, cat, name] = recipe.id.split(".") as [string, string, string];
    const fam = FAMILIES[cat];
    if (!fam) throw new Error(`bilinmeyen parça ailesi: ${recipe.id}`);
    const ov = OVERRIDES[recipe.id] ?? {};
    const scale = ov.scale ?? fam.scale;
    const out = buildRecipe(recipe);
    const meta = out.meta;
    const { vb, boxes } = partBoxes(meta.visualBounds, meta.collision, scale !== "FIXED");
    const fp = deriveFootprint(boxes);
    const rows: string[] = [];
    for (let zr = 0; zr < fp.d; zr++) rows.push(fp.mask.slice(zr * fp.w, zr * fp.w + fp.w).map((x) => (x ? "1" : "0")).join(""));
    const sockets = meta.sockets
      .filter((s) => !s.auto)
      .slice(0, 24)
      .map((s) => ({ id: s.id, type: s.type, pos: [s.pos[0], s.pos[1], s.pos[2]], normal: NORMAL[s.normal] ?? [0, 1, 0] }));
    const spatial = {
      footprint: { w: fp.w, d: fp.d, ...(fp.full ? {} : { mask: rows }), origin: [fp.origin[0], fp.origin[1]] },
      collision: boxes.map(aabb),
      visualBounds: aabb(vb),
      height: Math.max(1, vb.max[1] - vb.min[1]),
      placementRule: "free",
      layer: 2,
      rotation: fam.rotation,
      scaleClass: scale,
      overlapClass: "structure",
      ...(ov.selfSupported ? { selfSupported: true } : {}),
      sockets,
      cost: recipe.sizeClass === "small" ? 1 : recipe.sizeClass === "medium" ? 2 : recipe.sizeClass === "large" ? 4 : 12,
    };
    const research = ov.research ?? fam.research;
    const baseUnlock = ov.unlock === null ? undefined : (ov.unlock ?? fam.unlock);
    let unlock: Cond | undefined = baseUnlock;
    if (research) {
      const r: Cond = { type: "research", id: research };
      unlock = baseUnlock ? { type: "all", of: [baseUnlock, r] } : r;
    }
    const colors = colorChannels(out);
    const handles = Object.entries(recipe.handles).map(([k, kind]) => {
      const s = recipe.params[k]!;
      return { id: k, kind, min: s.min, max: s.max, step: s.step, default: s.default };
    });
    const rcpId = `rcp.part.${cat}_${name}`;
    const def = {
      id: recipe.id,
      ver: 1,
      since: "1.0.0",
      pack: "core",
      tags: [...new Set(["part", cat, ...recipe.tags])].slice(0, 16),
      nameKey: `item.${recipe.id}.name`,
      origin: research ? "research" : "base",
      ...(unlock ? { unlock } : {}),
      kind: "part",
      category: fam.category,
      family: cat,
      geo: { recipe: recipe.id },
      ...(fam.crafted ? { recipe: rcpId } : { free: true }),
      colorChannels: colors.length,
      defaultColors: colors,
      patternSlots: 1,
      handles,
      behaviors: ov.toggle ? [...BEHAVIORS, TOGGLE] : BEHAVIORS,
      material: ov.material ?? fam.material,
      sizeClass: recipe.sizeClass === "building" ? "large" : recipe.sizeClass,
      spatial,
    };
    writeFileSync(join(partDir, `${recipe.id}.json`), JSON.stringify(def, null, 2) + "\n");
    parts++;
    if (fam.crafted) {
      if (!ov.inputs) throw new Error(`malzemeli parçanın tarif girdisi yok: ${recipe.id}`);
      const rcp = {
        id: rcpId,
        ver: 1,
        since: "1.0.0",
        pack: "core",
        tags: ["craft", "part", cat],
        nameKey: `item.${rcpId}.name`,
        origin: research ? "research" : "base",
        ...(unlock ? { unlock } : {}),
        station: WORKSHOP,
        stationLevel: ov.stationLevel ?? 2,
        inputs: ov.inputs.map(([id, n]) => ({ id, n })),
        coin: ov.coin ?? 0,
        output: { kind: "placeable", id: recipe.id, n: 1 },
        consume: "per_copy",
        refund: 100,
      };
      writeFileSync(join(rcpDir, `${rcpId}.json`), JSON.stringify(rcp, null, 2) + "\n");
      recipes++;
    }
  }
  console.log(`content-gen: ${parts} parça + ${recipes} parça tarifi`);
}

await main();
