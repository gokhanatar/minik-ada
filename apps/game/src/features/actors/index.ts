import { npc, pet } from "@minik/core";
import { ActorsView, createPaletteMaterial, npcLook, resourceMesh, type BubbleInput, type NpcLook, type NpcViewInput } from "@minik/render";
import type { Npc, SaveRoot } from "@minik/schema";
import { registerFeature, type GameContext } from "../../app/context";
import { BubbleLayer } from "./bubble-layer";
import {
  cellCenterM,
  classifyPress,
  defOfKey,
  isVisitorKey,
  offerDue,
  petIdOfUid,
  petInputs,
  pickTarget,
  rewardPreview,
  seaDirection,
  sitsAt,
  unlockable,
  uToM,
  variantOf,
  viewRectFrom,
  type ScreenTarget,
} from "./logic";

/**
 * NPCs and animals in the world (docs/66 İP-06; plan §3.6-3.7, docs/20, docs/21). Sim tick (4 Hz):
 * unlocks NPCs whose condition is met (`npc.unlock`), makes a request when the action counter fills
 * (`npc.offerRequest`), simulates visible NPCs (`npcSimulate`; off-camera ones are not simulated),
 * computes animal poses (`petPoses`). The frame hook drives the view and positions the world-space bubbles
 * and touch targets. Tap a bubble -> `npc.completeRequest`; long press ->
 * `npc.declineRequest`; tap a resident whose story is ready -> `npc.advanceStory`; tap an animal -> `pet.interact`.
 *
 * If the player character (İP-04) reports its position via the `character.moved` custom event (`{ cx, cz, facing }`),
 * the following animal tracks it; without reports it tracks the camera focus.
 */

const ISLAND = 0;

let off: Array<() => void> = [];

type CharacterCell = { cell: [number, number]; facing?: 0 | 1 | 2 | 3 };

function mount(ctx: GameContext): void {
  const { store, content } = ctx;
  const material = createPaletteMaterial(ctx.scene);
  const view = new ActorsView(ctx.scene, material, {
    terrainHeight: (x, z) => ctx.island.heightAt(x, z),
    modelFor: (ref) => resourceMesh(ref) ?? (content.get(ref) ? ctx.objects.meshFor(ref, 1) : null),
    reducedMotion: store.getRoot().player.settings.reducedMotion,
  });
  const sim = npc.createNpcSim(content, ISLAND);
  const parts = content.withPrefix("cpart").map((id) => content.get(id)).filter((p): p is NonNullable<typeof p> => !!p) as unknown as Parameters<typeof npcLook>[0];
  const looks = new Map<string, NpcLook>();
  const lookFor = (defId: string, variant: number): NpcLook | null => {
    const k = `${defId}|${variant}`;
    let l = looks.get(k);
    if (!l) {
      const def = content.get<Npc>(defId);
      if (!def) return null;
      l = npcLook(parts, def.appearance, variant);
      looks.set(k, l);
    }
    return l;
  };

  let player: CharacterCell | null = null;
  let lastUnlockRoot: SaveRoot | null = null;
  let lastOfferTried = -1;
  const requests = new Map<string, { rid: number; ready: boolean; labelKey: string }>();
  const storyReady = new Set<string>();

  const cam = () => {
    const c = ctx.scene.activeCamera;
    return c ? { x: c.globalPosition.x, y: c.globalPosition.y, z: c.globalPosition.z } : { x: 0, y: 10, z: 0 };
  };
  const islandCenter = () => {
    const b = ctx.island.bounds;
    return { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 };
  };
  const arrivalM = () => {
    const a = sim.derived?.arrival;
    if (a) return { x: cellCenterM(a[0]), z: cellCenterM(a[1]) };
    const b = ctx.island.bounds;
    return { x: (b.minX + b.maxX) / 2, z: b.minZ + 0.5 };
  };

  const dispatchSystem = (type: string, payload: unknown) => store.dispatch({ type, payload } as Parameters<typeof store.dispatch>[0], "system");

  // ---------------------------------------------------------------- sim tick (4 Hz)
  const tick = () => {
    if (ctx.services.visit.active) {
      view.syncNpcs([]);
      view.syncPets([]);
      view.setBubbles([]);
      requests.clear();
      return;
    }
    let root = store.getRoot();
    if (root !== lastUnlockRoot) {
      for (const id of unlockable(root, content)) dispatchSystem("npc.unlock", { npc: id });
      root = store.getRoot();
      lastUnlockRoot = root;
    }
    if (offerDue(root, lastOfferTried)) {
      lastOfferTried = root.meta.seq;
      dispatchSystem("npc.offerRequest", { island: ISLAND });
      root = store.getRoot();
      lastUnlockRoot = root;
    }
    const rig = ctx.rig;
    const w = ctx.canvas.clientWidth;
    const h = ctx.canvas.clientHeight;
    const focus = { x: rig.current.tx, z: rig.current.tz };
    const rect = viewRectFrom(
      [rig.groundPoint(0, 0), rig.groundPoint(w, 0), rig.groundPoint(0, h), rig.groundPoint(w, h)],
      focus,
      Math.max(12, rig.current.dist),
    );
    const actors = npc.npcSimulate(root, sim, 1, { view: rect, focus: [Math.floor(focus.x), Math.floor(focus.z)], animatedMax: npc.ANIMATED_MAX });
    const inputs: NpcViewInput[] = [];
    for (const a of actors) {
      const look = lookFor(a.defId, variantOf(root, a.key));
      if (!look) continue;
      inputs.push({ key: a.key, look, x: uToM(a.x), z: uToM(a.z), state: a.state, animated: a.animated, sit: sitsAt(a) });
    }
    view.syncNpcs(inputs);

    const me: CharacterCell = player ?? { cell: [Math.floor(focus.x), Math.floor(focus.z)] };
    const poses = pet.petPoses(root, content, { player: me, islandIx: ISLAND, ...(sim.nav ? { nav: sim.nav } : {}) });
    view.syncPets(petInputs(root, content, poses));

    requests.clear();
    storyReady.clear();
    const bubbles: BubbleInput[] = [];
    for (const r of npc.npcOpenRequests(root, content, ISLAND)) {
      requests.set(r.npc, { rid: r.rid, ready: r.ready, labelKey: r.labelKey });
      bubbles.push({ key: r.npc, picture: r.picture, spec: { kind: "request", count: r.count, have: r.have, ready: r.ready, pictogram: r.pictogram, reward: rewardPreview(root, content, r.npc) } });
    }
    for (const a of actors) {
      if (isVisitorKey(a.key) || requests.has(a.key) || a.state === "Asleep") continue;
      if (!npc.npcStoryReady(root, content, a.defId, ISLAND)) continue;
      storyReady.add(a.key);
      bubbles.push({ key: a.key, picture: "", spec: { kind: "story", count: 1, have: 0, ready: true, reward: { coin: false, recipe: false } } });
    }
    view.setBubbles(bubbles);
  };

  // ---------------------------------------------------------------- actions
  const complete = (key: string) => {
    const req = requests.get(key);
    if (!req) return;
    const r = ctx.ui.dispatch({ type: "npc.completeRequest", payload: { rid: req.rid, island: ISLAND } });
    if (r.ok) view.bubblePulse(key);
    else view.bubbleShake(key);
  };
  const decline = (key: string) => {
    const req = requests.get(key);
    if (!req) return;
    ctx.ui.dispatch({ type: "npc.declineRequest", payload: { rid: req.rid } });
  };
  const story = (key: string) => {
    const r = ctx.ui.dispatch({ type: "npc.advanceStory", payload: { npc: defOfKey(key), island: ISLAND } });
    if (!r.ok) view.bubbleShake(key);
  };
  const pressBubble = (key: string, kind: "tap" | "hold") => {
    if (storyReady.has(key)) {
      if (kind === "tap") story(key);
      return;
    }
    if (kind === "tap") complete(key);
    else decline(key);
  };
  const tapNpc = (key: string) => {
    if (storyReady.has(key)) return story(key);
    if (requests.has(key)) return complete(key);
    const c = cam();
    view.lookAt(key, c.x, c.z);
    view.joy(key);
  };
  const tapPet = (uid: number) => {
    const id = petIdOfUid(store.getRoot(), uid);
    view.petReact(uid);
    if (id) ctx.ui.dispatch({ type: "pet.interact", payload: { pet: id, kind: "pet" } });
  };

  // ---------------------------------------------------------------- events
  const layer = new BubbleLayer(ctx.uiHost, {
    label: (key) => (storyReady.has(key) ? ctx.i18n.t("ui.actors.bubble.story") : ctx.i18n.t("ui.actors.bubble.give")),
    caption: (key) => {
      if (!store.getRoot().player.settings.labels) return null;
      const req = requests.get(key);
      return req && ctx.i18n.has(req.labelKey) ? ctx.i18n.t(req.labelKey) : null;
    },
    press: pressBubble,
    hold: (key, k) => view.bubbleHold(key, k),
  });

  const offEvents = store.events.subscribe((e) => {
    const d = e.data as Record<string, unknown>;
    const key = typeof d["npc"] === "string" ? (d["npc"] as string) : "";
    switch (e.type) {
      case "npc.requestOffered":
        if (isVisitorKey(key)) {
          const at = arrivalM();
          view.arrive(key, at, seaDirection(at, islandCenter()));
        }
        break;
      case "npc.unlocked":
        if (d["kind"] === "resident") {
          const at = arrivalM();
          view.arrive(key, at, seaDirection(at, islandCenter()));
        }
        break;
      case "npc.requestCompleted": {
        view.joy(key);
        const p = view.npcPosition(key);
        if (p) layer.reward(view.project(p.x, p.y + 1.6, p.z, ctx.canvas.clientWidth, ctx.canvas.clientHeight), typeof d["recipe"] === "string");
        if (isVisitorKey(key)) {
          const at = arrivalM();
          view.depart(key, at, seaDirection(at, islandCenter()));
        }
        break;
      }
      case "npc.requestDeclined":
        if (isVisitorKey(key)) {
          const at = arrivalM();
          view.depart(key, at, seaDirection(at, islandCenter()));
        }
        break;
      case "npc.storyAdvanced":
        view.joy(key);
        break;
      default:
        break;
    }
  });

  // Tap on an NPC/animal: listens without blocking the canvas tap (a ground tap is harmless).
  let down: { x: number; y: number; t: number } | null = null;
  const onDown = (ev: PointerEvent) => {
    down = ev.isPrimary ? { x: ev.offsetX, y: ev.offsetY, t: performance.now() } : null;
  };
  const onUp = (ev: PointerEvent) => {
    if (!down || !ev.isPrimary || ctx.services.visit.active || ctx.services.photo.active) return;
    const kind = classifyPress(performance.now() - down.t, Math.hypot(ev.offsetX - down.x, ev.offsetY - down.y));
    down = null;
    if (kind !== "tap") return;
    const hit = pickTarget(screenTargets(), ev.offsetX, ev.offsetY);
    if (!hit) return;
    if (hit.kind === "pet") tapPet(Number(hit.key));
    else if (hit.kind === "npc") tapNpc(hit.key);
  };
  ctx.canvas.addEventListener("pointerdown", onDown, { passive: true });
  ctx.canvas.addEventListener("pointerup", onUp, { passive: true });

  const screenTargets = (): ScreenTarget[] => {
    const w = ctx.canvas.clientWidth;
    const h = ctx.canvas.clientHeight;
    const wpp = Math.max(1e-4, ctx.rig.worldPerPixel());
    const out: ScreenTarget[] = [];
    for (const t of view.hitTargets()) {
      if (t.kind === "bubble") continue;
      const p = view.project(t.x, t.y, t.z, w, h);
      if (p) out.push({ kind: t.kind, key: t.key, x: p.x, y: p.y, r: Math.max(26, t.r / wpp) });
    }
    return out;
  };

  const offCharacter = ctx.ui.onEvent((e) => {
    if (e.type !== "custom" || e.name !== "character.moved") return;
    const cx = e.data["cx"];
    const cz = e.data["cz"];
    const f = e.data["facing"];
    if (typeof cx === "number" && typeof cz === "number") player = { cell: [Math.floor(cx), Math.floor(cz)], ...(f === 0 || f === 1 || f === 2 || f === 3 ? { facing: f } : {}) };
  });

  const offFrame = ctx.loop.onFrame((dt, nowMs) => {
    view.reducedMotion = store.getRoot().player.settings.reducedMotion;
    view.update(dt * 1000, cam());
    const w = ctx.canvas.clientWidth;
    const h = ctx.canvas.clientHeight;
    const wpp = Math.max(1e-4, ctx.rig.worldPerPixel());
    const spots = [];
    for (const t of view.hitTargets()) {
      if (t.kind !== "bubble") continue;
      const p = view.project(t.x, t.y, t.z, w, h);
      if (p) spots.push({ key: t.key, x: p.x, y: p.y, r: Math.max(30, t.r / wpp) });
    }
    layer.layout(spots, nowMs, ctx.services.visit.active || ctx.services.photo.active);
  });
  const offTick = ctx.loop.onSimTick(tick);
  view.setQualityScale(ctx.quality.actorScale);
  const offQuality = ctx.quality.onChange((_level, scale) => view.setQualityScale(scale));

  // Developer/verification access (benchmark: budget counters).
  (window as unknown as Record<string, unknown>)["__minikActors"] = { view, sim, stats: () => view.stats() };

  off = [
    offQuality,
    offTick,
    offFrame,
    offEvents,
    offCharacter,
    () => ctx.canvas.removeEventListener("pointerdown", onDown),
    () => ctx.canvas.removeEventListener("pointerup", onUp),
    () => layer.dispose(),
    () => view.dispose(),
    () => material.dispose(),
  ];
}

registerFeature({
  id: "actors",
  mount,
  dispose() {
    for (const f of off) f();
    off = [];
  },
});
