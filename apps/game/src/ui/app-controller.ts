import type { Log, PlacementStatus, Store } from "@minik/core";
import { createControllerCore, NO_PLACEMENT, type AppController, type CameraOp, type ControllerCore, type FixKind, type PlacementView, type PlaceTools, type RotateAnchor } from "@minik/ui";

/**
 * `AppController` implementation (docs/46 §3.2): UI actions go to the placement controller and the
 * store. The controller is taken as a structural type; both a temporary stub and the real one fit.
 */
export interface PlacementPort {
  beginPlace(ref: string): void;
  confirm(): void;
  cancel(): void;
  applyFix(i: number): void;
  rotate(dir: 1 | -1): void;
  duplicate(): void;
  raise(dy: number): void;
  remove(mode: "store" | "trash"): void;
  select(uid: number | null): void;
  onStatus(cb: (status: unknown) => void): unknown;
  rotateBegin?(): unknown;
  rotateBy?(deltaDeg: number): void;
  rotateEnd?(): void;
  rotateHold?(dir: 1 | -1, active: boolean): void;
  setLineMode?(on: boolean): void;
  setRepeat?(on: boolean): void;
  setFaceDir?(on: boolean): void;
  onAnchor?(cb: (a: RotateAnchor | null) => void): () => void;
}

const STATUSES: ReadonlySet<string> = new Set(["VALID", "WARNING", "OVERLAPPING", "UNSUPPORTED", "FLOATING", "BLOCKED", "INTERSECTING", "OCCUPIED", "RESERVED", "OUTSIDE_ISLAND"]);
const FIX_KINDS: ReadonlySet<string> = new Set(["nudgeToValid", "dropToGround", "rotate90"]);

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * Converts the controller's status event into the UI view. The event format belongs to the controller;
 * it is read defensively here: a plain status string, `{ status, fixes, mode, ref, uid, screen }`
 * or a validator result (`ValidationResult`) are accepted.
 */
export function toPlacementView(raw: unknown): PlacementView {
  if (raw === null || raw === undefined) return NO_PLACEMENT;
  if (typeof raw === "string") return STATUSES.has(raw) ? { ...NO_PLACEMENT, mode: "ghost", status: raw as PlacementStatus } : NO_PLACEMENT;
  if (!isRec(raw)) return NO_PLACEMENT;
  const status = typeof raw["status"] === "string" && STATUSES.has(raw["status"]) ? (raw["status"] as PlacementStatus) : null;
  const fixesRaw = Array.isArray(raw["fixes"]) ? raw["fixes"] : [];
  const fixes = fixesRaw
    .map((f) => (typeof f === "string" ? f : isRec(f) && typeof f["kind"] === "string" ? f["kind"] : ""))
    .filter((k): k is FixKind => FIX_KINDS.has(k));
  const m = raw["mode"];
  const uid = num(raw["uid"]) ?? num(raw["selected"]);
  const ref = typeof raw["ref"] === "string" ? raw["ref"] : typeof raw["placing"] === "string" ? raw["placing"] : null;
  // Real controller (scene/placement-controller): status "NONE" + selected = the selected object;
  // while a ghost exists, status is the validator state (new object or move).
  if (m === undefined && "selected" in raw) {
    const tools = toolsOf(raw);
    if (status) return { mode: "ghost", status, fixes, ref, uid, anchor: null, tools };
    return uid !== null ? { mode: "selected", status: null, fixes: [], ref: null, uid, anchor: null, tools } : NO_PLACEMENT;
  }
  const mode: PlacementView["mode"] =
    m === "ghost" || m === "placing" || m === "place" ? "ghost" : m === "selected" || m === "select" || m === "move" ? "selected" : m === "idle" || m === "none" ? "none" : status ? (uid !== null ? "selected" : "ghost") : "none";
  const scr = isRec(raw["screen"]) ? raw["screen"] : isRec(raw["anchor"]) ? raw["anchor"] : null;
  const ax = scr ? num(scr["x"]) : null;
  const ay = scr ? num(scr["y"]) : null;
  if (mode === "none") return NO_PLACEMENT;
  return { mode, status, fixes, ref, uid, anchor: ax !== null && ay !== null ? { x: ax, y: ay } : null };
}

/** State of the quick build tools (line mode, repeat place, face direction, count of the drawn line). */
function toolsOf(raw: Rec): PlaceTools {
  const l = isRec(raw["line"]) ? raw["line"] : null;
  const count = l ? num(l["count"]) : null;
  const total = l ? num(l["total"]) : null;
  return {
    lineable: raw["lineable"] === true,
    lineMode: raw["lineMode"] === true,
    repeat: raw["repeat"] === true,
    faceDir: raw["faceDir"] === true,
    line: count !== null && total !== null ? { count, total } : null,
  };
}

export interface ControllerDeps {
  store: Store;
  placement: PlacementPort;
  log: Log;
  /** Camera buttons; the controller provides the selected object ID. */
  camera?: (op: CameraOp, selectedUid: number | null) => void;
}

/** Game-side controller: UI contract + panel stack and feature event (`emit`). `setSfx`: wired once the audio engine is set up. */
export type GameController = AppController & Pick<ControllerCore, "panels" | "emit"> & { setSfx(fn: (cue: string) => void): void };

export function createAppController({ store, placement, log, camera }: ControllerDeps): GameController {
  let sfxSink: ((cue: string) => void) | null = null;
  const history = (type: "history.undo" | "history.redo") => {
    const r = store.dispatch({ type, payload: { stack: "island" } });
    if (!r.ok) log.event("ui", "history_rejected", { type, code: r.code });
  };
  // Last placement view: the color wheel takes the selected object's ID from here.
  let lastView: PlacementView = NO_PLACEMENT;
  const watch = placement.onStatus((raw) => (lastView = toPlacementView(raw)));
  void watch;
  const core = createControllerCore({ dispatch: (cmd) => store.dispatch(cmd), log: (sys, ev, data) => log.event(sys, ev, data) });
  return {
    ...core,
    setSfx: (fn) => (sfxSink = fn),
    sfx: (cue) => sfxSink?.(cue),
    camera: (op) => camera?.(op, lastView.uid),
    beginPlace: (ref) => placement.beginPlace(ref),
    confirm: () => placement.confirm(),
    cancel: () => placement.cancel(),
    applyFix: (i) => placement.applyFix(i),
    rotate: (dir) => placement.rotate(dir),
    duplicate: () => placement.duplicate(),
    raise: (dy) => placement.raise(dy),
    recolor(tone) {
      if (lastView.mode !== "selected" || lastView.uid === null) return;
      const r = store.dispatch({ type: "island.setColor", payload: { uid: lastView.uid, slot: 0, color: tone } });
      if (!r.ok) log.event("ui", "recolor_rejected", { code: r.code });
    },
    editDef: (ref) => core.emit("editor.open", { def: ref }),
    placePlan(blueprintId) {
      const root = store.getRoot();
      const bp = root.blueprints.find((b) => b.id === blueprintId);
      if (!bp) return;
      const known = new Set(root.creations.map((c) => c.id));
      const r = store.dispatch({ type: "blueprint.build", payload: { blueprint: blueprintId, maxParts: Math.max(1, bp.body[5].length), tier: root.player.tier, target: "island" } });
      if (!r.ok) {
        log.event("ui", "plan_rejected", { code: r.code });
        return;
      }
      const made = store.getRoot().creations.filter((c) => !known.has(c.id) && c.state === "finished");
      const fresh = made[made.length - 1];
      if (fresh) placement.beginPlace(String(-fresh.id));
    },
    remove: (mode) => placement.remove(mode),
    select: (uid) => placement.select(uid),
    undo: () => history("history.undo"),
    redo: () => history("history.redo"),
    onPlacement(cb) {
      const off = placement.onStatus((raw) => cb(toPlacementView(raw)));
      return typeof off === "function" ? (off as () => void) : () => {};
    },
    rotateBegin: () => void placement.rotateBegin?.(),
    rotateBy: (d) => placement.rotateBy?.(d),
    rotateEnd: () => placement.rotateEnd?.(),
    rotateHold: (dir, active) => placement.rotateHold?.(dir, active),
    setLineMode: (on) => placement.setLineMode?.(on),
    setRepeat: (on) => placement.setRepeat?.(on),
    setFaceDir: (on) => placement.setFaceDir?.(on),
    onAnchor: (cb) => placement.onAnchor?.(cb) ?? (() => {}),
  };
}
