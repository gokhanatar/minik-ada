import { terrainOf } from "@minik/core";
import { registerFeature, type GameContext } from "../../app/context";
import { brushCells, clampSize, dominantSkip, lineCells, rayGround, rejectSkip, sizesFor, Stroke, strokeCommand, TOOL_ICON, toolNeed, TOOLS, type ToolId } from "./brush";
import { BrushPreview } from "./preview";

/**
 * Terrain tools (docs/17 §3.6, docs/66 İP-13): a HUD button opens tool mode; the overlay panel
 * (`terrain`) chooses the tool, brush size and paint. In this mode a one-finger drag is the brush (one
 * `terrain.*` command when the stroke ends = one undo), two fingers pan/zoom the camera.
 * Input canvas events are taken in the window capture phase; the placement controller is not touched.
 */

/** UI colors of the base paints (PAINT_BASE_IDS order). */
const PAINT_COLORS = ["#95D68F", "#C7E07E", "#F3DFA8", "#B0886A", "#9A938A", "#CFC8BD", "#5FB066", "#F1F5FB"];
const PAINT_KEYS = ["grass", "drygrass", "sand", "soil", "rock", "gravel", "moss", "snow"];

interface View {
  tool: ToolId;
  size: number;
  sizes: readonly number[];
  paint: number;
  tools: { id: ToolId; icon: string; locked: boolean; need: number }[];
  paints: { ix: number; color: string; labelKey: string }[];
  skipped: string | null;
  stroking: boolean;
}

let teardown: Array<() => void> = [];

function mountTerrainTools(ctx: GameContext): void {
  const preview = new BrushPreview(ctx.scene);
  let active = false;
  let tool: ToolId = "paint";
  let size = 3;
  let paint = 0;
  let skipped: string | null = null;
  let stroke: Stroke | null = null;
  let strokeId: number | null = null;
  let firstLevel = 0;
  const listeners = new Set<(v: View) => void>();
  const level = () => ctx.store.getRoot().islands[0]?.level ?? 1;
  const unlocked = (t: ToolId) => ctx.dev || level() >= toolNeed(t);
  const height = (x: number, z: number) => ctx.island.heightAt(x, z);

  const view = (): View => ({
    tool,
    size,
    sizes: sizesFor(tool),
    paint,
    tools: TOOLS.map((id) => ({ id, icon: TOOL_ICON[id], locked: !unlocked(id), need: toolNeed(id) })),
    paints: PAINT_COLORS.map((color, ix) => ({ ix, color, labelKey: `ui.terrain.paint.${PAINT_KEYS[ix]}` })),
    skipped,
    stroking: stroke !== null,
  });
  const emit = () => {
    const v = view();
    for (const fn of listeners) fn(v);
  };

  const port = {
    subscribe(fn: (v: View) => void) {
      listeners.add(fn);
      fn(view());
      return () => listeners.delete(fn);
    },
    setTool(id: ToolId) {
      if (!unlocked(id)) return;
      tool = id;
      size = clampSize(id, size);
      skipped = null;
      emit();
    },
    setSize(n: number) {
      size = clampSize(tool, n);
      emit();
    },
    setPaint(ix: number) {
      paint = Math.max(0, Math.min(PAINT_COLORS.length - 1, ix));
      tool = "paint";
      emit();
    },
    exit() {
      ctx.ui.close("terrain");
    },
  };

  const blocked = () => ctx.services.visit.active || ctx.services.photo.active;

  const enter = () => {
    if (active || blocked()) return;
    ctx.placement.cancel();
    ctx.placement.select(null);
    if (!unlocked(tool)) tool = TOOLS.find(unlocked) ?? "paint";
    active = true;
    ctx.ui.open("terrain", { port });
    ctx.log.event("terrain", "tool_mode", { on: true });
  };
  const leave = () => {
    if (!active) return;
    active = false;
    stroke = null;
    strokeId = null;
    preview.clear();
    ctx.log.event("terrain", "tool_mode", { on: false });
  };

  // --- Input ---
  const owned = new Map<number, { x: number; y: number }>();
  let two: { d: number; mx: number; my: number } | null = null;

  const local = (e: PointerEvent) => {
    const r = ctx.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const cellAt = (p: { x: number; y: number }): [number, number] | null => {
    const ray = ctx.rig.screenRay(p.x, p.y, ctx.rig.current);
    const g = rayGround(ray.o, ray.d, height);
    return g ? [Math.floor(g.x), Math.floor(g.z)] : null;
  };
  const extend = (c: [number, number]) => {
    if (!stroke) return;
    const from = stroke.last ?? c;
    const centers = lineCells(from[0], from[1], c[0], c[1]);
    for (const [x, z] of centers) stroke.add(brushCells(x, z, size));
    stroke.last = c;
    if (stroke.full) navigator.vibrate?.(20);
    preview.show(stroke.cells, height);
  };
  const beginStroke = (p: { x: number; y: number }) => {
    const c = cellAt(p);
    if (!c) return;
    stroke = new Stroke();
    const t = terrainOf(ctx.store.getRoot().islands[0]!);
    firstLevel = t.open(c[0], c[1]) ? t.level(c[0], c[1]) : 0;
    extend(c);
    emit();
  };
  const endStroke = (commit: boolean) => {
    const s = stroke;
    stroke = null;
    strokeId = null;
    preview.clear();
    if (!s || !commit) {
      emit();
      return;
    }
    const cmd = strokeCommand(tool, s.cells, { paint, firstLevel });
    if (!cmd) return;
    // In the development build a locked tool can be tried too (the core gate applies only to the player origin).
    const r = ctx.store.dispatch(cmd, ctx.dev && level() < toolNeed(tool) ? "debug" : "player");
    if (r.ok) {
      const ch = r.events.find((e) => e.type === "terrain.changed")?.data as { skipped?: { code: string; cells: [number, number][] }[] } | undefined;
      skipped = dominantSkip(ch?.skipped);
      const bad = (ch?.skipped ?? []).flatMap((x) => x.cells);
      if (bad.length) preview.flashBad(bad, height);
      ctx.audio.director.cue(tool === "paint" || tool === "path" || tool === "erase" ? "build.paint" : "build.place");
    } else {
      skipped = rejectSkip(r.code, r.reasons);
      preview.flashBad(s.cells, height);
      ctx.audio.director.rejected(r.code);
    }
    ctx.log.event("terrain", "stroke", { tool, cells: s.size, ok: r.ok, skipped: skipped ?? "" });
    emit();
  };

  const onDown = (e: PointerEvent) => {
    if (!active || e.target !== ctx.canvas || blocked()) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    try {
      ctx.canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // If pointer capture is not supported, events still arrive from the window.
    }
    const p = local(e);
    owned.set(e.pointerId, p);
    if (owned.size === 1) {
      strokeId = e.pointerId;
      beginStroke(p);
    } else if (owned.size === 2) {
      // Second finger: cancel the stroke, two-finger camera.
      endStroke(false);
      const [a, b] = [...owned.values()] as [{ x: number; y: number }, { x: number; y: number }];
      two = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      ctx.rig.beginGesture();
    }
  };
  const onMove = (e: PointerEvent) => {
    if (!owned.has(e.pointerId)) return;
    e.stopPropagation();
    const p = local(e);
    owned.set(e.pointerId, p);
    if (two && owned.size >= 2) {
      const [a, b] = [...owned.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      ctx.rig.pan(two.mx, two.my, mx, my);
      if (two.d > 1 && d > 1) ctx.rig.zoom(d / two.d, mx, my);
      two = { d, mx, my };
    } else if (stroke && e.pointerId === strokeId) {
      const c = cellAt(p);
      if (c && (!stroke.last || c[0] !== stroke.last[0] || c[1] !== stroke.last[1])) extend(c);
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!owned.has(e.pointerId)) return;
    e.stopPropagation();
    owned.delete(e.pointerId);
    if (two) {
      if (owned.size < 2) {
        two = null;
        ctx.rig.endGesture();
      }
      return;
    }
    if (e.pointerId === strokeId) endStroke(e.type === "pointerup");
  };
  const opts = { capture: true } as const;
  window.addEventListener("pointerdown", onDown, opts);
  window.addEventListener("pointermove", onMove, opts);
  window.addEventListener("pointerup", onUp, opts);
  window.addEventListener("pointercancel", onUp, opts);

  // HUD button: appears once the paint tool unlocks (AS 9).
  let slotOff: (() => void) | null = null;
  const syncSlot = () => {
    const show = ctx.dev || level() >= toolNeed("paint");
    if (show && !slotOff) slotOff = ctx.ui.hudSlots.add({ id: "terrain", area: "side", icon: "icon.terrain.tool", labelKey: "ui.terrain.hud", order: 20, press: () => (active ? port.exit() : enter()) });
    else if (!show && slotOff) {
      slotOff();
      slotOff = null;
    }
  };
  syncSlot();
  const offStore = ctx.store.subscribe(() => {
    syncSlot();
    if (active) emit();
  });
  const offUi = ctx.ui.onEvent((ev) => {
    if (ev.type === "panel.closed" && ev.id === "terrain") leave();
    // Switch to the terrain brush from the building action strip (features/buildings/actions.ts).
    if (ev.type === "custom" && ev.name === "terrain.enter") enter();
  });
  const offFrame = ctx.loop.onFrame((dt) => preview.update(dt));

  teardown = [
    () => window.removeEventListener("pointerdown", onDown, opts),
    () => window.removeEventListener("pointermove", onMove, opts),
    () => window.removeEventListener("pointerup", onUp, opts),
    () => window.removeEventListener("pointercancel", onUp, opts),
    offStore,
    offUi,
    offFrame,
    () => slotOff?.(),
    () => preview.dispose(),
  ];
  // Developer/test hook: open the mode from code.
  (window as unknown as Record<string, unknown>)["__minikTerrain"] = { enter, port, strokeAt: (cells: [number, number][]) => ctx.store.dispatch(strokeCommand(tool, cells, { paint, firstLevel: 0 })!, "player") };
}

registerFeature({
  id: "terrain-tools",
  mount: mountTerrainTools,
  dispose() {
    for (const f of teardown) f();
    teardown = [];
  },
});
