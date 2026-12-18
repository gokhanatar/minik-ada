import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import type { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { world, type Store } from "@minik/core";
import { DIAL_BLEND_SEC, particleRate, PHASE_BLEND_SEC, SkyView, skyLook } from "@minik/render";
import { registerFeature, type GameContext } from "../../app/context";
import { deviceDate, runPendingEvents } from "./events";
import { lampPoints, type DefLite } from "./lamps";

/**
 * World time view (docs/08 §3.12, docs/35 §3.4, K16): `world.skyState` (game clock) ->
 * sun, hemispheric light, sky/fog color, night lanterns, weather particles. When the phase changes
 * `world.sync` is written (the audio director takes the music phase from `world.dayPhase`). The Sky Dial
 * HUD button appears with Observatory access. Calendar events at startup and on return to foreground.
 */

let teardown: Array<() => void> = [];

function seasonLook(store: Store, override: string | null): world.Season | null {
  const d = deviceDate(new Date(), override);
  return world.season(store.getRoot(), d).look;
}

function mountWorldTime(ctx: GameContext): void {
  const sun = ctx.scene.getLightByName("sun") as DirectionalLight | null;
  const hemi = ctx.scene.getLightByName("hemi") as HemisphericLight | null;
  if (!sun || !hemi) throw new Error("sky lights missing");
  const sky = new SkyView(ctx.scene, sun, hemi);
  const dateOverride = ctx.dev ? ctx.params.get("date") : null;
  let look = seasonLook(ctx.store, dateOverride);
  let last: { phase: string; weather: string; override: boolean } | null = null;
  let lastObjects: unknown = null;
  let dialBlend = false;

  const state = () => world.skyState(ctx.store.getRoot(), ctx.loop.playMs, look);

  const syncWorld = () => {
    const r = ctx.store.dispatch({ type: "world.sync", payload: { look } }, "system");
    if (!r.ok) ctx.log.event("world", "sync_rejected", { code: r.code });
  };

  // 4 Hz, not per frame: phase/weather changes and in-phase drift (lanterns one by one).
  const tick = () => {
    const s = state();
    const l = skyLook(s.phase, s.t, s.weather);
    const changed = !last || last.phase !== s.phase || last.weather !== s.weather;
    if (changed) {
      sky.setTarget(l, !last ? 0 : dialBlend || s.phaseOverride !== last.override ? DIAL_BLEND_SEC : PHASE_BLEND_SEC);
      dialBlend = false;
      const settings = ctx.store.getRoot().player.settings;
      sky.setWeather(s.weather, particleRate(s.weather, settings.reducedEffects, settings.reducedMotion));
      const w = ctx.store.getRoot().world as { dayPhase?: string; weather?: string };
      if (last && (w.dayPhase !== s.phase || w.weather !== s.weather)) syncWorld();
      last = { phase: s.phase, weather: s.weather, override: s.phaseOverride };
      emitDial();
    } else sky.retarget(l);
  };

  const refreshLamps = () => {
    const objs = ctx.store.getRoot().islands[0]?.objects;
    if (objs === lastObjects) return;
    lastObjects = objs;
    sky.setLamps(lampPoints(ctx.store.getRoot(), (id) => ctx.content.get<DefLite>(id)));
  };

  // --- Sky Dial ---
  const dialListeners = new Set<(v: unknown) => void>();
  const dialView = () => {
    const root = ctx.store.getRoot();
    const access = world.skyDialAccess(root, ctx.content);
    const s = state();
    return {
      phase: root.meta.clock.phaseOverride ?? "auto",
      weather: root.meta.clock.weatherOverride ?? "auto",
      nowPhase: s.phase,
      nowWeather: s.weather,
      phaseOpen: access.phase,
      weathers: access.weathers,
    };
  };
  const emitDial = () => {
    if (dialListeners.size === 0) return;
    const v = dialView();
    for (const fn of dialListeners) fn(v);
  };
  const setDial = (phase: string, weather: string) => {
    const r = ctx.store.dispatch({ type: "world.setSkyDial", payload: { phase, weather } }, "player");
    if (!r.ok) {
      ctx.audio.director.rejected(r.code);
      return;
    }
    dialBlend = true;
    ctx.audio.director.cue("ui.select");
    syncWorld();
    tick();
  };
  const dialPort = {
    subscribe(fn: (v: unknown) => void) {
      dialListeners.add(fn);
      fn(dialView());
      return () => dialListeners.delete(fn);
    },
    setPhase: (p: string) => setDial(p, ctx.store.getRoot().meta.clock.weatherOverride ?? "auto"),
    setWeather: (w: string) => setDial(ctx.store.getRoot().meta.clock.phaseOverride ?? "auto", w),
  };
  let dialOff: (() => void) | null = null;
  const syncDialSlot = () => {
    const v = dialView();
    const show = v.phaseOpen || v.weathers.length > 0;
    if (show && !dialOff) dialOff = ctx.ui.hudSlots.add({ id: "sky", area: "side", icon: "icon.sky.dial", labelKey: "ui.sky.hud", order: 30, press: () => ctx.ui.open("sky", { port: dialPort }) });
    else if (!show && dialOff) {
      dialOff();
      dialOff = null;
    }
  };

  // The Sky panel from the building action strip (features/buildings/actions.ts).
  const offDialOpen = ctx.ui.onEvent((ev) => {
    if (ev.type === "custom" && ev.name === "sky.open") ctx.ui.open("sky", { port: dialPort });
  });

  // --- Calendar events ---
  const events = () => runPendingEvents(ctx.store, ctx.content, deviceDate(new Date(), dateOverride), (ev, data) => ctx.log.event("event", ev, data));

  tick();
  refreshLamps();
  syncDialSlot();
  events();
  const offStore = ctx.store.subscribe(() => {
    refreshLamps();
    syncDialSlot();
    emitDial();
  });
  const offSim = ctx.loop.onSimTick(() => tick());
  const offFrame = ctx.loop.onFrame((dt) => {
    if (sky.suspended !== ctx.services.photo.active) sky.suspended = ctx.services.photo.active;
    const c = ctx.rig.current;
    sky.update(dt, { x: c.tx, y: c.ty, z: c.tz });
  });
  const onVisible = () => {
    if (document.hidden) return;
    look = seasonLook(ctx.store, dateOverride);
    events();
  };
  document.addEventListener("visibilitychange", onVisible);

  teardown = [offDialOpen, offStore, offSim, offFrame, () => document.removeEventListener("visibilitychange", onVisible), () => dialOff?.(), () => sky.dispose()];
  (window as unknown as Record<string, unknown>)["__minikSky"] = { sky, state, setDial, events };
}

registerFeature({
  id: "world-time",
  mount: mountWorldTime,
  dispose() {
    for (const f of teardown) f();
    teardown = [];
  },
});
