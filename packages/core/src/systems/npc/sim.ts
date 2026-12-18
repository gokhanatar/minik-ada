import { CELL_U, type Npc, type NpcState, type NpcWant, type SaveRoot } from "@minik/schema";
import type { z } from "zod";
import {
  buildIslandNav,
  cellIx,
  cellXZ,
  components,
  DIAG_U,
  islandFootprints,
  isShore,
  nearestWalkable,
  octile,
  PathCache,
  refreshIslandNav,
  shoreCells,
  STEP_U,
  type Cell,
  type Footprint,
  type IslandNav,
  type Path,
} from "../../pathing";
import type { ContentLookup } from "../../ports";
import { rotY } from "../../shared/fixed";
import { hash32 } from "../../shared/rng";
import { buildingOf, defIdOf, instanceKey, npcDef } from "./model";

/**
 * NPC simulation (docs/20 §3.2–3.4, plan §3.6). Cheap model: NPC = schedule row + target +
 * state. Writes nothing to persistent state; position, path, target and reservation are not saved, they live in the
 * session's `session.sim` branch and never enter the journal (docs/46 §3.6).
 *
 * - A visible NPC (in the active set) walks with 4 Hz steps.
 * - An invisible NPC is not simulated; the moment it enters view its position is computed from the schedule clock.
 * - If time jumps, invisible ones are recomputed for the new time; visible ones do not teleport, they walk.
 * - At most `animatedMax` animated NPCs on screen (device tier: 3 / 6 / 8).
 */

type Want = z.infer<typeof NpcWant>;

export const SIM_TICK_MS = 250;
export const SLOTS = 8;
export const SLOT_MS = 5 * 60 * 1000;
/** Walking 1.2 cells/s = 19.2 U/s; computed in tenths of a U (integer). */
const WALK_DU_PER_S = 192;
export const ANIMATED_MAX = 8;
const WANDER_RADIUS = 6;
const LOOKAHEAD = 3;
const NEAREST_CANDIDATES = 3;

export type NpcSimState = "Traveling" | "AtPoint" | "Requesting" | "Asleep";

export interface SimClock {
  dayCount: number;
  cycleMs: number;
}

/** Visible cell rectangle (inclusive); visible chunks + their neighbors (plan §7.7). */
export interface ViewRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface NpcTargetPick {
  want: Want | "anchor";
  cell: [number, number];
  uid?: number;
  /** Sleep: the NPC goes in through the door and becomes invisible. */
  hidden: boolean;
}

export interface NpcActor {
  key: string;
  defId: string;
  /** World position (U), including a seeded +/-4 U offset. */
  x: number;
  z: number;
  cell: [number, number];
  state: NpcSimState;
  target: NpcTargetPick;
  animated: boolean;
  hasRequest: boolean;
  slot: number;
}

interface Runtime {
  key: string;
  defId: string;
  day: number;
  slot: number;
  target: NpcTargetPick;
  path: Path | null;
  /** Distance traveled along the path (tenths of a U). */
  traveled: number;
}

export interface NpcSim {
  readonly content: ContentLookup;
  readonly islandIx: number;
  nav: IslandNav | null;
  cache: PathCache | null;
  clock: SimClock | null;
  rootClock: SimClock | null;
  readonly actors: Map<string, Runtime>;
  readonly memo: Map<string, NpcTargetPick>;
  /** Memo key: grid version + object array + buildings branch (compared by identity). */
  memoOf: readonly unknown[];
  /** Derived values tied to the grid version: shore cells and the Arrival Point. */
  derived: { version: number; shore: number[]; arrival: [number, number] } | null;
}

export interface SimFrame {
  view?: ViewRect;
  /** Camera focus (cell); animation priority by proximity. */
  focus?: Cell;
  animatedMax?: number;
  /** If given, this is the clock; otherwise it starts from the clock in the root and advances by `dtSteps`. */
  clock?: SimClock;
}

export function createNpcSim(content: ContentLookup, islandIx = 0): NpcSim {
  return { content, islandIx, nav: null, cache: null, clock: null, rootClock: null, actors: new Map(), memo: new Map(), memoOf: [], derived: null };
}

export const slotOf = (cycleMs: number): number => Math.min(SLOTS - 1, Math.max(0, Math.floor(cycleMs / SLOT_MS)));

function strHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h >>> 0;
}

interface Inst {
  key: string;
  defId: string;
  def: Npc;
  entry: NpcState;
  anchor: [number, number];
  home: [number, number] | null;
}

interface World {
  root: SaveRoot;
  sim: NpcSim;
  nav: IslandNav;
  cache: PathCache;
  fps: Footprint[];
  comp: Int32Array;
  shore: number[];
  arrival: [number, number];
}

function ensureNav(root: SaveRoot, sim: NpcSim): number[] {
  if (!sim.nav) {
    sim.nav = buildIslandNav(root, sim.content, { islandIx: sim.islandIx });
    sim.cache = new PathCache(sim.nav.grid);
    return [];
  }
  return refreshIslandNav(sim.nav, root, sim.content);
}

function arrivalCell(root: SaveRoot, nav: IslandNav): [number, number] {
  const g = nav.grid;
  const a = (root.islands[nav.islandIx] as { arrival?: { cx?: unknown; cz?: unknown } } | undefined)?.arrival;
  if (a && typeof a.cx === "number" && typeof a.cz === "number") {
    const i = nearestWalkable(g, [a.cx, a.cz]);
    if (i >= 0) return cellXZ(g, i);
  }
  // If there is no Arrival Point data: the shore cell nearest the middle of the south shore (docs/08 §3.6).
  let best = -1;
  let bestKey: [number, number, number] = [Infinity, Infinity, Infinity];
  for (let i = 0; i < g.cost.length; i++) {
    if (!isShore(nav, i)) continue;
    const [cx, cz] = cellXZ(g, i);
    const key: [number, number, number] = [-cz, Math.abs(cx), cx];
    if (key[0] < bestKey[0] || (key[0] === bestKey[0] && (key[1] < bestKey[1] || (key[1] === bestKey[1] && key[2] < bestKey[2])))) {
      best = i;
      bestKey = key;
    }
  }
  return best >= 0 ? cellXZ(g, best) : [0, 0];
}

/** Walkable cell around the footprint nearest the anchor ("next to the object" if there is no interaction point). */
function approachCell(w: World, fp: Footprint, anchor: Cell): number {
  const g = w.nav.grid;
  const own = new Set(fp.cells.map(([x, z]) => cellIx(g, x, z)));
  const ac = w.comp[cellIx(g, anchor[0], anchor[1])] ?? -1;
  let best = -1;
  let bestD = Infinity;
  for (const [cx, cz] of fp.cells) {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const i = cellIx(g, cx + dx, cz + dz);
        if (i < 0 || own.has(i) || g.cost[i] === 0) continue;
        if (ac >= 0 && w.comp[i] !== ac) continue;
        const [x, z] = cellXZ(g, i);
        const d = octile(x, z, anchor[0], anchor[1]);
        if (d < bestD || (d === bestD && i < best)) {
          best = i;
          bestD = d;
        }
      }
    }
  }
  return best;
}

function homeCell(w: World, def: Npc, anchorFallback: [number, number]): [number, number] | null {
  const b = buildingOf(w.root, def.home);
  if (b.uid === undefined) return null;
  const fp = w.fps.find((f) => f.uid === b.uid);
  if (!fp) return null;
  if (fp.sp.door) {
    const [rx, rz] = rotY(fp.sp.door.pos[0], fp.sp.door.pos[2], fp.tuple[5]);
    const i = nearestWalkable(w.nav.grid, [Math.floor((fp.tuple[2] + rx) / CELL_U), Math.floor((fp.tuple[4] + rz) / CELL_U)], 2);
    if (i >= 0) return cellXZ(w.nav.grid, i);
  }
  const i = approachCell(w, fp, anchorFallback);
  return i >= 0 ? cellXZ(w.nav.grid, i) : null;
}

function instances(w: World): Inst[] {
  const out: Inst[] = [];
  for (const e of w.root.npcs) {
    if (!e.met) continue;
    const defId = defIdOf(w.root, e);
    const def = npcDef(w.sim.content, defId);
    if (!def || !defId) continue;
    // The anchor record of a visitor definition is not a person on the island; visitors are `visit` records.
    if (def.kind === "visitor" && !e.visit) continue;
    const home = def.kind === "resident" ? homeCell(w, def, w.arrival) : null;
    out.push({ key: instanceKey(w.root, e), defId, def, entry: e, anchor: home ?? w.arrival, home });
  }
  return out;
}

function candidates(w: World, inst: Inst, want: Want, tag: string | undefined): Array<{ ix: number; uid?: number; hidden: boolean }> {
  const g = w.nav.grid;
  const out: Array<{ ix: number; uid?: number; hidden: boolean }> = [];
  if (want === "own_building" || want === "sleep") {
    if (inst.home) out.push({ ix: cellIx(g, inst.home[0], inst.home[1]), hidden: want === "sleep" });
    return out;
  }
  if (want === "view_water") {
    for (const i of w.shore) out.push({ ix: i, hidden: false });
    return out;
  }
  for (const fp of w.fps) {
    const ip = fp.sp.interactionPoints?.find((p) => p.kind === want && p.for.includes("npc"));
    if (ip) {
      const [rx, rz] = rotY(ip.pos[0], ip.pos[2], fp.tuple[5]);
      const i = nearestWalkable(g, [Math.floor((fp.tuple[2] + rx) / CELL_U), Math.floor((fp.tuple[4] + rz) / CELL_U)], 1);
      if (i >= 0) out.push({ ix: i, uid: fp.uid, hidden: false });
      continue;
    }
    if (!tag || !(w.sim.content.get<{ tags?: string[] }>(fp.ref)?.tags ?? []).includes(tag)) continue;
    const i = approachCell(w, fp, inst.anchor);
    if (i >= 0) out.push({ ix: i, uid: fp.uid, hidden: false });
  }
  return out;
}

function wander(w: World, inst: Inst, seed: number): number {
  const g = w.nav.grid;
  const a = inst.anchor;
  const ac = w.comp[cellIx(g, a[0], a[1])] ?? -1;
  const cells: number[] = [];
  for (let dz = -WANDER_RADIUS; dz <= WANDER_RADIUS; dz++) {
    for (let dx = -WANDER_RADIUS; dx <= WANDER_RADIUS; dx++) {
      const i = cellIx(g, a[0] + dx, a[1] + dz);
      if (i >= 0 && g.cost[i]! > 0 && (ac < 0 || w.comp[i] === ac)) cells.push(i);
    }
  }
  return cells.length ? cells[hash32(seed, 7) % cells.length]! : -1;
}

/**
 * Schedule target (docs/20 §3.3), deterministic: seed = hash(npc, day, slot). The tag is picked
 * by weight; candidates are reachable and free, one of the 3 candidates nearest the anchor is picked with the seed.
 * If there is no candidate, the next tag; if none at all, `wander`. Sorting is relative to the anchor
 * (home or Arrival Point) rather than the previous target: the computation stays non-recursive and O(1).
 */
function programTarget(w: World, inst: Inst, day: number, slot: number, reserved?: ReadonlyMap<number, string>): NpcTargetPick {
  const memoKey = `${inst.key}|${day}|${slot}`;
  if (!reserved) {
    const m = w.sim.memo.get(memoKey);
    if (m) return m;
  }
  const g = w.nav.grid;
  const row = inst.def.schedule.find((s) => s.slot === slot);
  const targets = row?.targets ?? [{ want: "wander" as const, w: 1 }];
  const seed = hash32(strHash(inst.key), day * SLOTS + slot);
  const total = targets.reduce((s, t) => s + t.w, 0);
  let r = seed % total;
  let first = 0;
  for (let i = 0; i < targets.length; i++) {
    r -= targets[i]!.w;
    if (r < 0) {
      first = i;
      break;
    }
  }
  const order = [first, ...targets.map((_, i) => i).filter((i) => i !== first).sort((a, b) => targets[b]!.w - targets[a]!.w || a - b)];
  const ac = w.comp[cellIx(g, inst.anchor[0], inst.anchor[1])] ?? -1;
  let pick: NpcTargetPick | null = null;
  for (const oi of order) {
    const t = targets[oi]!;
    if (t.want === "wander") {
      const i = wander(w, inst, seed);
      if (i >= 0) {
        pick = { want: "wander", cell: cellXZ(g, i), hidden: false };
        break;
      }
      continue;
    }
    const list = candidates(w, inst, t.want, "tag" in t ? t.tag : undefined).filter(
      (c) => c.ix >= 0 && g.cost[c.ix]! > 0 && (ac < 0 || w.comp[c.ix] === ac) && (!reserved || !reserved.has(c.ix) || reserved.get(c.ix) === inst.key),
    );
    if (!list.length) continue;
    const ranked = list
      .map((c) => {
        const [x, z] = cellXZ(g, c.ix);
        return { c, d: octile(x, z, inst.anchor[0], inst.anchor[1]) };
      })
      .sort((a, b) => a.d - b.d || a.c.ix - b.c.ix)
      .slice(0, NEAREST_CANDIDATES);
    const chosen = ranked[hash32(seed, 3) % ranked.length]!.c;
    pick = { want: t.want, cell: cellXZ(g, chosen.ix), hidden: chosen.hidden, ...(chosen.uid !== undefined ? { uid: chosen.uid } : {}) };
    break;
  }
  if (!pick) {
    const i = wander(w, inst, seed);
    pick = i >= 0 ? { want: "wander", cell: cellXZ(g, i), hidden: false } : { want: "anchor", cell: [inst.anchor[0], inst.anchor[1]], hidden: false };
  }
  if (!reserved) w.sim.memo.set(memoKey, pick);
  return pick;
}

const center = (c: number) => c * CELL_U + CELL_U / 2;

/** Point (U) and cell at distance `traveled` (tenths of a U) along the path. */
function pointAlong(path: Path, traveled: number): { x: number; z: number; cell: [number, number]; index: number } {
  let acc = 0;
  for (let i = 1; i < path.cells.length; i++) {
    const a = path.cells[i - 1]!;
    const b = path.cells[i]!;
    const seg = (a[0] !== b[0] && a[1] !== b[1] ? DIAG_U : STEP_U) * 10;
    if (traveled < acc + seg) {
      const t = traveled - acc;
      const x = center(a[0]) + Math.floor(((center(b[0]) - center(a[0])) * t) / seg);
      const z = center(a[1]) + Math.floor(((center(b[1]) - center(a[1])) * t) / seg);
      return { x, z, cell: 2 * t < seg ? [a[0], a[1]] : [b[0], b[1]], index: 2 * t < seg ? i - 1 : i };
    }
    acc += seg;
  }
  const last = path.cells[path.cells.length - 1]!;
  return { x: center(last[0]), z: center(last[1]), cell: [last[0], last[1]], index: path.cells.length - 1 };
}

function walkDistance(ms: number): number {
  return Math.floor((ms * WALK_DU_PER_S) / 1000);
}

function prevSlot(day: number, slot: number): [number, number] | null {
  if (slot > 0) return [day, slot - 1];
  return day > 0 ? [day - 1, SLOTS - 1] : null;
}

function runtimeAt(w: World, inst: Inst, clock: SimClock, reserved?: ReadonlyMap<number, string>): Runtime {
  const slot = slotOf(clock.cycleMs);
  const cur = programTarget(w, inst, clock.dayCount, slot, reserved);
  const ps = prevSlot(clock.dayCount, slot);
  const from = ps ? programTarget(w, inst, ps[0], ps[1]).cell : inst.anchor;
  const path = w.cache.find(from, cur.cell);
  const traveled = walkDistance(clock.cycleMs - slot * SLOT_MS);
  return { key: inst.key, defId: inst.defId, day: clock.dayCount, slot, target: cur, path, traveled };
}

function arrived(rt: Runtime): boolean {
  return !rt.path || rt.traveled >= rt.path.lengthU * 10;
}

function toActor(rt: Runtime, inst: Inst): NpcActor {
  const h = strHash(rt.key);
  const jx = (h % 9) - 4;
  const jz = ((h >>> 8) % 9) - 4;
  let x: number;
  let z: number;
  let cell: [number, number];
  let state: NpcSimState;
  if (arrived(rt)) {
    cell = [rt.target.cell[0], rt.target.cell[1]];
    x = center(cell[0]);
    z = center(cell[1]);
    state = rt.target.hidden ? "Asleep" : inst.entry.request ? "Requesting" : "AtPoint";
  } else {
    const p = pointAlong(rt.path!, rt.traveled);
    x = p.x;
    z = p.z;
    cell = p.cell;
    state = "Traveling";
  }
  return { key: rt.key, defId: rt.defId, x: x + jx, z: z + jz, cell, state, target: rt.target, animated: false, hasRequest: !!inst.entry.request, slot: rt.slot };
}

function inView(view: ViewRect | undefined, c: Cell): boolean {
  return !view || (c[0] >= view.x0 && c[0] <= view.x1 && c[1] >= view.z0 && c[1] <= view.z1);
}

/** Animation priority: request carriers first, then those near the focus, then by key. Sleepers do not count. */
export function prioritizeAnimated(actors: NpcActor[], focus: Cell | undefined, max: number): NpcActor[] {
  const f = focus ?? [0, 0];
  const d2 = (a: NpcActor) => (a.cell[0] - f[0]) ** 2 + (a.cell[1] - f[1]) ** 2;
  const order = actors
    .filter((a) => a.state !== "Asleep")
    .sort((a, b) => Number(b.hasRequest) - Number(a.hasRequest) || d2(a) - d2(b) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const on = new Set(order.slice(0, Math.max(0, max)).map((a) => a.key));
  return actors.map((a) => ({ ...a, animated: on.has(a.key) }));
}

function world(root: SaveRoot, sim: NpcSim): World {
  const nav = sim.nav!;
  const memoOf = [nav.grid.version, root.islands[sim.islandIx]?.objects, root.buildings];
  if (memoOf.some((v, i) => sim.memoOf[i] !== v)) {
    sim.memo.clear();
    sim.memoOf = memoOf;
  }
  if (!sim.derived || sim.derived.version !== nav.grid.version) {
    sim.derived = { version: nav.grid.version, shore: shoreCells(nav), arrival: arrivalCell(root, nav) };
  }
  return { root, sim, nav, cache: sim.cache!, fps: islandFootprints(root, sim.content, sim.islandIx), comp: components(nav.grid), shore: sim.derived.shore, arrival: sim.derived.arrival };
}

/** Position of a single NPC at the given time (`konumHesapla` for an NPC entering view). */
export function npcPoseAt(root: SaveRoot, sim: NpcSim, key: string, clock: SimClock): NpcActor | null {
  ensureNav(root, sim);
  const w = world(root, sim);
  const inst = instances(w).find((i) => i.key === key);
  if (!inst) return null;
  return toActor(runtimeAt(w, inst, clock), inst);
}

function advanceClock(root: SaveRoot, sim: NpcSim, dtSteps: number, frame: SimFrame): SimClock {
  if (frame.clock) return (sim.clock = { ...frame.clock });
  const rc = root.meta.clock;
  if (!sim.clock || !sim.rootClock || sim.rootClock.cycleMs !== rc.cycleMs || sim.rootClock.dayCount !== rc.dayCount) {
    // The clock in the root changed (time system, Sky Dial, sleep): sync to it.
    sim.rootClock = { cycleMs: rc.cycleMs, dayCount: rc.dayCount };
    sim.clock = { cycleMs: rc.cycleMs, dayCount: rc.dayCount };
  }
  let cycleMs = sim.clock.cycleMs + dtSteps * SIM_TICK_MS;
  let dayCount = sim.clock.dayCount;
  while (cycleMs >= SLOTS * SLOT_MS) {
    cycleMs -= SLOTS * SLOT_MS;
    dayCount++;
  }
  sim.clock = { cycleMs, dayCount };
  return sim.clock;
}

/**
 * Sim step: `dtSteps` x 250 ms. Does not change state; updates the `sim` object in the session and
 * returns the display positions of visible NPCs (in key order).
 */
export function npcSimulate(root: SaveRoot, sim: NpcSim, dtSteps: number, frame: SimFrame = {}): NpcActor[] {
  ensureNav(root, sim);
  const clock = advanceClock(root, sim, Math.max(0, dtSteps | 0), frame);
  const w = world(root, sim);
  const g = w.nav.grid;
  const slot = slotOf(clock.cycleMs);
  const step = walkDistance(Math.max(0, dtSteps | 0) * SIM_TICK_MS);
  const insts = instances(w);
  const live = new Set(insts.map((i) => i.key));
  for (const k of [...sim.actors.keys()]) if (!live.has(k)) sim.actors.delete(k);

  const reserved = new Map<number, string>();
  for (const rt of sim.actors.values()) reserved.set(cellIx(g, rt.target.cell[0], rt.target.cell[1]), rt.key);

  const out: NpcActor[] = [];
  for (const inst of insts) {
    let rt = sim.actors.get(inst.key);
    if (!rt) {
      // Invisible NPC: the position is computed from the schedule (memoized); if in view it joins the active
      // set and this time its target is picked according to reservations.
      const probe = runtimeAt(w, inst, clock);
      if (!inView(frame.view, toActor(probe, inst).cell)) continue;
      rt = reserved.size ? runtimeAt(w, inst, clock, reserved) : probe;
      sim.actors.set(inst.key, rt);
      reserved.set(cellIx(g, rt.target.cell[0], rt.target.cell[1]), rt.key);
    } else {
      const here = toActor(rt, inst).cell;
      const tgt = cellIx(g, rt.target.cell[0], rt.target.cell[1]);
      if (rt.day !== clock.dayCount || rt.slot !== slot || g.cost[tgt] === 0) {
        // The slot changed or the target was blocked (an object was placed): a visible NPC does not teleport, it walks
        // from where it is (it can also leave a blocked cell) to the new target.
        reserved.delete(tgt);
        const target = programTarget(w, inst, clock.dayCount, slot, reserved);
        rt = { ...rt, day: clock.dayCount, slot, target, path: w.cache.find(here, target.cell), traveled: 0 };
        reserved.set(cellIx(g, target.cell[0], target.cell[1]), rt.key);
      } else if (!arrived(rt)) {
        const p = pointAlong(rt.path!, rt.traveled);
        const ahead = rt.path!.ix.slice(p.index + 1, p.index + 1 + LOOKAHEAD);
        if (ahead.some((i) => g.cost[i] === 0)) {
          // One of the 3 cells ahead got blocked: request a new path, wait this step (puzzled look).
          rt = { ...rt, path: w.cache.find(here, rt.target.cell), traveled: 0 };
        } else {
          rt = { ...rt, traveled: rt.traveled + step };
        }
      }
      sim.actors.set(inst.key, rt);
    }
    const actor = toActor(rt, inst);
    if (!inView(frame.view, actor.cell)) {
      // Left the active set: simulation and reservation are dropped.
      sim.actors.delete(inst.key);
      continue;
    }
    out.push(actor);
  }
  out.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return prioritizeAnimated(out, frame.focus, frame.animatedMax ?? ANIMATED_MAX);
}
