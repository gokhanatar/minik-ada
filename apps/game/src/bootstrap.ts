import "./babylon-effects";
import { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { Scene } from "@babylonjs/core/scene.js";
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine.js";
import { Capacitor } from "@capacitor/core";
import { ContentDb, type ContentPack } from "@minik/content";
import { createProfile, createRegistry, loadProfile, SaveManager, Store, type Log, type Storage } from "@minik/core";
import { GestureMachine, PointerAdapter, THRESHOLDS_EASY, type Intent } from "@minik/input";
import { FakeIap, fakeCatalog, type FakeIapOptions, type OwnedTransaction, FakeShare, IdbStorage, NativeIap, NativeShare, NativeStorage, ParentGate, ShareGateway, StoreEntitlements, storeHost, WebShare } from "@minik/platform";
import {
  AdaptiveQuality,
  BUDGET_MID,
  BUDGET_MIN,
  BUDGET_TOP,
  cameraPosition,
  CameraRig,
  createPaletteMaterial,
  FarLayer,
  FrameMeter,
  GhostView,
  LineGhostView,
  M_PER_U,
  TerrainView,
  ObjectsView,
  RigCamera,
  SelectionView,
  ShadowCasters,
  WorkerMerger,
  type Budget,
  type MergeBackend,
  type Vec3,
} from "@minik/render";
import corePack from "../../../packages/content/dist/core.pack.json";
import manifest from "../../../packages/content/dist/manifest.json";
import type { GameContext, QualityState } from "./app/context";
import { mountFeatures } from "./app/features";
import { Interactions } from "./app/interactions";
import { GameLoop } from "./app/loop";
import { createObjectPicker } from "./app/object-picker";
import { reportFatal } from "./features/health/fatal";
import { showLoadProblem } from "./features/save/boot-screens";
import { finishPendingWipe } from "./features/save/lifecycle";
import { mountAudio } from "./audio/audio-binding";
import { mountDebugMenu } from "./debug/debug-menu";
import { addRealObjects, benchRoot, grantPlenty } from "./scene/bench";
import { PlacementController } from "./scene/placement-controller";
import { recipeSource } from "./scene/recipes";
import { mountGameUi } from "./ui/mount-ui";
import { createVisitMode } from "./visit/visit-mode";
import { soonVisible } from "@minik/ui";
import { getOnlineHost } from "./features/online/host";
import { createPhotoMode } from "./photo/photo-mode";
import { photoTaskKey } from "./photo/task-key";
import { photoSubjectTargets } from "./photo/targets";
import { deviceDate } from "./features/world-time/events";
import { playHaptic } from "./features/settings/haptics";
import { bindPhotoI18n } from "./photo/strings";

/**
 * Bileşim kökü (docs/46 §3.8): önyükleme sırası 1 yetenek -> 2 Storage -> 3 içerik ->
 * 4 kayıt -> 5 depo -> 6 render -> 7 ui -> 8 servisler -> 9 özellikler. Tekiller yalnızca burada;
 * yeni oyun özellikleri buraya değil `features/<ad>/` + `app/features.ts`'e eklenir (docs/66 İP-00).
 */

const APP_BUILD = 1;
const DEV = import.meta.env.DEV;
const params = new URLSearchParams(location.search);

const log: Log = {
  event(sys, ev, data) {
    if (DEV) console.info(`[${sys}] ${ev}`, data ?? "");
  },
};

/** `?iapdev=1`: sahte mağazanın sahiplik tarafı yeniden yüklemede kalır (gerçek mağaza da hatırlar). */
function fakeIapPersistence(): NonNullable<FakeIapOptions["persist"]> {
  const KEY = "minik.fakeiap.v1";
  return {
    load() {
      try {
        const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
        return Array.isArray(v) ? (v as OwnedTransaction[]) : [];
      } catch {
        return [];
      }
    },
    save(txs) {
      try {
        localStorage.setItem(KEY, JSON.stringify(txs));
      } catch {
        // Depolama kapalı: yalnızca bu oturumda bellekte kalır.
      }
    },
  };
}

function pickStorage(): Storage {
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("MinikStorage")) return new NativeStorage();
  return new IdbStorage();
}

async function createEngine(canvas: HTMLCanvasElement): Promise<{ engine: AbstractEngine; backend: string }> {
  if (params.get("engine") !== "webgl" && (await WebGPUEngine.IsSupportedAsync)) {
    try {
      const engine = new WebGPUEngine(canvas, { antialias: true, stencil: false });
      await engine.initAsync();
      return { engine, backend: "webgpu" };
    } catch (e) {
      log.event("render", "webgpu_fallback", { err: String(e) });
    }
  }
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false }, false);
  return { engine, backend: `webgl${engine.webGLVersion}` };
}

function uuid(): string {
  return crypto.randomUUID();
}

/**
 * Cihaz katmanı (docs/00 §7.6): `?tier=min|mid|top` zorlar; yoksa bellek/çekirdek/dokunmatik
 * ipuçlarından seçilir. Katman, üçgen/çizim bütçesini ve uyarlamalı kalite eşiklerini belirler.
 */
function pickTier(): { name: "min" | "mid" | "top"; budget: Budget; lowFps: number; highFps: number } {
  const forced = params.get("tier");
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = nav.deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 8;
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const name = forced === "min" || forced === "mid" || forced === "top" ? forced : mem <= 4 || cores <= 4 ? "min" : coarse ? "mid" : "top";
  if (name === "min") return { name, budget: BUDGET_MIN, lowFps: 27, highFps: 52 };
  if (name === "mid") return { name, budget: BUDGET_MID, lowFps: 45, highFps: 56 };
  return { name, budget: BUDGET_TOP, lowFps: 45, highFps: 56 };
}

/** Birleştirme worker'ı; yoksa ya da `?mergeWorker=0` ise eşzamanlı yedek (undefined). */
function createMerger(log: Log): MergeBackend | undefined {
  if (typeof Worker === "undefined" || params.get("mergeWorker") === "0") return undefined;
  try {
    const w = new Worker(new URL("./scene/merge.worker.ts", import.meta.url), { type: "module", name: "chunk-merge" });
    return new WorkerMerger(w as unknown as ConstructorParameters<typeof WorkerMerger>[0]);
  } catch (e) {
    log.event("render", "merge_worker_unavailable", { err: String(e) });
    return undefined;
  }
}

async function main(): Promise<void> {
  // 1) Yetenek denetimi.
  const canvas = document.getElementById("scene") as HTMLCanvasElement;
  if (!("Intl" in window) || typeof Promise === "undefined") throw new Error("desteklenmeyen cihaz");

  // 2) Storage, 3) içerik.
  const storage = pickStorage();
  // Etkinlik paketleri (evt_*) da yüklenir: takvim etkinliği açılınca tanım ve dekorları gerekir.
  const extraPacks = Object.entries(import.meta.glob("../../../packages/content/dist/*.pack.json", { eager: true, import: "default" }))
    .filter(([p]) => !p.endsWith("/core.pack.json"))
    .map(([, v]) => v as unknown as ContentPack);
  const content = new ContentDb([corePack as unknown as ContentPack, ...extraPacks]);

  // 4) Kayıt yükle (kurtarma ağacı), 5) depo. Oyun saati döngüden gelir (oynama süresi).
  const loop = new GameLoop((where, e) => log.event("app", "hook_error", { where, err: String((e as Error)?.stack ?? e) }));
  const gameClock = () => loop.playMs;
  const registry = createRegistry();
  await finishPendingWipe(storage, log);
  const outcome = await loadProfile({ storage, registry, log, storeOptions: { dev: DEV, content, gameClock } });
  let store: Store;
  if (outcome.kind === "loaded") {
    store = outcome.store;
  } else if (outcome.kind === "fresh") {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const root = createProfile({ playerId: uuid(), deviceId: uuid(), createdAt: Date.now(), seed, contentVersion: content.contentVersion, appBuild: APP_BUILD, manifestHash: manifest.packs.map((p) => p.sha256).join("").slice(0, 16) });
    store = new Store(registry, root, { dev: DEV, content, gameClock });
    await storage.write("device/id", new TextEncoder().encode(root.meta.deviceId), true);
  } else {
    // Daha yeni sürüm veya kurtarma: resimli ekranlar (features/save); oyun kurulmaz.
    await showLoadProblem({ outcome, storage, content, log, appBuild: APP_BUILD, manifestHash: manifest.packs.map((p) => p.sha256).join("").slice(0, 16), dev: DEV, params });
    return;
  }
  // Son bilinen oyun saati: saat eşitlemesinin çapası (world-clock dakikada bir yazar).
  loop.resumePlayAt(Math.max(store.getRoot().meta.playTimeMs, (store.getRoot().world as { anchorMs?: number }).anchorMs ?? 0));
  const save = new SaveManager({ storage, store, wallClock: { nowMs: () => Date.now() }, log, appBuild: APP_BUILD });
  await save.start();
  // Mağaza yetkileri (docs/25 §3.7): web -> sahte, yerel -> MinikIap; açılış ve ön plana dönüşte uzlaştırma.
  const iapDefs = (corePack as unknown as { defs: { id: string; priceTier?: string }[] }).defs.filter((d) => d.id.startsWith("iap."));
  const iap = Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("MinikIap") ? new NativeIap() : new FakeIap(fakeCatalog(iapDefs.map((d) => ({ id: d.id, tier: d.priceTier ?? "" }))), params.get("iapdev") === "1" ? { persist: fakeIapPersistence() } : {});
  const entitlements = new StoreEntitlements(iap, storeHost(store), { now: () => Date.now(), persist: () => save.flush(), tzOffsetMin: () => -new Date().getTimezoneOffset() });
  void entitlements.start();
  document.addEventListener("visibilitychange", () => void (!document.hidden && entitlements.refresh()));

  // 6) Render.
  const { engine, backend } = await createEngine(canvas);
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromHexString("#D3E6FBFF");
  scene.skipPointerMovePicking = true;
  const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.7;
  hemi.groundColor = new Color3(0.6, 0.56, 0.66);
  const sun = new DirectionalLight("sun", new Vector3(-0.45, -1, -0.3), scene);
  sun.intensity = 0.7;
  sun.position = new Vector3(20, 40, 14);
  const material = createPaletteMaterial(scene);

  // Gölge: tek kaskad 1024 (docs/37 "orta"); düşürenler görüş alanındaki yakın chunk'lar + canlı nesneler.
  const shadowGen = new ShadowGenerator(1024, sun);
  shadowGen.usePercentageCloserFiltering = true;
  shadowGen.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadowGen.bias = 0.002;
  shadowGen.normalBias = 0.01;
  shadowGen.darkness = 0.35;
  sun.autoUpdateExtends = true;
  const casters = new ShadowCasters(scene, shadowGen);

  const tier = pickTier();
  const far = new FarLayer(scene, material);
  const island = new TerrainView(scene, material, far);
  island.build(store.getRoot().islands[0]!);
  store.subscribe((s) => island.update(s.root.islands[0]!));
  const rig = new CameraRig({ terrainHeight: (x, z) => island.heightAt(x, z) });
  rig.bounds = island.bounds;
  rig.yawSnap = store.getRoot().player.tier === "easy";
  const cam = new RigCamera(scene, rig);
  const instr = new SceneInstrumentation(scene);

  // Ada nesneleri (Faz 4): chunk başına birleşik mesh, hayalet, seçim vurgusu.
  const reduced = store.getRoot().player.settings.reducedMotion;
  rig.reducedMotion = reduced;
  const merger = createMerger(log);
  const objects = new ObjectsView(scene, material, { recipes: recipeSource, content, casters, rebuildPerFrame: 2, far, budget: tier.budget, ...(merger ? { merger } : {}) });
  objects.setTerrain(island);
  objects.attach(store);
  const ghost = new GhostView(scene, material.diffuseTexture, casters);
  ghost.reducedMotion = reduced;
  const selection = new SelectionView(scene, material.diffuseTexture, casters);
  selection.reducedMotion = reduced;
  const lineGhost = new LineGhostView(scene, material.diffuseTexture);
  lineGhost.reducedMotion = reduced;

  // Girdi: jest makinesi -> niyet -> yerleştirme denetleyicisi, kalanlar kamera.
  const easy = store.getRoot().player.tier === "easy";
  const machine = new GestureMachine({ lassoTool: false, carryMode: easy, longPressPickup: true, objectTwist: true }, easy ? THRESHOLDS_EASY : undefined);
  const placement = new PlacementController({
    store,
    content,
    rig,
    objects,
    ghost,
    lineGhost,
    selection,
    machine,
    // Titreşim (docs/19 §3.10): platform haptics portu, ayar düzeyi ve hız sınırı features/settings/haptics.
    haptic: (k) => void playHaptic(k, store.getRoot().player.settings.haptics),
    easy,
    viewport: () => ({ width: canvas.clientWidth, height: canvas.clientHeight }),
  });
  // Ziyaret modu (docs/29): store'a yazmadan gösterim kökü; çıkışta oyuncunun adası geri gelir.
  const visit = createVisitMode({
    content,
    contentVersion: content.contentVersion,
    base: () => store.getRoot(),
    present: (root) => {
      placement.select(null);
      if (root) {
        objects.detach();
        objects.showRoot(() => root);
      } else objects.attach(store);
      island.build((root ?? store.getRoot()).islands[0]!);
      rig.bounds = island.bounds;
    },
  });
  // Foto modu (docs/31) + paylaşım (docs/30): ayrı kamera; dışarı çıkış ebeveyn kapısı -> sistem paylaşım sayfası.
  const nativeShare = new NativeShare();
  const webShare = new WebShare();
  const photo = createPhotoMode({
    host: document.getElementById("ui")!,
    canvas,
    engine,
    scene,
    store,
    gameRig: rig,
    bounds: () => island.bounds,
    terrainHeight: (x, z) => island.heightAt(x, z),
    sun,
    hemi,
    gate: new ParentGate({ now: () => Date.now(), random: Math.random }),
    share: new ShareGateway(nativeShare.canShare("image") ? nativeShare : webShare.canShare("image") ? webShare : new FakeShare()),
    onToggle: () => placement.select(null),
    // Yenilik anahtarı (docs/24 §3.2 kural 8): açık foto görevi ya da bu haftanın teması; konu etiketleri kadrajdan.
    taskKey: () => photoTaskKey(store.getRoot(), content, deviceDate(new Date(), DEV ? params.get("date") : null)),
    subjectTargets: () => photoSubjectTargets(store, content),
    soon: () => soonVisible(import.meta.env),
    // Çevrim içi katman kurulduysa ve yayın açıksa foto incelemesindeki "çevrim içi paylaş" düğmesi gerçek akışa bağlanır.
    online: () => {
      const h = getOnlineHost();
      return h?.available("publish") ? () => h.open("publish") : null;
    },
    // Haftalık vitrin (B5): foto incelemesindeki "vitrine gönder" düğmesi; yalnız katman + bayrak + yayın izni varken.
    showcase: () => getOnlineHost()?.showcasePhoto() ?? null,
  });
  let bench: ReturnType<typeof benchRoot> | null = null;
  // Nesne dokunuşu yönlendirici: denetleyiciye dokunmadan, hayalet yokken önce özelliklere sorar.
  let ghostActive = false;
  placement.onStatus((s) => (ghostActive = s.status !== "NONE"));
  const interactions = new Interactions({
    pick: createObjectPicker({ store, content, rig, easy, viewport: () => ({ width: canvas.clientWidth, height: canvas.clientHeight }) }),
    tagsOf: (ref) => content.get<{ tags?: string[] }>(ref)?.tags ?? [],
    blocked: () => ghostActive || !!bench || visit.active || photo.active,
  });
  const input = new PointerAdapter(canvas, machine, { classify: (p) => (bench || visit.active || photo.active ? "ground" : placement.classify(p)) });
  let lastFinger: { x: number; y: number } | null = null;
  let twoMid: { x: number; y: number } = { x: 0, y: 0 };
  const applyIntent = (i: Intent) => {
    if (photo.handleIntent(i)) return;
    if (!bench && !visit.active && (interactions.handleIntent(i) || placement.handleIntent(i))) return;
    switch (i.type) {
      case "cam.pan.begin":
      case "cam.two.begin":
      case "cam.tilt.begin":
        rig.beginGesture();
        break;
      case "cam.pan.end":
      case "cam.two.end":
        rig.endGesture();
        lastFinger = null;
        break;
      case "cam.pan": {
        const from = lastFinger ?? { x: rig.viewport.width / 2, y: rig.viewport.height / 2 };
        rig.pan(from.x, from.y, from.x + i.dx, from.y + i.dy);
        lastFinger = { x: from.x + i.dx, y: from.y + i.dy };
        break;
      }
      case "cam.zoom":
        twoMid = i.at;
        rig.zoom(i.scale, i.at.x, i.at.y);
        break;
      case "cam.yaw":
        rig.yaw(i.radians, twoMid.x, twoMid.y);
        break;
      case "cam.tilt":
        rig.tilt(i.dy);
        break;
      case "tap":
        if (i.double) rig.focus(rig.desired.tx, rig.desired.ty, rig.desired.tz, null);
        break;
      default:
        break;
    }
  };
  canvas.addEventListener("wheel", (e) => (photo.active ? photo.wheel(e.deltaY) : rig.zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.offsetX, e.offsetY)), { passive: true });

  // Bağlam kaybı: Babylon tamponları geri kurar; chunk mesh'leri yine de baştan kurulur (docs/18 §3.10).
  engine.onContextRestoredObservable.add(() => objects.rebuildAll());

  let fps = 60;
  const meter = new FrameMeter();
  // Uyarlamalı kalite (docs/00 §7.6): FPS düşünce kademeli düşür (çözünürlük, LOD tavanı, gölge, karakter sayısı).
  const baseScaling = 1 / Math.min(window.devicePixelRatio || 1, 2);
  const adaptive = new AdaptiveQuality({ lowFps: tier.lowFps, highFps: tier.highFps });
  const adaptiveOn = params.get("adaptive") !== "0";
  const qualityListeners = new Set<(level: number, actorScale: number) => void>();
  const quality: QualityState = {
    get level() {
      return adaptive.level;
    },
    get actorScale() {
      return adaptive.current.actorScale;
    },
    onChange(fn) {
      qualityListeners.add(fn);
      return () => qualityListeners.delete(fn);
    },
  };
  const applyQuality = () => {
    const q = adaptive.current;
    engine.setHardwareScalingLevel(baseScaling * q.renderScale);
    objects.setQualityCap(q.lodCap);
    casters.setEnabled(q.shadows);
    for (const fn of qualityListeners) fn(adaptive.level, q.actorScale);
    log.event("render", "quality_level", { level: adaptive.level });
  };
  // Açılışın ilk saniyeleri (chunk kurulumu, JIT) kalite kararına girmez.
  let qualityHoldUntil = performance.now() + 5000;
  let last = performance.now();
  const camPos: Vec3 = { x: 0, y: 0, z: 0 };
  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    fps = fps * 0.95 + (1 / Math.max(1e-3, dt)) * 0.05;
    const jsT0 = now;
    for (const i of input.flush()) applyIntent(i);
    let planes: Float64Array | null = null;
    if (photo.active) photo.frame(dt, camPos);
    else {
      cam.update(dt, canvas.clientWidth, canvas.clientHeight);
      cameraPosition(rig.current, camPos);
      planes = cam.frustumPlanes();
    }
    if (adaptiveOn && now >= qualityHoldUntil && !photo.active && adaptive.push(dt * 1000) !== null) applyQuality();
    objects.update(camPos.x, camPos.y, camPos.z, rig.mode === "overview", planes);
    placement.update(Math.min(dt, 0.05));
    loop.frame(dt, now);
    const jsT1 = performance.now();
    scene.render();
    meter.push(dt * 1000, jsT1 - jsT0, performance.now() - jsT1);
  });
  window.addEventListener("resize", () => engine.resize());

  // Geliştirici kıyası: store'a yazmadan sentetik ada (36 parsel, N nesne).
  const decoIds = content.withPrefix("deco");
  const setBench = (n: number | null) => {
    placement.select(null);
    if (n === null) {
      bench = null;
      objects.attach(store);
      island.build(store.getRoot().islands[0]!);
    } else {
      const b = benchRoot(store.getRoot(), decoIds, n);
      bench = b;
      objects.detach();
      objects.showRoot(() => b);
      island.build(b.islands[0]!);
    }
    rig.bounds = island.bounds;
    objects.resetTiming();
    qualityHoldUntil = performance.now() + 5000;
  };

  // 7) UI: Svelte kabuğu (HUD, Kur, bağlamsal halka) + geliştirici menüsü.
  const cameraOp = (op: string, uid: number | null) => {
    switch (op) {
      case "orbit_l":
        return rig.yawStep(-1);
      case "orbit_r":
        return rig.yawStep(1);
      case "zoom_in":
        return rig.zoomStep(1);
      case "zoom_out":
        return rig.zoomStep(-1);
      case "tilt":
        return rig.tiltPreset();
      default: {
        // Seçili nesneyi odağa al; hayalet/boşta kamera hedefini yaklaştırır.
        const o = uid === null ? undefined : store.getRoot().islands.flatMap((i) => i.objects).find((x) => x[0] === uid);
        if (o) rig.focus(o[2] * M_PER_U, (o[3] + 4) * M_PER_U, o[4] * M_PER_U, 4);
        else rig.focus(rig.desired.tx, rig.desired.ty, rig.desired.tz, null);
      }
    }
  };
  const gameUi = await mountGameUi({ target: document.getElementById("ui")!, store, content, log, dev: DEV, params, placement, camera: cameraOp as never });
  bindPhotoI18n(gameUi.i18n);
  if (DEV || params.get("debug") === "1") {
    mountDebugMenu(
      document.getElementById("ui")!,
      store,
      save,
      {
        fps: () => fps,
        drawCalls: () => instr.drawCallsCounter.current,
        backend,
        actions: [{ label: "Örnek ada", run: () => visit.toggle() }, { label: "Foto modu", run: () => photo.toggle() }],
        focusCell: () => [Math.floor(rig.desired.tx), Math.floor(rig.desired.tz)],
        extra: () => {
          const s = objects.stats();
          return `nesne ${s.objects} · chunk ${s.shownMeshes}/${s.chunks} · üçgen ${Math.round(scene.getActiveIndices() / 3 / 1000)}k · bekleyen ${s.pending} · birleştirme ${s.lastRebuildMs.toFixed(1)}/${s.maxRebuildMs.toFixed(1)} ms${bench ? " · KIYAS" : ""}`;
        },
      },
      {
        placeRandom: () => {
          grantPlenty(store);
          placement.beginPlace(decoIds[Math.floor(Math.random() * decoIds.length)]!);
        },
        confirm: () => placement.confirm(),
        cancel: () => placement.cancel(),
        rotate: () => placement.rotate(1),
        remove: () => placement.remove("store"),
        addReal: (n) => addRealObjects(store, content, decoIds, n),
        bench: (n) => setBench(n),
        overview: () => rig.toggleOverview(),
        onStatus: (cb) => placement.onStatus(cb),
      },
    );
  }
  // 8) Servisler: ses (docs/34); kilit ilk dokunuşta açılır.
  const audio = mountAudio({ store, content, log });
  // Arayüz sesleri: düğme dokunuşu ses motoruna gider (bilinmeyen kimlik motorda sessiz geçer).
  gameUi.controller.setSfx((cue) => void audio.engine.play(cue as never, {}, {}));

  // 9) Oyun özellikleri (app/features.ts listesi) tek bağlamla kurulur.
  const ctx: GameContext = {
    dev: DEV,
    params,
    log,
    store,
    content,
    engine,
    scene,
    canvas,
    uiHost: document.getElementById("ui")!,
    rig,
    island,
    objects,
    placement,
    audio,
    i18n: gameUi.i18n,
    ui: gameUi.controller,
    uiHandle: gameUi.ui,
    services: { save, storage, entitlements, visit, photo },
    loop,
    interactions,
    quality,
  };
  await mountFeatures(ctx);
  // Üretimde tutamaç yok (plan §7.8); yalnızca geliştirme ya da ?debug=1.
  if (DEV || params.get("debug") === "1") {
    (window as unknown as Record<string, unknown>)["__minikAudio"] = audio;
    (window as unknown as Record<string, unknown>)["__minik"] = { store, save, rig, scene, objects, placement, setBench, engine, entitlements, perf: { meter, drawCalls: () => instr.drawCallsCounter.current, tier: tier.name, adaptive, far, casters }, i18n: gameUi.i18n, ui: gameUi.ui, photo, ctx };
  }
}

main().catch(reportFatal);
