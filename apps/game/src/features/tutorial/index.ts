import { CONFIRMABLE } from "@minik/core";
import type { Intent, Point } from "@minik/input";
import { PoseProjector } from "@minik/render";
import type { Tutorial } from "@minik/schema";
import { hasPanel, NO_HINT, type HintPoint, type HintSource, type HintView } from "@minik/ui";
import { registerFeature, type GameContext } from "../../app/context";
import { FlyLayer } from "../avatar/fly";
import { groundHit } from "../avatar/ground";
import { getServices } from "../services";
import { allClosed, allRevealKeys, CAMERA_PASS_DELTA, CONTEXT_GAP_MS, CONTEXT_SHOW_SEC, CORE_DONE_FLAG, coreClosed, Ladder, loadSteps, parseTarget, plan, RevealQueue, rewardOf, stepState, uiSelectors, wantedProps, type Caps, type Finish, type HintTarget } from "./logic";
import { Props, type PropSpec } from "./props";
import { Wow } from "./wow";

/**
 * First-session tutorial (docs/61, docs/66 İP-14, İP-23). 33 steps in `packages/content/defs/tut`: a short
 * core (`tier: core`, ~8-10 min, on completion `hud.all` + `tut.core_done`) and contextual hints
 * (`tier: context`: one-time when the player reaches that spot, optional, self-dismissing; at least
 * `CONTEXT_GAP_MS` between hints). State lives in `player.flags` (`tut.on`, `tut.off`, `hud.*`, `<step>.done|skip|paid`). Steps advance
 * through existing commands and events (state condition or event name); without the creation editor, section D is skipped, and once the editor panel
 * is registered it advances with the same event names (`panel:creation`, `creation.*`). Hint ladder
 * 0/6/14/25/45 s (idle time, reset by player commands); HUD elements appear via a queue (>= 20 s apart,
 * 1 at a time). There is no text: finger ghost, ring, pictogram, sound and haptics.
 * `?tut=0`: tutorial off (full HUD), for e2e and development.
 */

const PANEL = "hint";
const SKIPPED_PANEL_IDS = new Set([PANEL]);
const VOICE_SLOT = "tut.voice";
const STEP = { camera: "tut.arrive.camera_03" } as const;
/** Nature objects on the starting island (position in 1/16 m): tree, tree, rock. */
const SEED_ITEMS = [
  { ref: "deco.plant.round_tree_01", x: -6, z: 2, yaw: 30 },
  { ref: "deco.plant.pine_tree_01", x: 5.5, z: 4.5, yaw: 200 },
  { ref: "deco.nature.rock_01", x: -5, z: -5, yaw: 100 },
];

let offs: Array<() => void> = [];

function mount(ctx: GameContext): void {
  const steps = loadSteps(ctx.content);
  const root = () => ctx.store.getRoot();
  const flag = (k: string) => root().player.flags[k] === true;
  if (steps.length === 0 || !flag("tut.on") || flag("tut.off")) return;
  const setFlag = (key: string, value = true) => void ctx.store.dispatch({ type: "tutorial.flag", payload: { key, value } }, "system");
  // Skip = finish: the core flags and the HUD elements unlocked by all steps (Notebook included) are set together.
  const skipAll = () => {
    setFlag("hud.all");
    for (const k of allRevealKeys(steps)) setFlag(k);
    setFlag(CORE_DONE_FLAG);
    setFlag("tut.off");
  };
  if (ctx.params.get("tut") === "0") {
    skipAll();
    return;
  }
  // The photo button stays hidden until the core is done (the HUD is empty on the first frame; docs/61 §3.3).
  let photoHidden = !flag("hud.all");
  ctx.services.photo.setEntryHidden(photoHidden);

  const reduced = () => root().player.settings.reducedMotion;
  const viewport = () => ({ width: ctx.canvas.clientWidth, height: ctx.canvas.clientHeight });
  const proj = new PoseProjector();
  const props = new Props(ctx.scene, (x, z) => ctx.island.heightAt(x, z));
  const fly = new FlyLayer(ctx.uiHost);
  const wow = new Wow(ctx.uiHost);
  const ladder = new Ladder();
  const queue = new RevealQueue();
  const signals = new Set<string>();
  const slotOffs: Array<() => void> = [];
  let dead = false;
  let dirty = true;
  let active: Tutorial | null = null;
  let reactive: Tutorial | null = null;
  let sampleIds: string[] = [];
  let prevIdle = 0;
  let bounceT = 0;
  let keyBase = 0;
  let ghost = false;
  let selected: number | null = null;
  let lastRedo = ctx.store.getState().session.redo.island.length;
  let wasVisiting = false;
  let camBase: number | null = null;
  let autoPlace = false;
  let autoFixed = false;
  let invalidNow = false;
  let wasInvalid = false;
  let shownSec = 0;
  let lastDismissMs: number | null = null;
  let gapOpened = true;

  // Opening fog: if the bottle is not finished, the island looks faded (docs/61 §3.4 A1).
  const bottle = steps[0];
  wow.reducedMotion = reduced();
  fly.reducedMotion = reduced();
  if (bottle && stepState(root().player.flags, bottle.id) === "open") wow.setHaze(true);

  // 2 trees + 1 rock to gather on the starting island (once; free, grants no CP). Positions are away from the fixed anchors.
  if (!flag("tut.seeded") && !flag("tut.core_done")) {
    // A position that falls into water (a non-open cell) is pulled toward the center.
    const items = SEED_ITEMS.map((it) => {
      let k = 1;
      while (k > 0.25 && ctx.island.heightAt(it.x * k, it.z * k) < 0) k -= 0.15;
      const x = it.x * k;
      const z = it.z * k;
      return { ref: it.ref, pos: [Math.round(x * 16), Math.max(0, Math.round(ctx.island.heightAt(x, z) * 16)), Math.round(z * 16)], yaw: it.yaw };
    });
    ctx.store.dispatch({ type: "tutorial.seedIsland", payload: { items } }, "system");
  }

  const caps = (): Caps => ({ editor: hasPanel("creation") || hasPanel("editor"), sampleIsland: sampleIds.length > 0 });
  const svc = getServices();
  void svc?.social.listSampleIslands().then((r) => {
    if (!r.ok) return;
    sampleIds = r.value.flatMap((c) => (c.ref.source === "sample" ? [c.ref.id] : []));
    dirty = true;
  });

  // ---------------------------------------------------------------- HUD slots
  const model = ctx.uiHandle.model;
  const voiceSlot = (attention: boolean) =>
    ctx.ui.hudSlots.add({
      id: VOICE_SLOT,
      area: "top",
      icon: "icon.tut.voice",
      labelKey: "ui.tut.voice",
      order: -50,
      attention,
      // When turned on it plays a murmur immediately (so you hear the button works); while on, a step hint sound plays at the start of each step and
      // when the character points (docs/adr/0008).
      press: () => {
        const on = !root().player.settings.voiceGuide;
        void ctx.ui.dispatch({ type: "settings.set", payload: { set: { voiceGuide: on } } });
        if (on) ctx.audio.director.cue("char.murmur");
      },
    });
  // A single element in the corner on the first frame: pulses gently once (attention), then stops. Only during the core.
  let voiceOn = !flag(CORE_DONE_FLAG);
  if (voiceOn) voiceSlot(true);
  let voiceCalm = false;
  const addSlot = (id: string, icon: string, labelKey: string, order: number, press: () => void) => {
    slotOffs.push(ctx.ui.hudSlots.add({ id, area: "side", icon, labelKey, order, press }));
  };
  let camSlots = false;
  const syncSlots = () => {
    if (flag("hud.cam") && !camSlots) {
      camSlots = true;
      addSlot("tut.cam_in", "icon.tut.zoom_in", "ui.tut.cam_in", -40, () => ctx.rig.zoomStep(1));
      addSlot("tut.cam_out", "icon.tut.zoom_out", "ui.tut.cam_out", -39, () => ctx.rig.zoomStep(-1));
      addSlot("tut.cam_rot", "icon.tut.rotate", "ui.tut.cam_rot", -38, () => ctx.rig.yawStep(1));
    }
  };

  // ---------------------------------------------------------------- screen points and targets
  const screenOf = (x: number, y: number, z: number): HintPoint | null => {
    proj.set(ctx.rig.current, viewport());
    const p = proj.project(x, y, z);
    const v = viewport();
    return p && p.x > 8 && p.y > 8 && p.x < v.width - 8 && p.y < v.height - 8 ? { x: p.x, y: p.y } : null;
  };
  const propKeyOf = (s: Tutorial): string | null => (s.spawn ? `${s.spawn.kind}:${s.spawn.at}:${s.spawn.asset ?? ""}` : null);

  const objectMatches = (t: HintTarget): Array<{ x: number; z: number }> => {
    const r = root();
    const out: Array<{ x: number; z: number }> = [];
    for (const o of r.islands[0]?.objects ?? []) {
      const ref = r.idTable[o[1]];
      if (!ref) continue;
      const def = ctx.content.get<{ tags?: string[]; gather?: unknown }>(ref);
      const ok = t.kind === "object" ? ref === t.key : t.key === "gather" ? !!def?.gather : (def?.tags ?? []).includes(t.key);
      if (ok) out.push({ x: o[2] / 16, z: o[4] / 16 });
    }
    return out;
  };

  const resolve = (t: HintTarget | null, step: Tutorial): HintPoint | null => {
    if (!t) return null;
    if (t.kind === "prop") {
      const k = propKeyOf(step);
      const c = k ? props.centerOf(k) : null;
      return c ? screenOf(c.x, c.y, c.z) : null;
    }
    if (t.kind === "ui") {
      for (const sel of uiSelectors(t.key)) {
        const el = ctx.uiHost.querySelector(sel);
        const r = el?.getBoundingClientRect();
        if (r && r.width > 0 && r.height > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 3 };
      }
      return null;
    }
    const list = objectMatches(t);
    if (!list.length) return null;
    const cx = ctx.rig.desired.tx;
    const cz = ctx.rig.desired.tz;
    const near = list.slice().sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))[0]!;
    return screenOf(near.x, 1.2, near.z);
  };

  /** World point of the target (camera pan, character gaze); null for a UI target. */
  const worldOf = (t: HintTarget | null, step: Tutorial): { x: number; z: number } | null => {
    if (!t || t.kind === "ui") return null;
    if (t.kind === "prop") {
      const k = propKeyOf(step);
      const c = k ? props.centerOf(k) : null;
      return c ? { x: c.x, z: c.z } : null;
    }
    return objectMatches(t)[0] ?? null;
  };

  // ---------------------------------------------------------------- step completion
  const celebrate = (s: Tutorial) => {
    if (!s.celebration) return;
    wow.show(s.celebration.includes("letter") ? "letter" : "sparkle");
    if (!root().player.settings.reducedEffects) ctx.audio.director.cue("event.confetti");
    navigator.vibrate?.(12);
  };
  /** A contextual hint closed: the gap before the next one can appear starts. */
  const markDismiss = () => {
    lastDismissMs = ctx.loop.playMs;
    gapOpened = false;
  };
  const finish = (f: Finish) => {
    const def = steps.find((s) => s.id === f.id);
    if (!def) return;
    const reward = f.state === "done" ? rewardOf(def) : {};

    const r = ctx.store.dispatch({ type: "tutorial.finish", payload: { id: f.id, state: f.state, ...reward } }, "system");
    if (!r.ok) {
      ctx.log.event("tutorial", "finish_rejected", { id: f.id, code: r.code });
      return;
    }
    ctx.log.event("tutorial", "step", { id: f.id, state: f.state });
    if (f.state !== "done") return;
    celebrate(def);
    if (def.revealNow[0] && !flag(def.revealNow[0])) setFlag(queue.now(def.revealNow[0], ctx.loop.playMs));
  };

  const run = () => {
    const contextOk = lastDismissMs === null || ctx.loop.playMs - lastDismissMs >= CONTEXT_GAP_MS;
    const p = plan(root(), steps, new Set(signals), caps(), ctx.content, contextOk);
    signals.clear();
    for (const f of p.finish) finish(f);
    const r = root();
    props.sync(wantedProps(r, steps, caps(), ctx.content));
    // HUD elements of finished and unlocked steps enter the queue (stays consistent across close/reopen).
    for (const s of steps) {
      const st = stepState(r.player.flags, s.id);
      if (st !== "open" || s === p.active) queue.enqueue([...s.reveals, ...(st !== "open" ? s.revealNow : [])], flag);
    }
    // The HUD element targeted by the active step appears without waiting for the gap (the child must be able to do the step).
    const need = p.active ? parseTarget(p.active.hints[0]?.target) : null;
    if (need && need.kind === "ui" && need.key.startsWith("hud.") && !flag(need.key)) setFlag(queue.now(need.key, ctx.loop.playMs));
    if (p.active !== active) {
      active = p.active;
      ladder.reset();
      prevIdle = 0;
      keyBase += 10;
      camBase = null;
      autoPlace = false;
      shownSec = 0;
      // At step start, if voice guidance is on, the step hint sound (murmur) plays.
      if (active && root().player.settings.voiceGuide) ctx.audio.director.cue("char.murmur");
    }
    // Core done: the full basic HUD opens; contextual hints continue.
    if (!flag(CORE_DONE_FLAG) && coreClosed(r, steps)) {
      setFlag(CORE_DONE_FLAG);
      setFlag("hud.all");
    }
    if (allClosed(r, steps)) setFlag("tut.off");
  };

  // ---------------------------------------------------------------- signals
  const signal = (name: string) => {
    signals.add(name);
    dirty = true;
  };
  offs.push(
    ctx.store.events.subscribe((e, origin) => {
      if (origin === "replay") return;
      // Every player command resets the ladder; the tutorial's own (system) commands do not.
      if (origin !== "system") ladder.reset();
      signal(e.type);
    }),
    ctx.store.subscribe((s) => {
      const n = s.session.redo.island.length;
      if (n > lastRedo) signal("tut.undone");
      lastRedo = n;
      dirty = true;
    }),
    ctx.ui.onEvent((e) => {
      if (e.type === "panel.opened" && !SKIPPED_PANEL_IDS.has(e.id)) {
        signal(`panel:${e.id}`);
        ladder.reset();
      } else if (e.type === "custom") signal(e.name);
    }),
    ctx.placement.onStatus((s) => {
      ghost = s.status !== "NONE";
      selected = s.selected;
      invalidNow = ghost && !(CONFIRMABLE as ReadonlySet<string>).has(s.status);
      if (invalidNow && !wasInvalid) signal("tut.placement_invalid");
      if (!invalidNow && wasInvalid && ghost) signal("tut.placement_fixed");
      wasInvalid = invalidNow;
      // "Do it for me": when the ghost arrives, confirm it if valid; otherwise nudge it once to the nearest valid spot.
      if (autoPlace && ghost) {
        if (!invalidNow) {
          autoPlace = false;
          ctx.placement.confirm();
        } else if (!autoFixed && s.fixes.length > 0) {
          autoFixed = true;
          ctx.placement.applyFix(0);
        }
      }
      if (!ghost) autoPlace = false;
    }),
  );

  // Reaction: whether the visible reactive step (invalid placement) is open.
  const reactiveStep = steps.find((s) => s.mode === "reactive") ?? null;
  const syncReactive = () => {
    if (!reactiveStep) return;
    const st = stepState(root().player.flags, reactiveStep.id);
    if (st !== "open") {
      reactive = null;
      return;
    }
    if (invalidNow && !reactive) {
      reactive = reactiveStep;
      ladder.reset();
      prevIdle = 0;
      keyBase += 10;
    } else if (!invalidNow && reactive) {
      reactive = null;
      if (wasInvalid === false && ghost) finish({ id: reactiveStep.id, state: "done" });
    }
  };

  // ---------------------------------------------------------------- world taps
  const tapProp = (at: Point): string | null => {
    proj.set(ctx.rig.current, viewport());
    let best: { key: string; d: number } | null = null;
    for (const p of props.all()) {
      if (p.leaving || p.spec.kind === "ring") continue;
      const c = props.centerOf(p.spec.key);
      const sp = c ? proj.project(c.x, c.y, c.z) : null;
      if (!sp) continue;
      const rad = Math.max(40, proj.pxPerM(sp.depth) * 0.95);
      const d = Math.hypot(sp.x - at.x, sp.y - at.y);
      if (d <= rad && (!best || d < best.d)) best = { key: p.spec.key, d };
    }
    return best?.key ?? null;
  };

  const onPropTap = (spec: PropSpec): void => {
    const p = props.get(spec.key);
    if (!p) return;
    switch (spec.kind) {
      case "bottle":
        p.open();
        wow.clearHaze();
        ctx.audio.director.cue("build.unbox");
        navigator.vibrate?.(10);
        signal("tut.bottle_opened");
        break;
      case "chest":
        p.open();
        ctx.audio.director.cue("build.unbox");
        navigator.vibrate?.(18);
        signal("tut.chest_opened");
        break;
      case "gift_box":
        if (spec.asset && !ghost) {
          model.beginPlace(spec.asset);
          ctx.audio.director.cue("ui.tap");
        }
        break;
      case "invite_bottle": {
        const id = sampleIds[0];
        if (id && ctx.services.visit.enterSample(id)) {
          p.open();
          ctx.audio.director.cue("ui.reward");
        }
        break;
      }
      default:
        break;
    }
  };

  /** Ground tap: walking to the ring and the chest (the avatar feature walks the character). */
  const onGroundTap = (at: Point): void => {
    proj.set(ctx.rig.current, viewport());
    const g = groundHit(proj.ray(at.x, at.y), (x, z) => Math.max(0, ctx.island.heightAt(x, z)));
    if (!g) return;
    for (const p of props.all()) {
      if (p.leaving) continue;
      if (p.spec.kind === "ring" && Math.hypot(p.x - g.x, p.z - g.z) <= 2.2) signal("tut.ring_reached");
      if (p.spec.kind === "chest" && Math.hypot(p.x - g.x, p.z - g.z) <= 3.5) signal("tut.chest_near");
    }
  };

  const inter = ctx.interactions;
  const origHandle = inter.handleIntent;
  inter.handleIntent = function (this: typeof inter, i: Intent): boolean {
    // Every player input (tap, camera movement) resets the ladder.
    if (i.type !== "cam.pan.end" && i.type !== "cam.two.end") ladder.reset();
    if (i.type === "tap" && !i.double && !ghost && !ctx.services.photo.active && !ctx.services.visit.active) {
      const key = tapProp(i.at);
      const spec = key ? props.get(key)?.spec : undefined;
      // While an object is selected only the gift box tap passes (the box still opens if a previous building stayed selected).
      if (spec && (selected === null || spec.kind === "gift_box")) {
        if (selected !== null) ctx.placement.cancel();
        onPropTap(spec);
        return true;
      }
      if (selected === null && i.target === "ground") onGroundTap(i.at);
    }
    return origHandle.call(inter, i);
  };
  offs.push(() => {
    inter.handleIntent = origHandle;
  });

  // ---------------------------------------------------------------- skip and "do it for me"
  const teardown = () => {
    if (dead) return;
    dead = true;
    ctx.services.photo.setEntryHidden(false);
    ctx.ui.close(PANEL);
    props.dispose();
    wow.dispose();
    fly.dispose();
    for (const f of slotOffs.splice(0)) f();
    ctx.ui.hudSlots.remove(VOICE_SLOT);
  };
  const stepNow = (): Tutorial | null => reactive ?? active;
  const listeners = new Set<() => void>();
  let view: HintView = NO_HINT;
  let viewKey = "";
  const source: HintSource = {
    view: () => view,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    skip(all) {
      if (all) {
        skipAll();
        return;
      }
      const s = stepNow();
      if (s) {
        finish({ id: s.id, state: "skipped" });
        if (s.tier === "context" && s.mode !== "reactive") markDismiss();
      }
      reactive = null;
      dirty = true;
    },
    doIt() {
      const s = stepNow();
      if (!s) return;
      ladder.reset();
      const k = propKeyOf(s);
      const spec = k ? props.get(k)?.spec : undefined;
      if (spec) {
        if (spec.kind === "gift_box") {
          autoPlace = true;
          autoFixed = false;
        }
        onPropTap(spec);
        if (spec.kind === "ring") signal("tut.ring_reached");
        return;
      }
      const t = parseTarget(s.hints[0]?.target);
      if (t?.kind === "ui") {
        for (const sel of uiSelectors(t.key)) {
          const el = ctx.uiHost.querySelector<HTMLElement>(sel);
          if (el) {
            el.click();
            return;
          }
        }
      }
    },
  };
  const publish = (next: HintView) => {
    const k = JSON.stringify(next);
    if (k === viewKey) return;
    viewKey = k;
    view = next;
    for (const fn of [...listeners]) fn();
  };
  ctx.ui.open(PANEL, { source });

  // ---------------------------------------------------------------- frame
  const busy = (): boolean => {
    const panelOpen = model.panels.some((p) => !SKIPPED_PANEL_IDS.has(p.id));
    const placingBox = ghost && !!active?.spawn && active.spawn.kind === "gift_box";
    return panelOpen || ctx.services.photo.active || ctx.services.visit.active || (ghost && !placingBox && !reactive);
  };

  const computeView = (): HintView => {
    const s = stepNow();
    if (!s) return NO_HINT;
    const reached = ladder.reached(s.hints);
    const has = (k: Tutorial["hints"][number]["kind"]) => reached.find((h) => h.kind === k);
    let target = parseTarget(s.hints[0]?.target);
    // The box is in hand as a ghost: target is the confirm button.
    if (ghost && active === s && s.spawn?.kind === "gift_box") target = { kind: "ui", key: "place.confirm" };
    const at = resolve(target, s);
    const f = has("ghost_finger");
    const gesture = ghost && s.spawn?.kind === "gift_box" ? "tap" : f?.gesture === "tap_then_drag" ? "tap" : (f?.gesture ?? "tap");
    const key = keyBase + reached.length;
    return {
      at,
      to: null,
      finger: at && f ? gesture : null,
      ring: !!at && !!has("object_wiggle"),
      doIt: !!at && !!has("offer_do_it_for_me") && (!!propKeyOf(s) || target?.kind === "ui"),
      skipBounce: bounceT > 0,
      // If the contextual hint is not visible (target not on screen), the skip button does not appear either.
      skip: s.tier === "core" || s.mode === "reactive" || !!at,
      key,
    };
  };

  const stepsOne = () => {
    const wiggle = new Set<string>();
    const s = stepNow();
    if (s && !busy()) {
      const k = propKeyOf(s);
      if (k && ladder.reached(s.hints).some((h) => h.kind === "object_wiggle")) wiggle.add(k);
    }
    return wiggle;
  };

  offs.push(
    ctx.loop.onFrame((dt) => {
      if (dead) return;
      if (flag("tut.off")) {
        teardown();
        return;
      }
      if (photoHidden && flag("hud.all")) {
        photoHidden = false;
        ctx.services.photo.setEntryHidden(false);
      }
      if (voiceOn && flag(CORE_DONE_FLAG)) {
        voiceOn = false;
        ctx.ui.hudSlots.remove(VOICE_SLOT);
      }
      wow.reducedMotion = fly.reducedMotion = reduced();
      if (dirty) {
        dirty = false;
        run();
        syncSlots();
      }
      syncReactive();
      // HUD reveal queue: 1 at a time, >= 20 s apart.
      const k = queue.next(ctx.loop.playMs, flag);
      if (k) setFlag(k);
      // The corner speaker's "single pulse" fades after the first 4 s.
      if (voiceOn && !voiceCalm && ctx.loop.playMs > 4000) {
        voiceCalm = true;
        voiceSlot(false);
      }
      // Visit edges: entering the sample island and returning home.
      const visiting = ctx.services.visit.active;
      if (visiting && !wasVisiting) signal("tut.sample_visited");
      if (!visiting && wasVisiting) signal("tut.sample_returned");
      wasVisiting = visiting;
      // Camera step: a 20% change in distance.
      if (active?.id === STEP.camera) {
        const d = ctx.rig.desired.dist;
        if (camBase === null) camBase = d;
        else if (Math.abs(d - camBase) / camBase >= CAMERA_PASS_DELTA) signal("tut.camera_zoomed");
      }
      // Ladder.
      const s = stepNow();
      const b = busy();
      prevIdle = ladder.idle;
      ladder.tick(dt, b);
      if (s && !b) {
        for (const h of ladder.crossed(s.hints, prevIdle)) {
          const t = parseTarget(h.target ?? s.hints[0]?.target);
          const w = worldOf(t, s);
          if (h.kind === "character_point") {
            if (w) ctx.ui.emit("avatar.look", w);
            if (root().player.settings.voiceGuide) ctx.audio.director.cue("char.exclaim");
          } else if (h.kind === "camera_nudge" && w && !ctx.services.photo.active) ctx.rig.focus(w.x, 0, w.z, 1e6);
          if (h.afterIdleSec >= 25 && bounceT <= 0) bounceT = 0.75;
        }
      }
      if (bounceT > 0) bounceT -= dt;
      props.update(dt, stepsOne(), reduced());
      fly.frame(dt * 1000);
      wow.frame(dt);
      publish(computeView());
      // Contextual hint: once it has been visible long enough with the target on screen, it counts as shown once and closes (not mandatory).
      if (!reactive && active?.tier === "context" && !b && view.at) {
        shownSec += dt;
        if (shownSec >= CONTEXT_SHOW_SEC) {
          finish({ id: active.id, state: "skipped" });
          markDismiss();
          dirty = true;
        }
      }
      // When the contextual gap elapses, reschedule for the next hint.
      if (lastDismissMs !== null && !gapOpened && ctx.loop.playMs - lastDismissMs >= CONTEXT_GAP_MS) {
        gapOpened = true;
        dirty = true;
      }
    }),
  );

  offs.push(teardown);
  offs.push(() => {
    for (const f of slotOffs.splice(0)) f();
    ctx.ui.hudSlots.remove(VOICE_SLOT);
  });

  if (ctx.dev) (window as unknown as Record<string, unknown>)["__minikTut"] = { steps, props, signal, run: () => void (dirty = true), screen: (k: string) => { const c = props.centerOf(k); return c ? screenOf(c.x, c.y, c.z) : null; }, get active() { return active; }, ladder, queue };
}

registerFeature({
  id: "tutorial",
  mount,
  dispose() {
    for (const f of offs.reverse()) f();
    offs = [];
  },
});
