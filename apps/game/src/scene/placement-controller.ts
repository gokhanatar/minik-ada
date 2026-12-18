import {
  CONFIRMABLE,
  DEFAULT_LIMITS,
  economyBalance,
  footprintCells,
  islandIndex,
  spatialOf,
  validatePlacement,
  worldShape,
  type Command,
  type ContentLookup,
  type Store,
  type Transform,
  type ValidationResult,
} from "@minik/core";
import { directionYaw, LineBuilder, snapToGrid, snapYaw, wrapDeg, yawTicks, type GestureMachine, type Intent, type Point, type Target } from "@minik/input";
import {
  decodeCellKey,
  M_PER_U,
  MIN_PICK_SIZE,
  MIN_PICK_SIZE_EASY,
  pickObject,
  PICK_TOLERANCE,
  PICK_TOLERANCE_EASY,
  PoseProjector,
  targetFrom,
  targetsFromIndex,
  tupleTransform,
  uidLookup,
  type CameraRig,
  type ConflictMark,
  type GhostView,
  type LineGhostPiece,
  type LineGhostView,
  type ObjectsView,
  type SelectionView,
} from "@minik/render";
import type { IslandObjectTuple } from "@minik/schema";

/**
 * Island placement controller (docs/19 §3.3-3.5, docs/15 §3.4): turns gesture intents into selection,
 * ghosts and commands. An invalid candidate is never written to state; it stays as a ghost and
 * fixes are offered (plan §4.3). Every gesture is a single command (a single undo step, plan §4.10).
 *
 * Quick build tools (plan §13 items 12-13, docs/16 §3.5-3.7):
 * - Line mode: dragging a lineable ghost lays parts along the line; on release a single
 *   `core.batch`. For a linear family (fence) the mode is on by default and the parts face the direction.
 * - Rotate session: the ring handle, two-finger twist and the held rotate button drive the same
 *   preview (soft snap to the step, a haptic tick every 15 degrees); a single command on release.
 * - Repeat place: after confirming, the ghost stays in hand with the same object, one step further; every
 *   tap on the ground places one more. "Duplicate" follows the step of the last two placements.
 *
 * Exact API used by the UI layer: beginPlace, confirm, cancel, applyFix, rotate,
 * duplicate, raise, remove, select, onStatus, rotateBegin/rotateBy/rotateEnd/rotateHold,
 * setLineMode, setRepeat, setFaceDir, onAnchor.
 */

export interface PlacementStatusInfo {
  status: string;
  /** Reason codes (validator `reasons[].code` or the command rejection code). */
  reasons: string[];
  /** Single-tap fix kinds (order of `applyFix(index)`): nudgeToValid | dropToGround | rotate90. */
  fixes: string[];
  selected: number | null;
  /** Definition ID of the newly placed object (beginPlace / duplicate); null when moving. */
  placing: string | null;
  /** A lineable new object is in hand (the line mode button is visible). */
  lineable: boolean;
  lineMode: boolean;
  repeat: boolean;
  faceDir: boolean;
  /** The drawn line: parts to place (valid + enough materials) and the total. */
  line: { count: number; total: number } | null;
}

/** Screen anchor of the ring handle (CSS px): the object's base center and the ring radius. */
export interface PlacementAnchor {
  x: number;
  y: number;
  r: number;
}

export type HapticKind = "tick" | "pickup" | "place";

/** Above-finger offset of the dragged object (docs/19 §3.2), dp. */
export const FINGER_OFFSET = 48;
export const FINGER_OFFSET_EASY = 64;
const OFFSET_RAMP_MS = 120;
const TOP_EDGE = 96;
/** Speed of the held rotate button (degrees / s). */
const HOLD_DEG_PER_S = 120;
/** "Face direction": drag distance needed to update the direction (U). */
const FACE_MIN_U = 12;
const SIKKE = "cur.soft.sikke_01";

interface Drag {
  t0: number;
  at: Point;
  grabX: number;
  grabZ: number;
  before: Transform;
}

interface Ghost {
  kind: "new" | "move";
  ref: string;
  uid: number | null;
  t: Transform;
  result: ValidationResult;
  carry: boolean;
  drag: Drag | null;
  /** Codes of the last command rejection (e.g. insufficient materials). */
  rejected: string[];
}

interface LineEval {
  t: Transform;
  tone: "ok" | "bad" | "poor";
}

interface LineSession {
  builder: LineBuilder;
  ref: string;
  t0: number;
  at: Point;
  spacing: number;
  faces: boolean;
  pieces: LineEval[];
  cache: Map<string, { t: Transform; ok: boolean }>;
}

interface RotateSession {
  base: number;
  raw: number;
  before: Transform;
  /** The move ghost opened by the session for the selected object (on completion it becomes a command or is dropped). */
  created: boolean;
  hold: 0 | 1 | -1;
}

export interface PlacementControllerOptions {
  store: Store;
  content: ContentLookup;
  rig: CameraRig;
  objects: ObjectsView;
  ghost: GhostView;
  lineGhost?: LineGhostView | null;
  selection: SelectionView;
  machine: GestureMachine;
  easy: boolean;
  /** Live screen size (CSS px = dp). */
  viewport: () => { width: number; height: number };
  now?: () => number;
  haptic?: (kind: HapticKind) => void;
}

const copyT = (t: Transform): Transform => ({ pos: [t.pos[0], t.pos[1], t.pos[2]], yaw: t.yaw, scale: [t.scale[0], t.scale[1], t.scale[2]] });
const sameT = (a: Transform, b: Transform) => a.pos[0] === b.pos[0] && a.pos[1] === b.pos[1] && a.pos[2] === b.pos[2] && a.yaw === b.yaw;
const sameAnchor = (a: PlacementAnchor | null, b: PlacementAnchor | null) =>
  a === b || (!!a && !!b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.r - b.r) < 0.5);

interface LineDef {
  linear?: { kind: string; autoCorner: boolean; pieceLenU: number };
  line?: { spacingU: number };
  recipe?: string;
  free?: boolean;
}

export class PlacementController {
  private selected: number | null = null;
  private ghost: Ghost | null = null;
  private line: LineSession | null = null;
  private rot: RotateSession | null = null;
  private twistDeg = 0;
  private repeat = false;
  private faceDir = false;
  /** Line mode preference per definition; if absent, on for a linear family (fence). */
  private readonly lineModes = new Map<string, boolean>();
  /** Last new placement and the step between two placements of the same object (duplicate / repeat place). */
  private lastPlaced: { ref: string; x: number; z: number } | null = null;
  private lastStep: { ref: string; dx: number; dz: number } | null = null;
  private anchor: PlacementAnchor | null = null;
  private readonly listeners = new Set<(s: PlacementStatusInfo) => void>();
  private readonly anchorListeners = new Set<(a: PlacementAnchor | null) => void>();
  private readonly proj = new PoseProjector();
  private readonly unsub: () => void;
  private readonly now: () => number;
  private readonly snapU: number;

  constructor(private readonly o: PlacementControllerOptions) {
    this.now = o.now ?? (() => performance.now());
    this.snapU = o.easy ? 8 : 4;
    o.selection.onReleased = (uid) => {
      if (uid !== this.selected && uid !== this.movingUid()) o.objects.setHidden(uid, false);
    };
    this.unsub = o.store.subscribe(() => this.onState());
  }

  // ---------------------------------------------------------------- UI API

  /** New object from the catalog: a ghost in the middle of the screen; placed with the confirm button. */
  beginPlace(ref: string): void {
    // The root is passed in: the creation (`-<id>`) space is in the save, and a building is read with its real level.
    const sp = spatialOf(this.o.content, ref, undefined, this.o.store.getRoot());
    if (!sp) return;
    this.endLine();
    this.dropGhost();
    this.setSelected(null);
    const c = this.centerGround();
    const t: Transform = { pos: [c.x, 0, c.z], yaw: 0, scale: [4, 4, 4] };
    if (this.lineDef(ref)) {
      // A lineable object snaps to the grid: so line parts start aligned cell by cell.
      t.pos[0] = snapToGrid(c.x, sp.footprint.w);
      t.pos[2] = snapToGrid(c.z, sp.footprint.d);
    }
    this.ghost = { kind: "new", ref, uid: null, t, result: { status: "VALID", reasons: [], fixes: [] }, carry: false, drag: null, rejected: [] };
    this.validate(false);
    this.autoNudge();
    this.refresh();
  }

  /** Confirm the ghost (only VALID / WARNING / OVERLAPPING). */
  confirm(): void {
    const g = this.ghost;
    if (!g) return;
    this.validate(false);
    if (CONFIRMABLE.has(g.result.status)) this.commit();
    else this.refresh();
  }

  /** Drop the ghost (when moving, the object stays where it was); without a ghost, clear the selection. */
  cancel(): void {
    this.o.machine.cancelCarry();
    this.rot = null;
    this.endLine();
    if (this.ghost) this.dropGhost();
    else this.setSelected(null);
    this.refresh();
  }

  /** Apply the `fixes[index]` transform; when moving, it is written as a single command if valid (docs/15 §3.5). */
  applyFix(index: number): void {
    const g = this.ghost;
    const fix = g?.result.fixes[index];
    if (!g || !fix) return;
    g.t = copyT(fix.transform);
    g.drag = null;
    g.carry = false;
    this.validate(false);
    if (g.kind === "move" && CONFIRMABLE.has(g.result.status)) this.commit();
    else this.refresh();
  }

  /** Rotate (single tap): the definition's step rounded to 45; a single command on the selected object if valid. */
  rotate(dir: 1 | -1): void {
    if (this.rot) return;
    this.transformTarget((t, step) => ({ ...t, yaw: wrapDeg(t.yaw + dir * step) }));
  }

  /** Start a rotate session (ring handle, twist, long press). */
  rotateBegin(): boolean {
    if (this.rot || this.line) return !!this.rot;
    let created = false;
    if (!this.ghost) {
      if (this.selected === null) return false;
      this.startMove(this.selected, null, this.now(), false);
      created = true;
    }
    const g = this.ghost;
    if (!g) return false;
    g.drag = null;
    g.carry = false;
    this.rot = { base: g.t.yaw, raw: g.t.yaw, before: copyT(g.t), created, hold: 0 };
    this.refresh();
    return true;
  }

  /** Angle delta since the session started (degrees, clockwise +): preview, soft snap to the step. */
  rotateBy(deltaDeg: number): void {
    const r = this.rot;
    const g = this.ghost;
    if (!r || !g) return;
    const raw = r.base + deltaDeg;
    if (yawTicks(r.raw, raw) > 0) this.o.haptic?.("tick");
    r.raw = raw;
    const yaw = snapYaw(raw, spatialOf(this.o.content, g.ref)?.rotation.step ?? 90);
    if (yaw === g.t.yaw) return;
    g.t = { ...g.t, yaw };
    g.rejected = [];
    this.validate(true);
    this.refresh();
  }

  /** End the session: a single `island.moveObjects` (with yaw) on the selected object if valid. */
  rotateEnd(): void {
    const r = this.rot;
    const g = this.ghost;
    this.rot = null;
    if (!r || !g) return;
    this.validate(false);
    if (g.kind === "move") {
      if (sameT(g.t, r.before) && r.created) {
        this.dropGhost();
        this.refresh();
        return;
      }
      if (CONFIRMABLE.has(g.result.status)) {
        this.commit();
        return;
      }
    }
    this.refresh();
  }

  /** Second finger / cancel: the preview is reverted. */
  rotateCancel(): void {
    const r = this.rot;
    const g = this.ghost;
    this.rot = null;
    if (!r || !g) return;
    if (r.created) this.dropGhost();
    else {
      g.t = r.before;
      this.validate(false);
    }
    this.refresh();
  }

  /** Rotate button held: rotates continuously in the game loop (no timers); a single command on release. */
  rotateHold(dir: 1 | -1, active: boolean): void {
    if (active) {
      if (this.rotateBegin() && this.rot) this.rot.hold = dir;
    } else if (this.rot?.hold) this.rotateEnd();
  }

  /** Height (U). For a ground object y != 0 is FLOATING; the "drop to ground" fix is offered. */
  raise(dy: number): void {
    this.transformTarget((t) => ({ ...t, pos: [t.pos[0], Math.max(-64, Math.min(1023, t.pos[1] + Math.round(dy))), t.pos[2]] }));
  }

  /**
   * A copy of the selected object (or the ghost) appears as a ghost one step away. The step is the difference
   * between the last two placements of the same object (a fence/flower row continues); otherwise one footprint
   * in the object's own direction.
   */
  duplicate(): void {
    const src = this.ghost ? { ref: this.ghost.ref, t: this.ghost.t } : this.selectedRefT();
    if (!src) return;
    const sp = spatialOf(this.o.content, src.ref);
    if (!sp) return;
    this.endLine();
    this.dropGhost();
    this.setSelected(null);
    const t = copyT(src.t);
    const [dx, dz] = this.stepFor(src.ref, src.t.yaw, Math.max(16, sp.footprint.w * 16));
    t.pos[0] += dx;
    t.pos[2] += dz;
    t.pos[1] = 0;
    this.ghost = { kind: "new", ref: src.ref, uid: null, t, result: { status: "VALID", reasons: [], fixes: [] }, carry: false, drag: null, rejected: [] };
    this.validate(false);
    this.autoNudge();
    this.refresh();
  }

  /** Remove the selected object: "store" to inventory (material refund), "trash" to the Recycle Bin. */
  remove(mode: "store" | "trash"): void {
    if (this.ghost?.kind === "new") {
      this.cancel();
      return;
    }
    const uid = this.movingUid() ?? this.selected;
    if (uid === null) return;
    const res = this.o.store.dispatch({ type: "island.removeObjects", payload: { uids: [uid], mode } });
    if (!res.ok) {
      if (this.ghost) this.ghost.rejected = [res.code, ...res.reasons];
      this.refresh();
      return;
    }
    this.o.machine.cancelCarry();
    this.rot = null;
    this.ghost = null;
    this.selected = null;
    this.o.selection.hide(true);
    this.o.objects.setHidden(uid, false);
    this.refresh();
  }

  select(uid: number | null): void {
    this.endLine();
    this.rot = null;
    if (this.ghost) this.dropGhost();
    this.setSelected(uid);
    this.refresh();
  }

  /** Toggle line mode (while a lineable new object is in hand; remembered per definition). */
  setLineMode(on: boolean): void {
    const g = this.ghost;
    if (!g || !this.lineDef(g.ref)) return;
    this.lineModes.set(g.ref, on);
    this.refresh();
  }

  /** Repeat place mode: after confirming, the ghost stays in hand with the same object. */
  setRepeat(on: boolean): void {
    this.repeat = on;
    this.refresh();
  }

  /** "Face direction": the dragged object turns toward the drag direction (automatically when laying a linear family). */
  setFaceDir(on: boolean): void {
    this.faceDir = on;
    this.refresh();
  }

  onStatus(cb: (s: PlacementStatusInfo) => void): () => void {
    this.listeners.add(cb);
    cb(this.info());
    return () => this.listeners.delete(cb);
  }

  /** Screen anchor of the ring handle; updated per frame as the camera moves (notified on change). */
  onAnchor(cb: (a: PlacementAnchor | null) => void): () => void {
    this.anchorListeners.add(cb);
    cb(this.anchor);
    return () => this.anchorListeners.delete(cb);
  }

  // ---------------------------------------------------------------- input

  /** What is at the pointer-down point (docs/19 §3.4 priority order). */
  classify(p: Point): Target {
    this.syncProjector();
    const ray = this.proj.ray(p.x, p.y);
    const opts = this.pickOpts();
    const g = this.ghost;
    if (g) {
      const sp = spatialOf(this.o.content, g.ref);
      if (sp && pickObject(ray, [targetFrom(-1, worldShape(sp, g.t), sp, g.t)], opts, this.proj, p)) return "selected";
    }
    const uid = this.pickAt(p);
    if (uid === null) return "ground";
    if (!g && uid === this.selected) return "selected";
    return "object";
  }

  /** Process the intent; camera intents (and double-tap focus) are left to the caller. */
  handleIntent(i: Intent): boolean {
    const now = this.now();
    switch (i.type) {
      case "tap":
        return this.onTap(i.at, i.target, i.double);
      case "object.pickup": {
        if (this.carryPending !== null) {
          this.startMove(this.carryPending, null, now, true);
          this.carryPending = null;
          return true;
        }
        const uid = this.pickAt(i.at);
        if (uid === null || this.ghost) return true;
        this.setSelected(uid);
        this.startMove(uid, i.at, now, false);
        return true;
      }
      case "object.drag.begin": {
        const g = this.ghost;
        if (g && this.lineActive(g)) this.beginLine(i.at, now);
        else if (g) this.beginDrag(i.at, now);
        else if (this.selected !== null) this.startMove(this.selected, i.at, now, false);
        return true;
      }
      case "object.drag":
        if (this.line) this.extendLine(i.at, now);
        else if (this.ghost?.drag) this.dragTo(i.at, now);
        return true;
      case "object.drop": {
        if (this.line) {
          this.extendLine(i.at, now);
          this.commitLine();
          return true;
        }
        const g = this.ghost;
        if (!g) return true;
        if (g.carry) {
          const gp = this.ground(i.at);
          if (gp) this.setPos(gp.x, gp.z);
          g.carry = false;
        } else if (g.drag) {
          this.dragTo(i.at, now);
        }
        g.drag = null;
        this.finishDrop();
        return true;
      }
      case "object.drag.cancel": {
        if (this.line) {
          this.endLine();
          this.refresh();
          return true;
        }
        const g = this.ghost;
        if (!g) return true;
        if (g.kind === "move") {
          this.dropGhost();
        } else if (g.drag) {
          g.t = g.drag.before;
          g.drag = null;
          this.validate(false);
        }
        g.carry = false;
        this.refresh();
        return true;
      }
      case "object.rotate.begin":
        this.twistDeg = 0;
        this.rotateBegin();
        return true;
      case "object.rotate":
        this.twistDeg += (i.radians * 180) / Math.PI;
        this.rotateBy(this.twistDeg);
        return true;
      case "object.rotate.end":
        this.rotateEnd();
        return true;
      case "object.rotate.cancel":
        this.rotateCancel();
        return true;
      default:
        return false;
    }
  }

  private carryPending: number | null = null;

  private onTap(at: Point, target: Target, double: boolean): boolean {
    if (double) return false; // the first tap already selected; focusing is the camera's job
    const g = this.ghost;
    if (target === "object") {
      // While a ghost exists, taps on other objects are ignored (docs/19 §3.4).
      if (g) return true;
      const uid = this.pickAt(at);
      this.setSelected(uid);
      if (uid !== null && this.o.easy) this.beginCarry(at, uid);
      this.refresh();
      return true;
    }
    if (target === "selected") {
      if (!g && this.selected !== null && this.o.easy) this.beginCarry(at, this.selected);
      // Place in a row: tapping the ghost also places one.
      else if (g?.kind === "new" && this.repeat) this.confirm();
      return true;
    }
    // Ground: if there is a ghost, move it there (tap-to-drop); in repeat mode place directly. Otherwise release the selection.
    if (g) {
      const gp = this.ground(at);
      if (gp) this.setPos(gp.x, gp.z, this.lineDef(g.ref) !== null);
      if (g.kind === "new" && this.repeat) this.confirm();
      else this.finishDrop();
      return true;
    }
    this.setSelected(null);
    this.refresh();
    return true;
  }

  /** Tap-to-pick (docs/19 row 34): the object floats at the center of the screen, the next tap drops it. */
  private beginCarry(at: Point, uid: number): void {
    this.carryPending = uid;
    for (const i of this.o.machine.beginCarry(at)) this.handleIntent(i);
    this.carryPending = null;
  }

  // ---------------------------------------------------------------- array mode

  private lineDef(ref: string): { spacing: number; linear: boolean } | null {
    const d = this.o.content.get<LineDef>(ref);
    if (d?.linear) return { spacing: d.linear.pieceLenU, linear: true };
    if (d?.line) return { spacing: d.line.spacingU, linear: false };
    return null;
  }

  private lineActive(g: Ghost): boolean {
    if (g.kind !== "new") return false;
    const def = this.lineDef(g.ref);
    return !!def && (this.lineModes.get(g.ref) ?? def.linear);
  }

  private beginLine(at: Point, now: number): void {
    const g = this.ghost;
    const def = g ? this.lineDef(g.ref) : null;
    const sp = g ? spatialOf(this.o.content, g.ref) : undefined;
    if (!g || !def || !sp) return;
    const quarter = g.t.yaw % 180 !== 0;
    const sx = snapToGrid(g.t.pos[0], quarter ? sp.footprint.d : sp.footprint.w);
    const sz = snapToGrid(g.t.pos[2], quarter ? sp.footprint.w : sp.footprint.d);
    // The spacing cannot be shorter than the footprint; a diagonal leg only for definitions with a step of 45 or less.
    const spacing = Math.max(def.spacing, sp.footprint.w * 16, sp.footprint.d * 16);
    this.line = {
      builder: new LineBuilder({ x: sx, z: sz }, { spacing, diagonal: sp.rotation.step <= 45, max: DEFAULT_LIMITS.batchMax }),
      ref: g.ref,
      t0: now,
      at,
      spacing,
      faces: def.linear || this.faceDir,
      pieces: [],
      cache: new Map(),
    };
    g.drag = null;
    this.o.haptic?.("pickup");
    this.evalLine(this.line.builder.pieces().map((p) => ({ x: p.x, z: p.z, yaw: p.yaw })));
    this.refresh();
  }

  private extendLine(at: Point, now: number): void {
    const l = this.line;
    if (!l) return;
    l.at = at;
    const gp = this.ground(this.offsetPoint(at, now - l.t0));
    if (!gp) return;
    const before = l.pieces.length;
    this.evalLine(l.builder.update({ x: gp.x * 16, z: gp.z * 16 }));
    if (l.pieces.length > before) this.o.haptic?.("tick");
    this.refresh();
  }

  /** Each part is validated separately; invalid ones are skipped, those lacking materials/budget stay faded. */
  private evalLine(list: ReadonlyArray<{ x: number; z: number; yaw: number | null }>): void {
    const l = this.line;
    const g = this.ghost;
    if (!l || !g) return;
    const root = this.o.store.getRoot();
    const step = spatialOf(this.o.content, l.ref)?.rotation.step ?? 90;
    let budget = this.affordable(l.ref);
    l.pieces = list.map((p) => {
      const yaw = l.faces && p.yaw !== null && p.yaw % step === 0 ? p.yaw : g.t.yaw;
      const key = `${p.x},${p.z},${yaw}`;
      let v = l.cache.get(key);
      if (!v) {
        let t: Transform = { pos: [p.x, g.t.pos[1], p.z], yaw, scale: [g.t.scale[0], g.t.scale[1], g.t.scale[2]] };
        let r = validatePlacement(root, this.o.content, { ref: l.ref, transform: t }, { fast: true });
        // On raised ground the part drops to that level (same cell height, docs/17).
        const drop = CONFIRMABLE.has(r.status) ? undefined : r.fixes.find((f) => f.kind === "dropToGround");
        if (drop) {
          t = { ...t, pos: [t.pos[0], drop.transform.pos[1], t.pos[2]] };
          r = validatePlacement(root, this.o.content, { ref: l.ref, transform: t }, { fast: true });
        }
        v = { t, ok: CONFIRMABLE.has(r.status) };
        l.cache.set(key, v);
      }
      if (!v.ok) return { t: v.t, tone: "bad" as const };
      if (budget <= 0) return { t: v.t, tone: "poor" as const };
      budget--;
      return { t: v.t, tone: "ok" as const };
    });
  }

  /** Release: valid parts with enough materials go into a single `core.batch` (a single undo step). */
  private commitLine(): void {
    const l = this.line;
    const g = this.ghost;
    if (!l || !g) return;
    const put = l.pieces.filter((p) => p.tone === "ok");
    this.endLine();
    if (put.length === 0) {
      this.refresh();
      return;
    }
    const cmds: Command[] = put.map((p) => ({ type: "island.placeObject", payload: { ref: g.ref, pos: p.t.pos, yaw: p.t.yaw, scale: p.t.scale } }));
    const res = this.o.store.dispatch(cmds.length === 1 ? cmds[0]! : { type: "core.batch", payload: { commands: cmds } });
    if (!res.ok) {
      g.rejected = [res.code, ...res.reasons];
      this.refresh();
      return;
    }
    this.o.haptic?.("place");
    // The ghost stays in hand: one step past the last part, in the last direction (the line continues where it left off).
    const last = put[put.length - 1]!.t;
    const prev = put.length > 1 ? put[put.length - 2]!.t : null;
    let dx = prev ? last.pos[0] - prev.pos[0] : 0;
    let dz = prev ? last.pos[2] - prev.pos[2] : 0;
    if (dx === 0 && dz === 0) [dx, dz] = this.stepFor(g.ref, last.yaw, l.spacing);
    this.lastPlaced = { ref: g.ref, x: last.pos[0], z: last.pos[2] };
    this.lastStep = { ref: g.ref, dx, dz };
    g.t = { ...copyT(last), pos: [last.pos[0] + dx, last.pos[1], last.pos[2] + dz] };
    g.rejected = [];
    this.validate(false);
    this.refresh();
  }

  private endLine(): void {
    if (!this.line) return;
    this.line = null;
    this.o.lineGhost?.hide();
  }

  /** How many can be placed with the current balance (ready copies + recipe + Detail Points budget). */
  private affordable(ref: string): number {
    const root = this.o.store.getRoot();
    const c = this.o.content;
    const def = c.get<LineDef>(ref);
    let k = Number.POSITIVE_INFINITY;
    if (def && !def.free && def.recipe) {
      const rcp = c.get<{ inputs: { id: string; n: number }[]; coin?: number }>(def.recipe);
      for (const i of rcp?.inputs ?? []) k = Math.min(k, Math.floor(economyBalance(root, i.id) / i.n));
      if (rcp?.coin) k = Math.min(k, Math.floor(economyBalance(root, SIKKE) / rcp.coin));
      const ix = root.idTable.indexOf(ref);
      if (ix >= 0) k += root.inventory.copies?.[String(ix)] ?? 0;
    }
    const isl = root.islands[0];
    const cost = spatialOf(c, ref)?.cost ?? 1;
    if (isl) k = Math.min(k, Math.floor((isl.detail.cap - isl.detail.used) / cost));
    return Math.max(0, k);
  }

  /** One step: the same object's last step, otherwise `len` in the yaw direction (local +x -> (cos, -sin)). */
  private stepFor(ref: string, yaw: number, len: number): [number, number] {
    if (this.lastStep?.ref === ref) return [this.lastStep.dx, this.lastStep.dz];
    const r = (yaw * Math.PI) / 180;
    return [Math.round(Math.cos(r) * len), Math.round(-Math.sin(r) * len)];
  }

  // ---------------------------------------------------------------- ghost

  private startMove(uid: number, at: Point | null, now: number, carry: boolean): void {
    const tuple = this.tuple(uid);
    const ref = tuple ? this.o.store.getRoot().idTable[tuple[1]] : undefined;
    if (!tuple || !ref) return;
    this.selected = uid;
    const t = tupleTransform(tuple);
    this.ghost = {
      kind: "move",
      ref,
      uid,
      t: { pos: [t.pos[0], t.pos[1], t.pos[2]], yaw: t.yaw, scale: [t.scale[0], t.scale[1], t.scale[2]] },
      result: { status: "VALID", reasons: [], fixes: [] },
      carry,
      drag: null,
      rejected: [],
    };
    if (at) this.beginDrag(at, now);
    this.validate(true);
    this.refresh();
  }

  private beginDrag(at: Point, now: number): void {
    const g = this.ghost;
    if (!g) return;
    const gp = this.ground(at);
    g.carry = false;
    g.drag = {
      t0: now,
      at,
      grabX: gp ? g.t.pos[0] / 16 - gp.x : 0,
      grabZ: gp ? g.t.pos[2] / 16 - gp.z : 0,
      before: copyT(g.t),
    };
  }

  /** The ray comes from the offset point, not the finger; the offset ramps in over 120 ms and fades at the top edge (docs/19 §3.5). */
  private offsetPoint(at: Point, elapsed: number): Point {
    const full = this.o.easy ? FINGER_OFFSET_EASY : FINGER_OFFSET;
    const off = full * Math.min(1, elapsed / OFFSET_RAMP_MS) * Math.max(0, Math.min(1, at.y / TOP_EDGE));
    return { x: at.x, y: at.y - off };
  }

  private dragTo(at: Point, now: number): void {
    const g = this.ghost;
    const d = g?.drag;
    if (!g || !d) return;
    d.at = at;
    const gp = this.ground(this.offsetPoint(at, now - d.t0));
    if (!gp) return;
    let turned = false;
    if (this.faceDir) {
      // Face direction: the object turns toward the drag direction (snaps to the step; unchanged by short jitters).
      const vx = (gp.x + d.grabX) * 16 - d.before.pos[0];
      const vz = (gp.z + d.grabZ) * 16 - d.before.pos[2];
      if (Math.hypot(vx, vz) >= FACE_MIN_U) {
        const yaw = snapYaw(directionYaw(vx, vz), spatialOf(this.o.content, g.ref)?.rotation.step ?? 90);
        if (yaw !== g.t.yaw) {
          g.t = { ...g.t, yaw };
          turned = true;
        }
      }
    }
    if (!this.setPos(gp.x + d.grabX, gp.z + d.grabZ) && turned) {
      this.validate(true);
      this.refresh();
    }
  }

  /** Snap the position (m) to the grid; if the quantized transform changed, validate quickly (docs/15 §3.4.3). */
  private setPos(xm: number, zm: number, cellSnap = false): boolean {
    const g = this.ghost;
    if (!g) return false;
    const sp = cellSnap ? spatialOf(this.o.content, g.ref) : undefined;
    const q = (m: number) => Math.round((m * 16) / this.snapU) * this.snapU;
    const quarter = g.t.yaw % 180 !== 0;
    const x = sp ? snapToGrid(xm * 16, quarter ? sp.footprint.d : sp.footprint.w) : q(xm);
    const z = sp ? snapToGrid(zm * 16, quarter ? sp.footprint.w : sp.footprint.d) : q(zm);
    const next: Transform = { ...g.t, pos: [x, g.t.pos[1], z] };
    if (sameT(next, g.t)) return false;
    g.t = next;
    g.rejected = [];
    this.validate(true);
    this.refresh();
    return true;
  }

  private finishDrop(): void {
    const g = this.ghost;
    if (!g) return;
    this.validate(false);
    // A valid move is written directly; a new object from the catalog requires confirmation (docs/19 §3.5).
    if (g.kind === "move" && CONFIRMABLE.has(g.result.status)) this.commit();
    else this.refresh();
  }

  private commit(): void {
    const g = this.ghost;
    if (!g) return;
    const s = this.o.store;
    if (g.kind === "new") {
      const res = s.dispatch(this.placeCommand(g));
      if (!res.ok) {
        g.rejected = [res.code, ...res.reasons];
        this.refresh();
        return;
      }
      this.o.haptic?.("place");
      const lp = this.lastPlaced;
      if (lp?.ref === g.ref) {
        const dx = g.t.pos[0] - lp.x;
        const dz = g.t.pos[2] - lp.z;
        if ((dx !== 0 || dz !== 0) && Math.abs(dx) <= 64 && Math.abs(dz) <= 64) this.lastStep = { ref: g.ref, dx, dz };
      }
      this.lastPlaced = { ref: g.ref, x: g.t.pos[0], z: g.t.pos[2] };
      if (this.repeat || this.lineActive(g)) {
        // Repeat place: the ghost of the same object stays in hand one step away, in the last direction.
        const sp = spatialOf(this.o.content, g.ref);
        const [dx, dz] = this.stepFor(g.ref, g.t.yaw, Math.max(16, (sp?.footprint.w ?? 1) * 16));
        g.t = { ...copyT(g.t), pos: [g.t.pos[0] + dx, g.t.pos[1], g.t.pos[2] + dz] };
        g.rejected = [];
        this.validate(false);
        this.refresh();
        return;
      }
      const ev = res.events.find((e) => e.type === "island.objectPlaced");
      this.ghost = null;
      this.setSelected((ev?.data as { uid?: number } | undefined)?.uid ?? null);
    } else if (g.uid !== null) {
      const tuple = this.tuple(g.uid);
      if (tuple && sameT(tupleTransform(tuple) as Transform, g.t)) {
        this.ghost = null;
      } else {
        const res = s.dispatch({ type: "island.moveObjects", payload: { moves: [[g.uid, g.t.pos[0], g.t.pos[1], g.t.pos[2], g.t.yaw]] } });
        if (!res.ok) {
          g.rejected = [res.code, ...res.reasons];
          this.refresh();
          return;
        }
        this.ghost = null;
      }
    }
    this.o.machine.cancelCarry();
    this.refresh();
  }

  /**
   * The confirm command for a new ghost, by ref prefix: an unbuilt building (`bld.*`) -> `building.build`
   * (cost + island object are derived); a stored building, decor and creation (`-<id>`) -> `island.placeObject`.
   */
  private placeCommand(g: Ghost): Command {
    if (g.ref.startsWith("bld.")) {
      const root = this.o.store.getRoot();
      const ix = root.idTable.indexOf(g.ref);
      if (ix < 0 || !root.buildings.some((b) => b.defIx === ix)) return { type: "building.build", payload: { id: g.ref, pos: g.t.pos, yaw: g.t.yaw } };
    }
    return { type: "island.placeObject", payload: { ref: g.ref, pos: g.t.pos, yaw: g.t.yaw, scale: g.t.scale } };
  }

  /** Remove the ghost; if the moved object is not selected, it reappears in its chunk. */
  private dropGhost(): void {
    const g = this.ghost;
    if (!g) return;
    this.ghost = null;
    if (g.kind === "move" && g.uid !== null && g.uid !== this.selected) this.o.objects.setHidden(g.uid, false);
  }

  /** Rotate/raise: applied to the ghost or the selected object; a single command on the selected object if valid. */
  private transformTarget(fn: (t: Transform, step: number) => Transform): void {
    const g = this.ghost;
    if (g) {
      g.t = fn(g.t, this.rotStep(g.ref));
      g.rejected = [];
      this.validate(false);
      this.refresh();
      return;
    }
    const sel = this.selectedRefT();
    if (!sel || this.selected === null) return;
    const t = fn(copyT(sel.t), this.rotStep(sel.ref));
    const v = validatePlacement(this.o.store.getRoot(), this.o.content, { ref: sel.ref, transform: t, movingUids: [this.selected] });
    if (CONFIRMABLE.has(v.status)) {
      const res = this.o.store.dispatch({ type: "island.moveObjects", payload: { moves: [[this.selected, t.pos[0], t.pos[1], t.pos[2], t.yaw]] } });
      if (res.ok) {
        this.refresh();
        return;
      }
    }
    // Invalid: becomes a move ghost so the reasons and fixes can be shown.
    this.ghost = { kind: "move", ref: sel.ref, uid: this.selected, t, result: v, carry: false, drag: null, rejected: [] };
    this.refresh();
  }

  private rotStep(ref: string): number {
    const step = spatialOf(this.o.content, ref)?.rotation.step ?? 90;
    return step >= 45 ? step : 45 % step === 0 ? 45 : step;
  }

  private autoNudge(): void {
    const g = this.ghost;
    if (!g || CONFIRMABLE.has(g.result.status)) return;
    const nudge = g.result.fixes.find((f) => f.kind === "nudgeToValid");
    if (!nudge) return;
    g.t = copyT(nudge.transform);
    this.validate(false);
  }

  private validate(fast: boolean): void {
    const g = this.ghost;
    if (!g) return;
    g.result = validatePlacement(this.o.store.getRoot(), this.o.content, { ref: g.ref, transform: g.t, movingUids: g.uid !== null ? [g.uid] : [] }, { fast });
  }

  // ---------------------------------------------------------------- view and state

  private setSelected(uid: number | null): void {
    if (uid !== null && !this.tuple(uid)) uid = null;
    this.selected = uid;
  }

  private movingUid(): number | null {
    return this.ghost?.kind === "move" ? this.ghost.uid : null;
  }

  /** Sync the visuals (ghost, selection, hidden object) with the state and notify listeners. */
  private refresh(): void {
    const { objects, ghost: gv, selection } = this.o;
    const root = this.o.store.getRoot();
    const g = this.ghost;
    const moving = this.movingUid();
    const sel = this.selected;

    if (sel !== null && sel !== moving) {
      const tuple = this.tuple(sel);
      if (tuple && root.idTable[tuple[1]]) {
        objects.setHidden(sel, true);
        const v = objects.visualOf(tuple);
        selection.show(sel, v.geo, v.t);
      }
    } else {
      selection.hide(sel !== null && sel === moving);
    }
    if (moving !== null) objects.setHidden(moving, true);
    objects.setPinned(sel ?? moving);

    const l = this.line;
    if (l && this.o.lineGhost) {
      // While drawing a line, part ghosts instead of a single ghost (the first part in the ghost's place).
      if (gv.isVisible) gv.hide();
      const vis = objects.lineVisuals(l.ref, l.pieces.map((p) => p.t));
      this.o.lineGhost.show(l.pieces.map((p, i): LineGhostPiece => ({ geo: vis[i]!.geo, t: vis[i]!.t, tone: p.tone })));
    } else if (g) {
      const sp = spatialOf(this.o.content, g.ref);
      gv.show(objects.meshFor(g.ref), g.t);
      const cells = sp ? footprintCells(sp, g.t).map(decodeCellKey) : [];
      const bad: Array<[number, number]> = [];
      const conflicts: ConflictMark[] = [];
      const seen = new Set<number>();
      let key = "";
      for (const r of g.result.reasons) {
        if (r.cells && r.status !== "VALID") for (const c of r.cells) bad.push(decodeCellKey(c));
        if (r.otherUid !== undefined && !seen.has(r.otherUid)) {
          seen.add(r.otherUid);
          const t = this.tuple(r.otherUid);
          const ref = t ? root.idTable[t[1]] : undefined;
          const tone = r.status === "OVERLAPPING" || r.status === "WARNING" ? "warn" : "block";
          if (t && ref) conflicts.push({ geo: objects.meshFor(ref), t: tupleTransform(t), tone });
          key += `${r.otherUid}:${tone}:${t?.[2]},${t?.[4]},${t?.[5]};`;
        }
      }
      gv.setStatus(g.result.status, cells, bad);
      gv.setConflicts(conflicts, key);
    } else if (gv.isVisible) {
      gv.hide();
    }
    const s = this.info();
    for (const fn of this.listeners) fn(s);
    this.updateAnchor();
  }

  private info(): PlacementStatusInfo {
    const g = this.ghost;
    const l = this.line;
    const lineable = g?.kind === "new" && this.lineDef(g.ref) !== null;
    return {
      status: g ? g.result.status : "NONE",
      reasons: g ? [...g.rejected, ...g.result.reasons.map((r) => r.code)] : [],
      fixes: g ? g.result.fixes.map((f) => f.kind) : [],
      selected: this.selected,
      placing: g?.kind === "new" ? g.ref : null,
      lineable,
      lineMode: !!g && this.lineActive(g),
      repeat: this.repeat,
      faceDir: this.faceDir,
      line: l ? { count: l.pieces.filter((p) => p.tone === "ok").length, total: l.pieces.length } : null,
    };
  }

  /** Ring handle: the base center of the ghost or the selected object; absent during drag/line. */
  private updateAnchor(): void {
    let a: PlacementAnchor | null = null;
    const g = this.ghost;
    const busy = !!this.line || !!g?.drag || !!g?.carry;
    let ref: string | undefined;
    let t: { pos: readonly [number, number, number] } | null = null;
    if (g) {
      ref = g.ref;
      t = g.t;
    } else if (this.selected !== null) {
      const tuple = this.tuple(this.selected);
      ref = tuple ? this.o.store.getRoot().idTable[tuple[1]] : undefined;
      if (tuple) t = tupleTransform(tuple);
    }
    const sp = ref ? spatialOf(this.o.content, ref) : undefined;
    if (!busy && t && sp) {
      this.syncProjector();
      const p = this.proj.project(t.pos[0] * M_PER_U, t.pos[1] * M_PER_U, t.pos[2] * M_PER_U);
      if (p) {
        const half = (Math.max(sp.visualBounds.size[0], sp.visualBounds.size[2]) / 2) * M_PER_U;
        const r = Math.max(52, Math.min(150, half * this.proj.pxPerM(p.depth) + 36));
        a = { x: p.x, y: p.y, r };
      }
    }
    if (sameAnchor(a, this.anchor)) return;
    this.anchor = a;
    for (const fn of this.anchorListeners) fn(a);
  }

  /** State changed (command, undo, load): sync the selection and the ghost. */
  private onState(): void {
    if (this.selected !== null && !this.tuple(this.selected)) {
      this.o.objects.setHidden(this.selected, false);
      this.selected = null;
    }
    const g = this.ghost;
    if (g?.kind === "move" && g.uid !== null && !this.tuple(g.uid)) {
      this.ghost = null;
      this.rot = null;
    }
    if (this.ghost) this.validate(true);
    if (this.line) {
      this.line.cache.clear();
      this.evalLine(this.line.builder.pieces());
    }
    this.refresh();
  }

  /** Frame update: the move (tap-to-pick) follows the screen center, finger offset ramp, continuous rotation. */
  update(dt: number): void {
    const g = this.ghost;
    const now = this.now();
    if (g?.carry) {
      const c = this.centerGround(false);
      this.setPos(c.x / 16, c.z / 16);
    } else if (this.line && now - this.line.t0 <= OFFSET_RAMP_MS + 50) {
      this.extendLine(this.line.at, now);
    } else if (g?.drag && now - g.drag.t0 <= OFFSET_RAMP_MS + 50) {
      this.dragTo(g.drag.at, now);
    }
    const r = this.rot;
    if (r?.hold) this.rotateBy(r.raw - r.base + r.hold * HOLD_DEG_PER_S * dt);
    this.o.ghost.update(dt);
    this.o.lineGhost?.update(dt);
    this.o.selection.update(dt);
    this.updateAnchor();
  }

  dispose(): void {
    this.unsub();
    this.listeners.clear();
    this.anchorListeners.clear();
  }

  // ---------------------------------------------------------------- helpers

  private tuple(uid: number): IslandObjectTuple | undefined {
    return uidLookup(this.o.store.getRoot().islands[0]!.objects)(uid);
  }

  private selectedRefT(): { ref: string; t: Transform } | null {
    if (this.selected === null) return null;
    const tuple = this.tuple(this.selected);
    const ref = tuple ? this.o.store.getRoot().idTable[tuple[1]] : undefined;
    if (!tuple || !ref) return null;
    const t = tupleTransform(tuple);
    return { ref, t: { pos: [t.pos[0], t.pos[1], t.pos[2]], yaw: t.yaw, scale: [t.scale[0], t.scale[1], t.scale[2]] } };
  }

  /**
   * Focus subject (docs/18 §3.9): the dragged ghost, otherwise the selected object. World position in meters;
   * `key` changes when the subject changes (camera tracking restarts for the new subject). While drawing a line
   * the position of the last part is used.
   */
  subject(): { key: string; ref: string; uid: number | null; x: number; y: number; z: number } | null {
    const g = this.ghost;
    let ref: string | undefined;
    let pos: readonly [number, number, number] | undefined;
    let uid: number | null = null;
    let key = "";
    if (g) {
      ref = g.ref;
      uid = g.kind === "move" ? g.uid : null;
      key = g.kind === "move" ? `uid:${g.uid}` : `new:${g.ref}`;
      const last = this.line?.pieces[this.line.pieces.length - 1];
      pos = last ? last.t.pos : g.t.pos;
    } else if (this.selected !== null) {
      const sr = this.selectedRefT();
      if (!sr) return null;
      ref = sr.ref;
      pos = sr.t.pos;
      uid = this.selected;
      key = `uid:${this.selected}`;
    }
    if (!ref || !pos) return null;
    const h = spatialOf(this.o.content, ref)?.height ?? 8;
    return { key, ref, uid, x: pos[0] * M_PER_U, y: (pos[1] + h / 2) * M_PER_U, z: pos[2] * M_PER_U };
  }

  private pickOpts() {
    return this.o.easy ? { tolerancePx: PICK_TOLERANCE_EASY, minSizePx: MIN_PICK_SIZE_EASY } : { tolerancePx: PICK_TOLERANCE, minSizePx: MIN_PICK_SIZE };
  }

  private syncProjector(): void {
    const vp = this.o.viewport();
    this.proj.set(this.o.rig.current, vp);
  }

  private pickAt(p: Point): number | null {
    this.syncProjector();
    const idx = islandIndex(this.o.store.getRoot(), this.o.content, 0);
    const moving = this.movingUid();
    const hit = pickObject(this.proj.ray(p.x, p.y), targetsFromIndex(idx), { ...this.pickOpts(), skip: (u) => u === moving }, this.proj, p);
    return hit?.uid ?? null;
  }

  /** Intersection of a screen point with the ground (y = 0), m; same as the drawn pose (current). */
  private ground(p: Point): { x: number; z: number } | null {
    this.syncProjector();
    const r = this.proj.ray(p.x, p.y);
    if (r.d.y > -1e-4) return null;
    const t = -r.o.y / r.d.y;
    return { x: r.o.x + r.d.x * t, z: r.o.z + r.d.z * t };
  }

  /** Ground point at the screen center (U, snapped to the grid). */
  private centerGround(snap = true): { x: number; z: number } {
    const vp = this.o.viewport();
    const gp = this.ground({ x: vp.width / 2, y: vp.height / 2 }) ?? { x: this.o.rig.current.tx, z: this.o.rig.current.tz };
    const q = (m: number) => (snap ? Math.round((m * 16) / this.snapU) * this.snapU : m * 16);
    return { x: q(gp.x), z: q(gp.z) };
  }
}
