import { PoseProjector } from "@minik/render";
import { iconSvg } from "@minik/ui";
import { registerFeature, type GameContext } from "../../app/context";
import { FogView } from "./fog-view";
import { card, DISCOVERY_TAPS, frontierParcels, isTap, openDiscoveries, parcelAt, parcelCenter, type Card, type FrontierParcel } from "./model";

/**
 * Parcel unlocking (docs/09 §3.5, docs/61 D7 "lifting the fog curtain"): fog on border parcels +
 * pulsing outline + illustrated cost bubble; tap -> the camera turns to the parcel and the cost card (`parcels`
 * panel) opens; confirm -> `island.unlockParcel` (double-tap guard `expected`). On unlock the fog
 * lifts, land rises, sound + confetti; the camera bounds grow. A discovery marker takes 3 taps for
 * `island.claimDiscovery`, then a reward card. After the first parcel, the overview button appears.
 */

let teardown: Array<() => void> = [];

function mountParcels(ctx: GameContext): void {
  const fog = new FogView(ctx.scene);
  const root0 = () => ctx.store.getRoot();
  fog.reducedMotion = root0().player.settings.reducedMotion;
  const proj = new PoseProjector();
  let frontier: FrontierParcel[] = [];
  let hidden = false;
  let lastParcels: unknown = null;
  let selected: { px: number; pz: number; error: string | null } | null = null;
  const cardListeners = new Set<(c: Card) => void>();
  const taps = new Map<string, number>();

  // --- Bubbles (DOM over the canvas) ---
  const layer = document.createElement("div");
  layer.className = "parcel-balloons";
  layer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden";
  ctx.uiHost.prepend(layer);
  const balloons = new Map<string, HTMLButtonElement>();
  const sikke = iconSvg("sikke", null);
  const lock = iconSvg("icon.st.locked", null);
  const dig = iconSvg("icon.parcel.discovery", null);

  const renderBalloons = () => {
    const want = new Set(frontier.map((p) => `${p.px},${p.pz}`));
    for (const [k, b] of balloons) {
      if (!want.has(k)) {
        b.remove();
        balloons.delete(k);
      }
    }
    for (const p of frontier) {
      const k = `${p.px},${p.pz}`;
      let b = balloons.get(k);
      if (!b) {
        b = document.createElement("button");
        b.type = "button";
        b.dataset["parcel"] = k;
        b.style.cssText =
          "position:absolute;left:0;top:0;display:flex;align-items:center;gap:2px;padding:4px 8px;border:0;border-radius:999px;background:#fffdf8;box-shadow:0 2px 6px rgba(74,63,58,.25);pointer-events:auto;cursor:pointer;transform-origin:50% 100%";
        b.addEventListener("click", () => select(p.px, p.pz));
        layer.append(b);
        balloons.set(k, b);
      }
      b.setAttribute("aria-label", ctx.i18n.t(p.ready ? "ui.parcels.balloon.ready" : "ui.parcels.balloon.locked"));
      b.innerHTML = `<span style="width:28px;height:28px;display:inline-block">${p.asOk ? sikke : lock}</span>${p.discovery ? `<span style="width:24px;height:24px;display:inline-block">${dig}</span>` : ""}`;
      b.style.outline = p.ready ? "3px solid #F2B632" : "none";
    }
  };

  const placeBalloons = () => {
    const show = !hidden && !fog.opening;
    layer.style.display = show ? "" : "none";
    if (!show) return;
    proj.set(ctx.rig.current, ctx.rig.viewport);
    // A world-anchored bubble must not overlap HUD buttons and their labels (boxes widen with long labels and large text): an overlapping bubble is hidden for this frame.
    const hudBoxes = Array.from(ctx.uiHost.querySelectorAll<HTMLElement>(".minik-ui button, .minik-ui .mi-label, .minik-ui .chip"))
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);
    for (const p of frontier) {
      const b = balloons.get(`${p.px},${p.pz}`);
      if (!b) continue;
      const c = parcelCenter(p.px, p.pz);
      const s = proj.project(c.x, 1.8, c.z);
      if (!s || s.x < -40 || s.y < -40 || s.x > proj.viewport.width + 40 || s.y > proj.viewport.height + 40) {
        b.style.display = "none";
        continue;
      }
      b.style.display = "";
      b.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(-50%, -100%)`;
      const br = b.getBoundingClientRect();
      b.style.visibility = hudBoxes.some((r) => br.left < r.right && br.right > r.left && br.top < r.bottom && br.bottom > r.top) ? "hidden" : "";
    }
  };

  // --- State sync ---
  const sync = () => {
    const root = root0();
    const island = root.islands[0]!;
    frontier = hidden ? [] : frontierParcels(root, ctx.content);
    fog.setFrontier(frontier);
    fog.setDiscoveries(hidden ? [] : openDiscoveries(root, ctx.content));
    renderBalloons();
    if (island.parcels !== lastParcels) {
      lastParcels = island.parcels;
      // The TerrainView subscription (bootstrap) runs first: the bounds include the new parcels.
      ctx.rig.bounds = ctx.island.bounds;
    }
    syncOverview();
    emitCard();
  };

  // --- Card ---
  const currentCard = (): Card | null => {
    if (!selected) return null;
    const c = card(root0(), ctx.content, selected.px, selected.pz);
    return c ? { ...c, error: selected.error } : null;
  };
  const emitCard = () => {
    const c = currentCard();
    if (c) for (const fn of cardListeners) fn(c);
  };
  const port = {
    subscribe(fn: (c: Card) => void) {
      cardListeners.add(fn);
      const c = currentCard();
      if (c) fn(c);
      return () => cardListeners.delete(fn);
    },
    confirm: () => confirm(),
    cancel: () => ctx.ui.close("parcels"),
  };

  const select = (px: number, pz: number) => {
    if (!frontier.some((p) => p.px === px && p.pz === pz)) return;
    selected = { px, pz, error: null };
    const c = parcelCenter(px, pz);
    ctx.rig.focus(c.x, 0, c.z, 6);
    ctx.audio.director.cue("ui.select");
    ctx.ui.open("parcels", { port });
  };

  const confirm = () => {
    if (!selected) return;
    const { px, pz } = selected;
    const expected = root0().islands[0]!.parcels.length;
    // The fog is detached first: the animation keeps running even if the command's sync drops it from the border list.
    fog.open(px, pz);
    const r = ctx.ui.dispatch({ type: "island.unlockParcel", payload: { island: 0, px, pz, expected } });
    if (!r.ok) {
      fog.abort(px, pz);
      selected = { px, pz, error: r.code };
      sync();
      ctx.audio.director.rejected(r.code);
      emitCard();
      return;
    }
    selected = null;
    ctx.ui.close("parcels");
    fog.rise(px, pz);
    ctx.audio.director.cue("event.parcel");
    if (!root0().player.settings.reducedEffects) ctx.audio.director.cue("event.confetti");
    navigator.vibrate?.([12, 40, 12]);
    ctx.log.event("parcels", "unlocked", { px, pz });
  };

  const claim = (px: number, pz: number) => {
    const k = `${px},${pz}`;
    const n = (taps.get(k) ?? 0) + 1;
    fog.poke(px, pz);
    if (n < DISCOVERY_TAPS) {
      taps.set(k, n);
      ctx.audio.director.cue("env.gather");
      return;
    }
    taps.delete(k);
    const r = ctx.store.dispatch({ type: "island.claimDiscovery", payload: { island: 0, px, pz } }, "player");
    if (!r.ok) {
      ctx.audio.director.rejected(r.code);
      return;
    }
    const found = r.events.find((e) => e.type === "island.discoveryFound")?.data as { kind?: string } | undefined;
    const items = r.events
      .filter((e) => e.type === "economy.granted")
      .map((e) => e.data as { id: string; n: number })
      .filter((d) => typeof d.id === "string" && typeof d.n === "number")
      .map((d) => ({ id: d.id, need: d.n, have: d.n }));
    ctx.audio.director.cue("ui.reward");
    ctx.ui.open("parcels", { reward: { kind: found?.kind ?? "", items } });
  };

  // --- Ground tap (passive listening: camera gestures are not disturbed) ---
  let down: { x: number; y: number; t: number; id: number } | null = null;
  const local = (e: PointerEvent) => {
    const r = ctx.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp };
  };
  const onDown = (e: PointerEvent) => {
    if (fog.opening) {
      fog.skip();
      return;
    }
    down = e.isPrimary ? { ...local(e), id: e.pointerId } : null;
  };
  const onUp = (e: PointerEvent) => {
    const d = down;
    down = null;
    if (!d || d.id !== e.pointerId || hidden || ctx.ui.panels.top()) return;
    const u = local(e);
    if (!isTap(d, u)) return;
    const ray = ctx.rig.screenRay(u.x, u.y, ctx.rig.current);
    if (ray.d.y > -1e-4) return;
    // Discovery marker (at ground level) first; then the fogged parcel (at sea level).
    const t0 = (0.3 - ray.o.y) / ray.d.y;
    const gx = ray.o.x + ray.d.x * t0;
    const gz = ray.o.z + ray.d.z * t0;
    const m = fog.markerAt(gx, gz);
    if (m) {
      claim(m[0], m[1]);
      return;
    }
    const [px, pz] = parcelAt(gx, gz);
    if (frontier.some((p) => p.px === px && p.pz === pz)) select(px, pz);
  };
  ctx.canvas.addEventListener("pointerdown", onDown);
  ctx.canvas.addEventListener("pointerup", onUp);

  // --- Overview button (D7: after the first parcel is unlocked) ---
  let overviewOff: (() => void) | null = null;
  const syncOverview = () => {
    const rules = root0().islands[0]!.parcels.length;
    const show = ctx.dev || rules > 4;
    if (show && !overviewOff) overviewOff = ctx.ui.hudSlots.add({ id: "overview", area: "side", icon: "icon.world.overview", labelKey: "ui.parcels.overview", order: 10, press: () => ctx.rig.toggleOverview() });
  };

  sync();
  const offStore = ctx.store.subscribe(sync);
  const offFrame = ctx.loop.onFrame((dt) => {
    const h = ctx.services.visit.active || ctx.services.photo.active;
    if (h !== hidden) {
      hidden = h;
      sync();
    }
    fog.update(dt);
    placeBalloons();
  });
  const offUi = ctx.ui.onEvent((e) => {
    if (e.type === "panel.closed" && e.id === "parcels") selected = null;
  });

  teardown = [
    offStore,
    offFrame,
    offUi,
    () => ctx.canvas.removeEventListener("pointerdown", onDown),
    () => ctx.canvas.removeEventListener("pointerup", onUp),
    () => overviewOff?.(),
    () => layer.remove(),
    () => fog.dispose(),
  ];
  (window as unknown as Record<string, unknown>)["__minikParcels"] = { select, confirm, claim, frontier: () => frontier };
}

registerFeature({
  id: "parcels",
  mount: mountParcels,
  dispose() {
    for (const f of teardown) f();
    teardown = [];
  },
});
