import { drawing, flatMotion, MAGNET_DEFAULT, MAGNET_EASY, MOTION_ID as CORE_MOTION_ID, MOTION_KINDS, MOTION_PARAM, MOTION_TRIGGER, PART_FLAG, PLAN_SLOTS, savedPalettes, type FlatMotion, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import type { Creation, CreationPartTuple, SaveRoot } from "@minik/schema";
import * as E from "@minik/ui/editor";
import * as T from "@minik/ui/editor-tools";
import { kolayShelf, type EditorSession, type ShelfEntry } from "../editor/session";

/**
 * Pure logic of the Free and Master tools (docs/14 §3.3-3.10, docs/66 İP-11): no Babylon.
 * Every tool is a core command (editor undo stack); here there is only translation from intent to command,
 * the active target (multi-select / group / single part), the symmetry twin and view generation.
 * Nothing can be done "wrong": a rejected action silently reverts and `session.nudge` increments.
 */

type Cmd = { type: string; payload: unknown };
type Move = [number, number, number, number, number, number, number, number, number];

export const MOTION_ID: Readonly<Record<T.MotionKind, string>> = CORE_MOTION_ID;
export const MOTIONS: readonly T.MotionKind[] = MOTION_KINDS;
const AXIS_IX = { x: 2, y: 3, z: 4 } as const;
const CELL = 16;

interface HandleDef {
  id: string;
  kind: string;
  min: number;
  max: number;
  step: number;
  default: number;
}
interface PartLike {
  handles?: HandleDef[];
  colorChannels?: number;
  spatial?: { scaleClass?: string };
  free?: boolean;
}

// --- Pure helpers (tested) -------------------------------------------------------------

/** Mirror across the box center plane (docs/14 §3.4 Symmetry): position and yaw are mirrored. */
export function mirrorTuple(t: CreationPartTuple, axis: "x" | "z", box: readonly [number, number, number]): CreationPartTuple {
  const n: CreationPartTuple = [...t];
  if (axis === "x") {
    n[2] = box[0] - t[2];
    n[5] = (360 - t[5]) % 360;
  } else {
    n[4] = box[2] - t[4];
    n[5] = (540 - t[5]) % 360;
  }
  return n;
}

/** Whether the part lies on the plane (its twin is itself). */
export const onPlane = (t: CreationPartTuple, axis: "x" | "z", box: readonly [number, number, number]): boolean =>
  axis === "x" ? Math.abs(t[2] * 2 - box[0]) < CELL / 2 : Math.abs(t[4] * 2 - box[2]) < CELL / 2;

/** Rotates the position by `deg` degrees around (cx, cz) (rounds to integers). */
export function rotateAround(x: number, z: number, cx: number, cz: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const dx = x - cx;
  const dz = z - cz;
  return [Math.round(cx + dx * c + dz * s), Math.round(cz - dx * s + dz * c)];
}

const norm360 = (a: number): number => ((a % 360) + 360) % 360;

/** Scale step: FREE per axis 1..12, LIMITED uniform 3..6, FIXED unchanged. */
export function scaleStep(cls: string | null, s: readonly [number, number, number], axis: T.ScaleAxis, dir: 1 | -1): [number, number, number] | null {
  if (cls === "FIXED" || cls === null) return null;
  if (cls === "LIMITED") {
    const v = s[0] + dir;
    return v < 3 || v > 6 ? null : [v, v, v];
  }
  const out: [number, number, number] = [s[0], s[1], s[2]];
  const ix = axis === "all" ? [0, 1, 2] : [axis === "x" ? 0 : axis === "y" ? 1 : 2];
  let changed = false;
  for (const i of ix) {
    const v = Math.max(1, Math.min(12, out[i]! + dir));
    if (v !== out[i]) changed = true;
    out[i] = v;
  }
  return changed ? out : null;
}

/** Parts shown on the shelf per tier: Easy 16 preset sizes, Free/Master all unlocked parts (sorted by family). */
export function fullShelf(content: Pick<ContentDb, "get" | "withPrefix">, root?: SaveRoot): ShelfEntry[] {
  const out: ShelfEntry[] = [];
  for (const ref of content.withPrefix("part")) {
    const def = content.get<PartLike & { nameKey?: string; recipe?: string }>(ref);
    if (!def) continue;
    // Unlocked part: free ones or special parts whose recipe is learned (building in the editor is free; the cost applies when placed on the island).
    if (def.free !== true) {
      const ix = root && def.recipe ? root.idTable.indexOf(def.recipe) : -1;
      if (ix < 0 || !root!.inventory.recipes.includes(ix)) continue;
    }
    out.push({ key: ref, ref, nameKey: def.nameKey ?? ref, scale: [4, 4, 4] });
  }
  return out;
}

export function magnetOf(tier: T.Tier) {
  return tier === "easy" ? MAGNET_EASY : tier === "free" ? MAGNET_DEFAULT : { ...MAGNET_DEFAULT, angle: 15 as const };
}

// --- Session --------------------------------------------------------------------------

export interface ToolsDeps {
  store: Store;
  content: ContentDb;
  session: EditorSession;
  /** Open another creation in the editor (the current one closes). */
  reopen: (creation: number) => void;
  /** Open the Drawing Board (selected part). */
  openBoard: (pid: number) => void;
  log?: (ev: string, data: Record<string, string | number | boolean>) => void;
}

export class EditorTools {
  tier: T.Tier;
  step = 16;
  yawStep = 90;
  scaleAxis: T.ScaleAxis = "all";
  multiMode = false;
  readonly multi = new Set<number>();
  channel = 0;
  dropper = false;
  mine: number[] = [];
  sym: "off" | "x" | "z" = "off";
  cut = 100;
  private lastSel: number | null = null;
  private known = new Set<number>();
  private busy = false;

  constructor(private readonly d: ToolsDeps) {
    this.tier = this.d.store.getRoot().player.tier;
    this.applyTier(this.tier);
  }

  private get root(): SaveRoot {
    return this.d.store.getRoot();
  }
  private get s(): EditorSession {
    return this.d.session;
  }
  creation(): Creation {
    return this.s.creation();
  }
  geoms() {
    return this.s.geoms();
  }
  private box(): [number, number, number] {
    const b = this.creation().box;
    return [b[0], b[1], b[2]];
  }
  private tuple(pid: number): CreationPartTuple | undefined {
    return this.creation().parts.find((t) => t[0] === pid);
  }
  private refOf(t: CreationPartTuple): string | null {
    return t[1] >= 0 ? (this.root.idTable[t[1]] ?? null) : null;
  }
  private defOf(t: CreationPartTuple): PartLike | undefined {
    const ref = this.refOf(t);
    return ref ? this.d.content.get<PartLike>(ref) : undefined;
  }

  // --- Tier ---------------------------------------------------------------------

  /** Applies the tier to the session: magnet, drop-to-ground, shelf. Switching back to Easy changes no parts (docs/14 §3.3). */
  applyTier(tier: T.Tier): void {
    this.tier = tier;
    this.s.magnet = magnetOf(tier);
    this.s.groundNew = tier === "easy";
    const shelf = tier === "easy" ? kolayShelf(this.d.content) : fullShelf(this.d.content, this.root);
    this.s.shelf.splice(0, this.s.shelf.length, ...shelf);
    if (!T.STEPS[tier].includes(this.step)) this.step = T.STEPS[tier][T.STEPS[tier].length - 1]!;
    if (!T.YAW_STEPS[tier].includes(this.yawStep)) this.yawStep = 90;
    if (tier === "easy") {
      this.sym = "off";
      this.cut = 100;
      this.multiMode = false;
      this.multi.clear();
      this.dropper = false;
    } else if (tier !== "master") {
      this.sym = "off";
      this.cut = 100;
    }
    this.known = new Set(this.creation().parts.map((t) => t[0]));
  }

  // --- Target ----------------------------------------------------------------------

  /** Active target: the multi-selection, otherwise the selected part's group, otherwise the selected part. */
  targets(): number[] {
    const c = this.creation();
    if (this.multi.size > 0) return c.parts.filter((t) => this.multi.has(t[0])).map((t) => t[0]);
    const sel = this.s.selected;
    const t = sel !== null ? this.tuple(sel) : undefined;
    if (!t) return [];
    if (t[13] > 0) return c.parts.filter((x) => x[13] === t[13]).map((x) => x[0]);
    return [t[0]];
  }

  /** Whenever the editor view changes: in multi-select mode the tapped part enters/leaves the set. */
  observe(): void {
    const ids = new Set(this.creation().parts.map((t) => t[0]));
    for (const p of [...this.multi]) if (!ids.has(p)) this.multi.delete(p);
    const sel = this.s.selected;
    if (this.multiMode && sel !== null && sel !== this.lastSel) {
      if (this.multi.has(sel)) this.multi.delete(sel);
      else this.multi.add(sel);
    }
    if (this.dropper && sel !== null && sel !== this.lastSel) this.pickColor(sel);
    this.lastSel = sel;
  }

  // --- Command path -----------------------------------------------------------------

  private run(cmds: Cmd[], editorStack = true): boolean {
    if (cmds.length === 0) return false;
    const cmd = cmds.length === 1 ? cmds[0]! : { type: "core.batch", payload: { commands: cmds } };
    const r = this.d.store.dispatch(cmd);
    if (!r.ok) {
      this.d.log?.("tool_rejected", { type: cmds[0]!.type, code: r.code });
      this.s.nudge++;
      return false;
    }
    if (editorStack) this.s.edited();
    return true;
  }

  private moveOf(t: CreationPartTuple): Move {
    return [t[0], t[2], t[3], t[4], t[5], t[6], t[7], t[8], t[9]];
  }

  /** The part's twin when symmetry is on (same ref on the other side of the plane, mirrored position/yaw). */
  twinOf(t: CreationPartTuple): CreationPartTuple | undefined {
    if (this.sym === "off" || onPlane(t, this.sym, this.box())) return undefined;
    const m = mirrorTuple(t, this.sym, this.box());
    return this.creation().parts.find((q) => q[0] !== t[0] && q[1] === t[1] && q[2] === m[2] && q[3] === t[3] && q[4] === m[4] && q[5] === m[5]);
  }

  /** Applies a transform to the targets (and their symmetry twins): a single `transformParts`. */
  private edit(fn: (t: CreationPartTuple) => CreationPartTuple | null): boolean {
    const ids = this.targets();
    if (ids.length === 0) return false;
    const moves: Move[] = [];
    const seen = new Set<number>();
    for (const pid of ids) {
      const t = this.tuple(pid)!;
      const n = fn(t);
      if (!n) continue;
      moves.push(this.moveOf(n));
      seen.add(pid);
      const tw = this.twinOf(t);
      if (tw && !ids.includes(tw[0])) {
        const m = mirrorTuple(n, this.sym as "x" | "z", this.box());
        moves.push(this.moveOf([tw[0], tw[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], tw[10], tw[11], tw[12], tw[13], tw[14]]));
      }
    }
    if (moves.length === 0) {
      this.s.nudge++;
      return false;
    }
    return this.run([{ type: "creation.transformParts", payload: { creation: this.s.id, moves } }]);
  }

  // --- Position, rotation, scale -----------------------------------------------------

  setStep(n: number): void {
    if (T.STEPS[this.tier].includes(n)) this.step = n;
  }
  setYawStep(n: number): void {
    if (T.YAW_STEPS[this.tier].includes(n)) this.yawStep = n;
  }

  nudge(axis: T.Axis, dir: 1 | -1): boolean {
    const ix = AXIS_IX[axis];
    const d = this.step * dir;
    return this.edit((t) => {
      const n: CreationPartTuple = [...t];
      n[ix] = t[ix]! + d;
      if (axis === "y" && n[3] < 0) return null;
      return n;
    });
  }

  rotate(dir: 1 | -1): boolean {
    const ids = this.targets();
    const deg = this.yawStep * dir;
    let cx = 0;
    let cz = 0;
    if (ids.length > 1) {
      const ts = ids.map((p) => this.tuple(p)!);
      cx = Math.round(ts.reduce((a, t) => a + t[2], 0) / ts.length);
      cz = Math.round(ts.reduce((a, t) => a + t[4], 0) / ts.length);
    }
    return this.edit((t) => {
      const n: CreationPartTuple = [...t];
      n[5] = norm360(t[5] + deg);
      if (ids.length > 1) {
        const [x, z] = rotateAround(t[2], t[4], cx, cz, deg);
        n[2] = x;
        n[4] = z;
      }
      return n;
    });
  }

  setScaleAxis(a: T.ScaleAxis): void {
    this.scaleAxis = a;
  }

  /** Scale class of the single selected part (first part for multiple targets). */
  scaleClass(): "FREE" | "LIMITED" | "FIXED" | null {
    const id = this.targets()[0];
    const t = id !== undefined ? this.tuple(id) : undefined;
    const cls = t ? this.defOf(t)?.spatial?.scaleClass : undefined;
    return cls === "FREE" || cls === "LIMITED" || cls === "FIXED" ? cls : null;
  }

  scale(dir: 1 | -1): boolean {
    return this.edit((t) => {
      const cls = this.defOf(t)?.spatial?.scaleClass ?? null;
      const s = scaleStep(cls, [t[7], t[8], t[9]], this.scaleAxis, dir);
      if (!s) return null;
      const n: CreationPartTuple = [...t];
      n[7] = s[0];
      n[8] = s[1];
      n[9] = s[2];
      return n;
    });
  }

  // --- Duplicate, mirror, group ------------------------------------------------------

  duplicate(): boolean {
    const ids = this.targets();
    if (ids.length === 0) return false;
    const before = this.creation().nextPid;
    const offsets: Array<[number, number, number]> = [[CELL, 0, 0], [-CELL, 0, 0], [0, 0, CELL], [0, 0, -CELL], [CELL, 0, CELL], [-CELL, 0, -CELL]];
    for (const offset of offsets) {
      const r = this.d.store.dispatch({ type: "creation.duplicateParts", payload: { creation: this.s.id, pids: ids, offset } });
      if (r.ok) {
        this.s.edited();
        const made = this.creation().parts.filter((t) => t[0] >= before).map((t) => t[0]);
        if (made.length > 0) {
          this.s.select(made[0]!);
          this.lastSel = made[0]!;
          if (this.multi.size > 0) {
            this.multi.clear();
            for (const p of made) this.multi.add(p);
          }
        }
        return true;
      }
    }
    this.s.nudge++;
    return false;
  }

  /** Mirror: in place (yaw flipped, positions too in multi-select) or a mirrored copy across the box plane. */
  mirror(axis: "x" | "z", copy: boolean): boolean {
    const ids = this.targets();
    if (ids.length === 0) return false;
    if (!copy) {
      const r = this.d.store.dispatch({ type: "creation.mirrorParts", payload: { creation: this.s.id, pids: ids, axis, copy: false } });
      if (!r.ok) {
        this.s.nudge++;
        return false;
      }
      this.s.edited();
      return true;
    }
    const cmds: Cmd[] = [];
    for (const pid of ids) {
      const t = this.tuple(pid)!;
      if (onPlane(t, axis, this.box())) continue;
      cmds.push(this.addCmd(mirrorTuple(t, axis, this.box())));
    }
    return this.run(cmds);
  }

  private addCmd(n: CreationPartTuple): Cmd {
    const ref = this.refOf(n);
    const common = { creation: this.s.id, pos: [n[2], n[3], n[4]], yaw: n[5], tilt: n[6], scale: [n[7], n[8], n[9]], colors: [n[10], n[11], n[12]], group: n[13] };
    return { type: "creation.addPart", payload: n[1] < 0 ? { ...common, module: -n[1] } : { ...common, ref } };
  }

  setMulti(on: boolean): void {
    this.multiMode = on;
    const sel = this.s.selected;
    if (on && sel !== null) this.multi.add(sel);
    this.lastSel = sel;
  }
  clearMulti(): void {
    this.multi.clear();
    this.multiMode = false;
  }

  canGroup(): boolean {
    return this.multi.size >= 2;
  }
  groupOfSelected(): number {
    const sel = this.s.selected;
    return sel !== null ? (this.tuple(sel)?.[13] ?? 0) : 0;
  }
  group(): boolean {
    if (!this.canGroup()) return false;
    const ok = this.run([{ type: "creation.group", payload: { creation: this.s.id, pids: [...this.multi] } }]);
    if (ok) this.clearMulti();
    return ok;
  }
  ungroup(): boolean {
    const g = this.groupOfSelected();
    if (g === 0) return false;
    return this.run([{ type: "creation.ungroup", payload: { creation: this.s.id, group: g } }]);
  }

  // --- Color ----------------------------------------------------------------------------

  channelsOfSelected(): number {
    const id = this.targets()[0];
    const t = id !== undefined ? this.tuple(id) : undefined;
    return Math.max(1, Math.min(3, (t ? this.defOf(t)?.colorChannels : undefined) ?? 1));
  }

  paint(color: number): boolean {
    const ids = this.targets();
    if (ids.length === 0) {
      this.s.pendingColor = color;
      return true;
    }
    const set = new Set(ids);
    for (const pid of ids) {
      const tw = this.twinOf(this.tuple(pid)!);
      if (tw) set.add(tw[0]);
    }
    const ch = Math.min(this.channel, this.channelsOfSelected() - 1);
    const items = [...set].filter((p) => (this.tuple(p)?.[1] ?? -1) >= 0).map((p) => [p, ch, color]);
    if (items.length === 0) return false;
    const ok = this.run([{ type: "creation.setColor", payload: { creation: this.s.id, items } }]);
    if (ok) this.s.pendingColor = color;
    return ok;
  }

  setChannel(ch: number): void {
    this.channel = Math.max(0, Math.min(2, ch));
  }
  setDropper(on: boolean): void {
    this.dropper = on;
    this.lastSel = this.s.selected;
  }
  /** Eyedropper: the tapped part's color becomes the working color and enters the working palette. */
  pickColor(pid: number): void {
    const t = this.tuple(pid);
    if (!t) return;
    const color = t[10 + Math.min(this.channel, 2)]!;
    this.s.pendingColor = color;
    this.mineAdd(color);
    this.dropper = false;
  }
  mineAdd(color: number): void {
    if (this.mine.includes(color)) return;
    this.mine = [...this.mine, color].slice(-8);
  }
  mineRemove(i: number): void {
    this.mine = this.mine.filter((_, k) => k !== i);
  }
  savePalette(): boolean {
    if (this.mine.length === 0) return false;
    return this.run([{ type: "palette.save", payload: { colors: this.mine } }]);
  }
  loadPalette(i: number): void {
    const p = savedPalettes(this.root)[i];
    if (p) this.mine = [...p];
  }
  deletePalette(i: number): boolean {
    return this.run([{ type: "palette.delete", payload: { index: i } }]);
  }

  // --- Shape handles -------------------------------------------------------------------

  /** Handles and current values of the single selected part. */
  handleViews(): T.HandleView[] {
    const sel = this.s.selected;
    const t = sel !== null ? this.tuple(sel) : undefined;
    if (!t || this.targets().length !== 1) return [];
    const defs = this.defOf(t)?.handles ?? [];
    const cur = this.creation().partExtra[String(t[0])]?.handles ?? {};
    return defs.slice(0, 4).map((h) => {
      const v = cur[h.id] ?? h.default;
      return { id: h.id, kind: T.handleGlyph(h.kind), fill: T.fillOf(v, h.min, h.max), canDown: v - h.step >= h.min, canUp: v + h.step <= h.max };
    });
  }

  handle(id: string, dir: 1 | -1): boolean {
    const sel = this.s.selected;
    const t = sel !== null ? this.tuple(sel) : undefined;
    const h = t ? this.defOf(t)?.handles?.find((x) => x.id === id) : undefined;
    if (!t || !h) return false;
    const v = (this.creation().partExtra[String(t[0])]?.handles ?? {})[id] ?? h.default;
    const nv = Math.max(h.min, Math.min(h.max, v + dir * h.step));
    if (nv === v) {
      this.s.nudge++;
      return false;
    }
    const cmds: Cmd[] = [{ type: "creation.setHandle", payload: { creation: this.s.id, pid: t[0], handle: id, value: nv, addEdges: [], mode: "normal" } }];
    const tw = this.twinOf(t);
    if (tw) cmds.push({ type: "creation.setHandle", payload: { creation: this.s.id, pid: tw[0], handle: id, value: nv, addEdges: [], mode: "normal" } });
    return this.run(cmds);
  }

  // --- Animate -------------------------------------------------------------------------

  motionsOf(pid: number): T.MotionKind[] {
    const extra = this.creation().partExtra[String(pid)];
    const idt = this.root.idTable;
    return MOTIONS.filter((k) => extra?.behaviors?.some((b) => idt[b.defIx] === MOTION_ID[k]));
  }

  movingCount(): number {
    return this.creation().parts.filter((t) => (t[14] & PART_FLAG.moving) !== 0).length;
  }

  /** Motions attached to the part (speed and amplitude resolved); the preview and the view derive from this. */
  motionsFull(pid: number): FlatMotion[] {
    const extra = this.creation().partExtra[String(pid)];
    const idt = this.root.idTable;
    return (extra?.behaviors ?? []).flatMap((b) => {
      const m = flatMotion(idt[b.defIx] ?? "", b.trigger, b.params);
      return m ? [m] : [];
    });
  }

  /** Speed and amplitude of the selected part (1..3); null if there is no motion. */
  motionParams(pid: number): { speed: number; amp: number } | null {
    const m = this.motionsFull(pid)[0];
    return m ? { speed: m.speed, amp: m.amp } : null;
  }

  /** Attaches the behavior; if already attached, removes it. One motion per part: a new one replaces the old (speed/amplitude kept). */
  toggleMotion(kind: T.MotionKind): boolean {
    const ids = this.targets().filter((p) => (this.tuple(p)?.[1] ?? -1) >= 0);
    if (ids.length === 0) return false;
    const cmds: Cmd[] = [];
    for (const pid of ids) {
      const have = this.motionsOf(pid);
      if (have.includes(kind)) {
        cmds.push({ type: "creation.detachBehavior", payload: { creation: this.s.id, pid, behavior: MOTION_ID[kind] } });
        continue;
      }
      const keep = this.motionParams(pid);
      for (const other of have) cmds.push({ type: "creation.detachBehavior", payload: { creation: this.s.id, pid, behavior: MOTION_ID[other] } });
      cmds.push({ type: "creation.attachBehavior", payload: { creation: this.s.id, pid, behavior: MOTION_ID[kind], trigger: MOTION_TRIGGER[kind], params: keep ?? {} } });
    }
    return this.run(cmds);
  }

  /** Changes speed or amplitude by one step (1..3); reattaches the attached motion with the same kind. */
  setMotionParam(which: "speed" | "amp", dir: 1 | -1): boolean {
    const ids = this.targets().filter((p) => this.motionsFull(p).length > 0);
    if (ids.length === 0) return false;
    const cmds: Cmd[] = [];
    for (const pid of ids) {
      for (const m of this.motionsFull(pid)) {
        const v = Math.max(MOTION_PARAM.min, Math.min(MOTION_PARAM.max, m[which] + dir));
        if (v === m[which]) continue;
        cmds.push({ type: "creation.attachBehavior", payload: { creation: this.s.id, pid, behavior: MOTION_ID[m.kind], trigger: m.trigger, params: { speed: m.speed, amp: m.amp, [which]: v } } });
      }
    }
    if (cmds.length === 0) {
      this.s.nudge++;
      return false;
    }
    return this.run(cmds);
  }

  // --- Pattern -----------------------------------------------------------------------------

  patternOf(pid: number): T.PatternView | null {
    const p = this.creation().partExtra[String(pid)]?.pattern;
    return p ? { kind: p.kind, ch: p.ch, color: p.color, size: p.size, angle: p.angle } : null;
  }

  canPattern(): boolean {
    return this.targets().some((p) => (this.tuple(p)?.[1] ?? -1) >= 0);
  }

  /** Sets the pattern (null: removes it). On first choice, the second color becomes a tone distinct from the channel color. */
  setPattern(patch: Partial<T.PatternView> | null): boolean {
    const ids = this.targets().filter((p) => (this.tuple(p)?.[1] ?? -1) >= 0);
    if (ids.length === 0) return false;
    const cmds: Cmd[] = [];
    const add = (pid: number) => {
      const t = this.tuple(pid);
      if (!t) return;
      if (patch === null) {
        if (this.patternOf(pid)) cmds.push({ type: "creation.setPattern", payload: { creation: this.s.id, pid, pattern: null } });
        return;
      }
      const cur = this.patternOf(pid);
      const ch = Math.min(patch.ch ?? cur?.ch ?? 0, Math.max(0, (this.defOf(t)?.colorChannels ?? 1) - 1));
      const base = [t[10], t[11], t[12]][ch] ?? 0;
      const next: T.PatternView = { kind: patch.kind ?? cur?.kind ?? 1, ch, color: patch.color ?? cur?.color ?? (base + 24) % 48, size: patch.size ?? cur?.size ?? 2, angle: patch.angle ?? cur?.angle ?? 0 };
      if (cur && cur.kind === next.kind && cur.ch === next.ch && cur.color === next.color && cur.size === next.size && cur.angle === next.angle) return;
      cmds.push({ type: "creation.setPattern", payload: { creation: this.s.id, pid, pattern: next } });
    };
    for (const pid of ids) {
      add(pid);
      const tt = this.tuple(pid);
      const tw = tt ? this.twinOf(tt) : undefined;
      if (tw && !ids.includes(tw[0])) add(tw[0]);
    }
    if (cmds.length === 0) return false;
    return this.run(cmds);
  }

  /** Nudges one number in the selected part's pattern by one step. */
  patternStep(which: "size" | "angle" | "ch", dir: 1 | -1): boolean {
    const sel = this.s.selected;
    const cur = sel !== null ? this.patternOf(sel) : null;
    if (!cur) return false;
    const max = which === "size" ? 4 : which === "angle" ? 3 : Math.max(0, this.channelsOfSelected() - 1);
    const min = which === "size" ? 1 : 0;
    let v = cur[which] + dir;
    if (which === "angle") v = (v + 4) % 4;
    else v = Math.max(min, Math.min(max, v));
    if (v === cur[which]) {
      this.s.nudge++;
      return false;
    }
    return this.setPattern({ [which]: v });
  }

  // --- Picture -----------------------------------------------------------------------------

  printOf(pid: number): number | null {
    return this.creation().partExtra[String(pid)]?.drawingId ?? null;
  }
  printPixels(pid: number): Int16Array | null {
    const id = this.printOf(pid);
    const d = id !== null ? this.root.drawings.find((x) => x.id === id) : undefined;
    return d ? drawing.decodeDrawing(d.data) : null;
  }
  canPrint(): boolean {
    const sel = this.s.selected;
    const t = sel !== null ? this.tuple(sel) : undefined;
    return !!t && t[1] >= 0 && this.targets().length === 1;
  }
  openBoard(): void {
    const sel = this.s.selected;
    if (sel !== null && this.canPrint()) this.d.openBoard(sel);
  }
  removePrint(): boolean {
    const sel = this.s.selected;
    if (sel === null || this.printOf(sel) === null) return false;
    return this.run([{ type: "drawing.attach", payload: { drawing: null, target: { kind: "part", creation: this.s.id, pid: sel } } }]);
  }

  // --- Master -------------------------------------------------------------------------------

  setSym(m: "off" | "x" | "z"): void {
    this.sym = this.tier === "master" ? m : "off";
    this.known = new Set(this.creation().parts.map((t) => t[0]));
  }

  setCut(pct: number): void {
    this.cut = Math.max(0, Math.min(100, Math.round(pct)));
  }

  /** When symmetry is on, adds the twin of new parts added from the editor (twin = separate undo step). */
  onStore(): void {
    if (this.busy) return;
    const c = this.creation();
    if (this.sym === "off") {
      this.known = new Set(c.parts.map((t) => t[0]));
      return;
    }
    const fresh = c.parts.filter((t) => !this.known.has(t[0]));
    this.known = new Set(c.parts.map((t) => t[0]));
    if (fresh.length === 0) return;
    this.busy = true;
    try {
      const box = this.box();
      for (const t of fresh) {
        if (onPlane(t, this.sym, box) || this.twinOf(t)) continue;
        const before = this.creation().nextPid;
        const r = this.d.store.dispatch(this.addCmd(mirrorTuple(t, this.sym, box)));
        if (r.ok) {
          this.s.edited();
          this.known.add(before);
        } else this.d.log?.("sym_twin_rejected", { code: r.code });
      }
    } finally {
      this.busy = false;
    }
  }

  // --- Shelves ------------------------------------------------------------------------------

  planSlots(): number {
    return this.root.blueprints.length;
  }

  savePlan(): boolean {
    return this.run([{ type: "blueprint.save", payload: { creation: this.s.id } }], false);
  }

  deletePlan(id: number): boolean {
    return this.run([{ type: "blueprint.delete", payload: { blueprint: id } }], false);
  }

  /** Builds the blueprint as a new draft and opens it in the editor; the current draft stays as is. */
  buildPlan(id: number): boolean {
    const before = new Set(this.root.creations.map((c) => c.id));
    const r = this.d.store.dispatch({ type: "blueprint.build", payload: { blueprint: id, maxParts: this.creation().maxParts, tier: this.tier, target: "editor" } });
    if (!r.ok) {
      this.d.log?.("plan_build_rejected", { code: r.code });
      this.s.nudge++;
      return false;
    }
    const made = this.root.creations.find((c) => !before.has(c.id));
    if (!made) return false;
    this.d.reopen(made.id);
    return true;
  }

  openCreation(id: number): void {
    this.d.reopen(id);
  }

  /** Adds a finished creation as a module: at the first suitable free cell in the scene. */
  addModule(id: number): boolean {
    const c = this.creation();
    const geoms = this.s.geoms();
    const taken = new Set<string>();
    for (const g of geoms) for (let x = Math.floor(g.aabb[0] / CELL); x * CELL < g.aabb[3]; x++) for (let z = Math.floor(g.aabb[2] / CELL); z * CELL < g.aabb[5]; z++) taken.add(`${x},${z}`);
    const cells: Array<[number, number]> = [];
    for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) cells.push([x, z]);
    cells.sort((a, b) => (a[0] - 3.5) ** 2 + (a[1] - 3.5) ** 2 - ((b[0] - 3.5) ** 2 + (b[1] - 3.5) ** 2));
    for (const [x, z] of cells) {
      if (taken.has(`${x},${z}`)) continue;
      const r = this.d.store.dispatch({ type: "creation.addPart", payload: { creation: c.id, module: id, pos: [x * CELL + 8, 0, z * CELL + 8], yaw: 0 } });
      if (r.ok) {
        this.s.edited();
        return true;
      }
      if (r.code === "budget_full" || r.code === "flat_budget_full" || r.code.startsWith("module") || r.code === "moving_full") break;
    }
    this.d.log?.("module_rejected", { id });
    this.s.nudge++;
    return false;
  }

  // --- View --------------------------------------------------------------------------------

  private listItem(c: Creation): T.ListItem {
    const idt = this.root.idTable;
    const emblem = (c.emblem ?? []).map((ix) => E.pictOfEmblem(idt[ix] ?? "") ?? "").filter((x) => x !== "");
    return { id: c.id, thumbRef: `-${c.id}`, emblem };
  }

  view(): T.ToolsView {
    const root = this.root;
    const c = this.creation();
    const sel = this.s.selected;
    const st = sel !== null ? this.tuple(sel) : undefined;
    const ids = this.targets();
    const single = ids.length === 1;
    const g = this.groupOfSelected();
    const colors = st ? [st[10], st[11], st[12]] : [];
    const plans: T.ListItem[] = root.blueprints.map((b) => {
      const origin = b.origin as { kind: string; creation?: number };
      const src = origin.kind === "self" && origin.creation !== undefined ? root.creations.find((x) => x.id === origin.creation) : undefined;
      return src ? { ...this.listItem(src), id: b.id } : { id: b.id, thumbRef: "", emblem: [] };
    });
    const creations = root.creations.filter((x) => x.state === "finished" && x.id !== this.s.id && !x.parts.some((p) => p[1] === -this.s.id)).map((x) => this.listItem(x));
    return {
      tier: this.tier,
      targets: ids.length,
      single,
      multiMode: this.multiMode,
      multiCount: this.multi.size,
      canGroup: this.canGroup(),
      canUngroup: g > 0,
      step: this.step,
      yawStep: this.yawStep,
      scaleAxis: this.scaleAxis,
      scaleClass: this.scaleClass(),
      channels: this.channelsOfSelected(),
      channel: Math.min(this.channel, this.channelsOfSelected() - 1),
      colors,
      dropper: this.dropper,
      mine: this.mine,
      saved: savedPalettes(root),
      handles: this.handleViews(),
      motions: single && sel !== null ? this.motionsOf(sel) : [],
      motionSpeed: single && sel !== null ? (this.motionParams(sel)?.speed ?? 0) : 0,
      motionAmp: single && sel !== null ? (this.motionParams(sel)?.amp ?? 0) : 0,
      canPattern: this.canPattern(),
      pattern: single && sel !== null ? this.patternOf(sel) : null,
      movingCount: this.movingCount(),
      movingMax: 8,
      canPrint: this.canPrint(),
      print: single && sel !== null ? this.printPixels(sel) : null,
      sym: this.sym,
      cut: this.cut,
      plans,
      creations,
      planSlots: root.blueprints.length,
      planMax: PLAN_SLOTS,
      canSavePlan: c.parts.length > 0 && root.blueprints.length < PLAN_SLOTS,
    };
  }
}
