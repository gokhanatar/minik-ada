import { createPaletteMaterial } from "@minik/render";
import { PlanBody } from "@minik/schema";
import type { DragPhase, EditorPort, EditorView } from "@minik/ui/editor";
import { registerFeature, type GameContext } from "../../app/context";
import { recipeSource } from "../../scene/recipes";
import { EditorSession, workshopMaxParts, type Hit, type Preview } from "./session";
import { mountEditorTools } from "../editor-tools";
import { EditorStage } from "./stage";

/**
 * Creation editor, Easy Build (docs/66 İP-10, docs/14, docs/15): the "create" button in the Workshop panel
 * (or the developer HUD button) opens the isolated editor scene. The scene lives in the same `Scene`
 * as the island scene but with its own root, layer, camera and light (`stage.ts`). The panel (`panels/editor`) only
 * draws buttons/shelf/jar; drag-and-drop, selection and the camera are driven from here via canvas events (window capture
 * phase, same approach as the terrain tools). Every edit is a core command
 * (`EditorSession`); the draft lives in the command log and on disk every 10 seconds.
 *
 * Finish: emblem -> `creation.rename` -> `creation.finish` -> the editor closes -> ghost on the island
 * (`placement.beginPlace("-<id>")`). Going back deletes nothing; the draft continues on the next open.
 */

const PANEL = "editor";
const SAVE_EVERY_S = 10;
/** The dragged part should appear above the finger (docs/19 §3.2, Easy tier 64 dp). */
const FINGER_OFFSET = 64;
/** Bottom drawer region (CSS px): a shelf tile dropped here counts as cancelled. */
const DRAWER_ZONE = 150;
const MOVE_SLOP = 8;

let teardown: Array<() => void> = [];
let toolsOff: (() => void) | null = null;

function mountEditor(ctx: GameContext): void {
  let stage: EditorStage | null = null;
  let session: EditorSession | null = null;
  let closing = false;
  let dirty = false;
  let acc = 0;
  let lastCreations: unknown = null;
  const listeners = new Set<(v: EditorView) => void>();

  const stageOf = (): EditorStage =>
    (stage ??= new EditorStage({ scene: ctx.scene, content: ctx.content, recipes: recipeSource, material: createPaletteMaterial(ctx.scene) }));

  const blocked = () => ctx.services.visit.active || ctx.services.photo.active;
  const local = (clientX: number, clientY: number) => {
    const r = ctx.canvas.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  };

  // --- View sync ---------------------------------------------------------------------
  const emit = () => {
    if (!session) return;
    const v = session.view();
    for (const fn of listeners) fn(v);
  };
  let heardNudge = 0;
  const refresh = () => {
    if (!session || !stage) return;
    // A rejected action silently reverts; only a short "no" sound (the jar sound if the budget is full).
    if (session.nudge !== heardNudge) {
      heardNudge = session.nudge;
      ctx.audio.director.cue(session.isFull() ? "ui.budget_full" : "ui.denied");
    }
    const root = ctx.store.getRoot();
    lastCreations = root.creations;
    stage.sync(root, session.creation(), session.geoms(), session.selected, new Set(session.orphans()));
    dirty = true;
    emit();
  };

  // --- Dragging ----------------------------------------------------------------------
  interface Drag {
    src: { key: string } | { pid: number };
    preview: Preview | null;
  }
  let drag: Drag | null = null;

  const rawAt = (x: number, y: number, exclude?: number): [number, number, number] | null => {
    const st = stage!;
    const ay = y - FINGER_OFFSET;
    const part = st.pickPart(x, ay, exclude);
    const hit: Hit | null = part?.hit ?? st.pickGround(x, ay);
    return hit ? session!.rawOf(hit) : null;
  };
  const socketPos = (p: Preview): [number, number, number] | null => {
    if (!p.pair || !session) return null;
    const g = session.geoms().find((x) => x.pid === p.pair!.pid);
    const s = g?.sockets.find((x) => x.ix === p.pair!.t);
    return s ? [s.pos[0], s.pos[1], s.pos[2]] : null;
  };
  const updateDrag = (x: number, y: number) => {
    if (!drag || !session || !stage) return;
    const exclude = "pid" in drag.src ? drag.src.pid : undefined;
    const raw = rawAt(x, y, exclude);
    if (!raw) return;
    const p = session.previewAt(drag.src, raw);
    drag.preview = p;
    if (!p) return;
    let ref: string;
    let colors: number[] | undefined;
    let handles: Record<string, number> | undefined;
    if ("pid" in drag.src) {
      const root = ctx.store.getRoot();
      const c = session.creation();
      const t = c.parts.find((q) => q[0] === (drag!.src as { pid: number }).pid);
      if (!t) return;
      ref = root.idTable[t[1]] ?? "";
      colors = [t[10], t[11], t[12]];
      handles = c.partExtra[String(t[0])]?.handles;
    } else {
      const key = drag.src.key;
      ref = session.shelf.find((s) => s.key === key)?.ref ?? "";
      if (session.pendingColor !== null) colors = [session.pendingColor, session.pendingColor, session.pendingColor];
    }
    stage.setGhost({ ref, xf: p.xf, ...(colors ? { colors } : {}), ...(handles ? { handles } : {}) }, socketPos(p));
    session.snap = p.kind === "socket" ? "socket" : "grid";
    emit();
  };
  const endDrag = (commit: boolean) => {
    const d = drag;
    drag = null;
    if (!session || !stage) return;
    stage.setGhost(null);
    stage.hideOriginal(null);
    session.drag = "none";
    session.snap = "none";
    if (d && commit && d.preview) {
      if ("pid" in d.src) session.moveTo(d.src.pid, d.preview);
      else if (session.addAt(d.src.key, d.preview)) ctx.audio.director.cue("build.place");
    }
    refresh();
  };

  // --- Panel bridge ------------------------------------------------------------------
  const port: EditorPort = {
    subscribe(fn) {
      listeners.add(fn);
      if (session) fn(session.view());
      return () => listeners.delete(fn);
    },
    tapShelf(key) {
      if (!session) return;
      if (session.tapAdd(key)) ctx.audio.director.cue("build.place");
      refresh();
    },
    dragShelf(key, phase: DragPhase, cx, cy) {
      if (!session || !stage) return;
      const { x, y } = local(cx, cy);
      if (phase === "start") {
        session.select(null);
        session.drag = "new";
        drag = { src: { key }, preview: null };
        updateDrag(x, y);
      } else if (phase === "move") updateDrag(x, y);
      else if (phase === "end") {
        // A tile dropped in the drawer region is cancelled (taken back).
        updateDrag(x, y);
        endDrag(y < ctx.canvas.clientHeight - DRAWER_ZONE);
      } else endDrag(false);
    },
    rotate() {
      if (session?.rotate()) ctx.audio.director.cue("build.rotate");
      refresh();
    },
    remove() {
      if (session?.remove()) ctx.audio.director.cue("build.pickup");
      refresh();
    },
    paint(color) {
      if (session?.paint(color)) ctx.audio.director.cue("build.paint");
      refresh();
    },
    undo() {
      session?.undo();
      refresh();
    },
    redo() {
      session?.redo();
      refresh();
    },
    idea() {
      session?.drawIdea();
      emit();
    },
    dropToGround() {
      session?.dropToGround();
      refresh();
    },
    addSupport() {
      session?.addSupport();
      refresh();
    },
    finish(emblem) {
      if (!session) return;
      const id = session.finish(emblem);
      if (id === null) {
        // Obstacle: the camera focuses on the first unsupported part, the button goes dormant (no error text).
        const o = session.orphans()[0];
        const g = o !== undefined ? session.geoms().find((x) => x.pid === o) : undefined;
        if (g) stage?.focus([(g.aabb[0] + g.aabb[3]) / 2, (g.aabb[1] + g.aabb[4]) / 2, (g.aabb[2] + g.aabb[5]) / 2]);
        refresh();
        return;
      }
      const free = session.free;
      ctx.log.event("editor", "finished", { creation: id, free });
      close();
      ctx.audio.director.cue("build.place");
      // Free Workshop: no reward, no ghost on the island; the creation stays as a blueprint, and rules apply once it is reopened and finished on the island (docs/24 §3.2 rule 7).
      // On leaving the editor the creation is in hand as a ghost (docs/61 tut.create.place_22).
      if (!free) ctx.ui.beginPlace(String(-id));
    },
    leave() {
      close();
    },
    camera(op) {
      if (!stage || !session) return;
      switch (op) {
        case "orbit_l":
          return stage.orbitStep(-45);
        case "orbit_r":
          return stage.orbitStep(45);
        case "zoom_in":
          return stage.zoom(1.25);
        case "zoom_out":
          return stage.zoom(0.8);
        case "tilt":
          return stage.tiltPreset();
        default: {
          // Focus on the selected part, otherwise on the middle of the whole creation.
          const gs = session.geoms();
          const sel = session.selected;
          const list = sel !== null ? gs.filter((g) => g.pid === sel) : gs;
          const use = list.length ? list : gs;
          if (!use.length) return;
          const lo = [Infinity, Infinity, Infinity];
          const hi = [-Infinity, -Infinity, -Infinity];
          for (const g of use)
            for (let k = 0; k < 3; k++) {
              lo[k] = Math.min(lo[k]!, g.aabb[k]!);
              hi[k] = Math.max(hi[k]!, g.aabb[k + 3]!);
            }
          stage.focus([(lo[0]! + hi[0]!) / 2, (lo[1]! + hi[1]!) / 2, (lo[2]! + hi[2]!) / 2]);
        }
      }
    },
  };

  // --- Open / close ------------------------------------------------------------------
  const workshopParts = (): number => {
    const root = ctx.store.getRoot();
    const wsIx = root.idTable.indexOf("bld.home.workshop_01");
    return workshopMaxParts(ctx.content, wsIx < 0 ? 1 : (root.buildings.find((b) => b.defIx === wsIx)?.level ?? 1));
  };
  const openOpts = (data: Record<string, unknown>): { creation?: number; context?: "island" | "free" } => ({
    ...(typeof data["creation"] === "number" ? { creation: data["creation"] } : {}),
    ...(data["context"] === "free" ? { context: "free" as const } : {}),
  });
  const open = (opts: { creation?: number; context?: "island" | "free" } = {}): boolean => {
    if (session || blocked()) return false;
    ctx.placement.cancel();
    ctx.placement.select(null);
    const st = stageOf();
    const s = EditorSession.open(
      { store: ctx.store, content: ctx.content, maxParts: workshopParts(), context: opts.context ?? "island", cameraPos: () => st.cameraPosU(), log: (ev, data) => ctx.log.event("editor", ev, data) },
      opts,
    );
    if (!s) return false;
    session = s;
    heardNudge = s.nudge;
    closing = false;
    st.show();
    refresh();
    // Free/Master tools (docs/66 İP-11): registers the panel and tier; adds nothing to the panel in the Easy tier.
    toolsOff = mountEditorTools({ ctx, session: s, stage: st, port, refresh, reopen: (creation) => { close(); open({ creation }); } });
    ctx.ui.open(PANEL, { port });
    ctx.log.event("editor", "opened", { creation: s.id, parts: s.creation().parts.length });
    return true;
  };

  /**
   * Open and modify (docs/14 §3.11): the catalog object's `sourcePlan` is built as a new creation draft
   * and opened in the editor. The original definition does not change; `fromAsset` records the source. On Finish it becomes
   * the player's own version.
   */
  const openDef = (ref: string): boolean => {
    if (session || blocked()) return false;
    const plan = PlanBody.safeParse(ctx.content.get<{ sourcePlan?: unknown }>(ref)?.sourcePlan);
    if (!plan.success) {
      ctx.log.event("editor", "remix_no_plan", { ref });
      return false;
    }
    const root = ctx.store.getRoot();
    const before = new Set(root.creations.map((c) => c.id));
    const r = ctx.store.dispatch({ type: "creation.fromPlan", payload: { body: plan.data, maxParts: Math.max(workshopParts(), plan.data[5].length), tier: root.player.tier, finish: false } });
    if (!r.ok) {
      ctx.log.event("editor", "remix_rejected", { ref, code: r.code });
      return false;
    }
    const made = ctx.store.getRoot().creations.find((c) => !before.has(c.id));
    return made ? open({ creation: made.id }) : false;
  };

  const close = () => {
    if (!session || closing) return;
    closing = true;
    endDrag(false);
    owned.clear();
    gesture = null;
    toolsOff?.();
    toolsOff = null;
    stage?.hide();
    session = null;
    lastCreations = null;
    ctx.ui.close(PANEL);
    // The draft is critical data: flushed to disk on exit.
    void ctx.services.save.flush();
    dirty = false;
    ctx.log.event("editor", "closed", {});
    closing = false;
  };

  // --- Canvas input (window capture phase; the island gesture machine does not see it) ----------------
  const owned = new Map<number, { x: number; y: number }>();
  type Gesture = { kind: "part"; pid: number; x0: number; y0: number; moving: boolean } | { kind: "orbit"; moved: boolean } | { kind: "pinch"; d: number; a: number; my: number };
  let gesture: Gesture | null = null;
  const pair = () => [...owned.values()] as [{ x: number; y: number }, { x: number; y: number }];
  const angle = () => {
    const [a, b] = pair();
    return Math.atan2(b.y - a.y, b.x - a.x);
  };
  const midY = () => {
    const [a, b] = pair();
    return (a.y + b.y) / 2;
  };
  const dist = () => {
    const [a, b] = [...owned.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onDown = (e: PointerEvent) => {
    if (!session || !stage || e.target !== ctx.canvas) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    try {
      ctx.canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // If pointer capture is not supported, events still arrive from the window.
    }
    const p = local(e.clientX, e.clientY);
    owned.set(e.pointerId, p);
    if (owned.size === 1) {
      const hit = stage.pickPart(p.x, p.y);
      if (hit) {
        session.select(hit.pid);
        gesture = { kind: "part", pid: hit.pid, x0: p.x, y0: p.y, moving: false };
        refresh();
      } else gesture = { kind: "orbit", moved: false };
    } else if (owned.size === 2) {
      if (drag) endDrag(false);
      gesture = { kind: "pinch", d: dist(), a: angle(), my: midY() };
    }
  };
  const onMove = (e: PointerEvent) => {
    const prev = owned.get(e.pointerId);
    if (!prev || !session || !stage) return;
    e.stopPropagation();
    const p = local(e.clientX, e.clientY);
    owned.set(e.pointerId, p);
    const g = gesture;
    if (!g) return;
    if (g.kind === "pinch") {
      if (owned.size >= 2) {
        const d = dist();
        if (g.d > 1 && d > 1) stage.zoom(d / g.d);
        g.d = d;
        // Twist: rotates by the angle of the finger line; if the midpoint slides vertically, the view tilts.
        const a = angle();
        let da = a - g.a;
        if (da > Math.PI) da -= 2 * Math.PI;
        else if (da < -Math.PI) da += 2 * Math.PI;
        stage.twist(da);
        g.a = a;
        const my = midY();
        stage.orbit(0, my - g.my);
        g.my = my;
      }
    } else if (g.kind === "part") {
      if (!g.moving && Math.hypot(p.x - g.x0, p.y - g.y0) > MOVE_SLOP) {
        g.moving = true;
        session.drag = "move";
        drag = { src: { pid: g.pid }, preview: null };
        stage.hideOriginal(g.pid);
      }
      if (g.moving) updateDrag(p.x, p.y);
    } else {
      const dx = p.x - prev.x;
      const dy = p.y - prev.y;
      if (Math.abs(dx) + Math.abs(dy) > 0) g.moved = true;
      stage.orbit(dx, dy);
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!owned.has(e.pointerId)) return;
    e.stopPropagation();
    owned.delete(e.pointerId);
    const g = gesture;
    if (!session || !stage || !g) return;
    if (g.kind === "pinch") {
      if (owned.size < 2) gesture = owned.size === 1 ? { kind: "orbit", moved: true } : null;
      return;
    }
    gesture = null;
    if (g.kind === "part") {
      if (g.moving) endDrag(e.type === "pointerup");
    } else if (!g.moved && e.type === "pointerup") {
      // A tap on an empty spot clears the selection.
      session.select(null);
      refresh();
    }
  };
  const onWheel = (e: WheelEvent) => {
    if (!session || !stage || e.target !== ctx.canvas) return;
    e.stopPropagation();
    stage.zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1);
  };
  const opts = { capture: true } as const;
  window.addEventListener("pointerdown", onDown, opts);
  window.addEventListener("pointermove", onMove, opts);
  window.addEventListener("pointerup", onUp, opts);
  window.addEventListener("pointercancel", onUp, opts);
  window.addEventListener("wheel", onWheel, { capture: true, passive: true });

  // --- Entries and loop --------------------------------------------------------------
  const offs: Array<() => void> = [];
  offs.push(
    ctx.ui.onEvent((ev) => {
      if (ev.type === "custom" && ev.name === "editor.open") {
        if (typeof ev.data["def"] === "string") openDef(ev.data["def"]);
        else open(openOpts(ev.data));
      } else if (ev.type === "panel.closed" && ev.id === PANEL) close();
      else if (ev.type === "panel.opened" && ev.id === PANEL && !ev.args["port"]) {
        // If opened from code (without a port), convert it into a real open.
        ctx.ui.close(PANEL);
        open();
      }
    }),
    ctx.store.subscribe((s) => {
      if (session && s.root.creations !== lastCreations) refresh();
    }),
    ctx.loop.onFrame((dt) => {
      if (!session) return;
      stage?.update(dt, ctx.store.getRoot().player.settings.reducedMotion);
      acc += dt;
      if (dirty && acc >= SAVE_EVERY_S) {
        acc = 0;
        dirty = false;
        void ctx.services.save.flush();
      }
    }),
  );
  // Developer HUD button: opens the editor even without a Workshop (budget 40).
  if (ctx.dev) offs.push(ctx.ui.hudSlots.add({ id: "editor", area: "side", icon: "icon.nav.build", labelKey: "ui.editor.hud", order: 90, press: () => void open() }));
  // Developer/test hook.
  (window as unknown as Record<string, unknown>)["__minikEditor"] = { open, openDef, close, port, session: () => session, stage: () => stage };

  teardown = [
    () => window.removeEventListener("pointerdown", onDown, opts),
    () => window.removeEventListener("pointermove", onMove, opts),
    () => window.removeEventListener("pointerup", onUp, opts),
    () => window.removeEventListener("pointercancel", onUp, opts),
    () => window.removeEventListener("wheel", onWheel, { capture: true }),
    ...offs,
    () => {
      close();
      stage?.dispose();
      stage = null;
    },
  ];
}

registerFeature({
  id: "editor",
  mount: mountEditor,
  dispose() {
    for (const f of teardown.reverse()) f();
    teardown = [];
  },
});
