import { AbstractEngine, Color3, Color4, DirectionalLight, Engine, HemisphericLight, Scene, SceneInstrumentation, Vector3, WebGPUEngine } from "@babylonjs/core";
import { Capacitor } from "@capacitor/core";
import { ContentDb, type ContentPack } from "@minik/content";
import { createProfile, createRegistry, loadProfile, SaveManager, Store, type Log, type Storage } from "@minik/core";
import { GestureMachine, PointerAdapter, THRESHOLDS_EASY, type Intent } from "@minik/input";
import { FakeIap, fakeCatalog, IdbStorage, NativeIap, NativeStorage, StoreEntitlements, storeHost } from "@minik/platform";
import { CameraRig, createPaletteMaterial, IslandView, RigCamera } from "@minik/render";
import corePack from "../../../packages/content/dist/core.pack.json";
import manifest from "../../../packages/content/dist/manifest.json";
import { mountDebugMenu } from "./debug/debug-menu";

/**
 * Bileşim kökü (docs/46 §3.8): önyükleme sırası 1 yetenek -> 2 Storage -> 3 içerik ->
 * 4 kayıt -> 5 depo -> 6 render -> 7 ui -> 8 servisler. Tekiller yalnızca burada.
 */

const APP_BUILD = 1;
const DEV = import.meta.env.DEV;
const params = new URLSearchParams(location.search);

const log: Log = {
  event(sys, ev, data) {
    if (DEV) console.info(`[${sys}] ${ev}`, data ?? "");
  },
};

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

async function main(): Promise<void> {
  // 1) Yetenek denetimi.
  const canvas = document.getElementById("scene") as HTMLCanvasElement;
  if (!("Intl" in window) || typeof Promise === "undefined") throw new Error("desteklenmeyen cihaz");

  // 2) Storage, 3) içerik.
  const storage = pickStorage();
  const content = new ContentDb([corePack as unknown as ContentPack]);

  // 4) Kayıt yükle (kurtarma ağacı), 5) depo.
  const registry = createRegistry();
  const outcome = await loadProfile({ storage, registry, log, storeOptions: { dev: DEV, content } });
  let store: Store;
  if (outcome.kind === "loaded") {
    store = outcome.store;
  } else if (outcome.kind === "fresh") {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const root = createProfile({ playerId: uuid(), deviceId: uuid(), createdAt: Date.now(), seed, contentVersion: content.contentVersion, appBuild: APP_BUILD, manifestHash: manifest.packs.map((p) => p.sha256).join("").slice(0, 16) });
    store = new Store(registry, root, { dev: DEV, content });
    await storage.write("device/id", new TextEncoder().encode(root.meta.deviceId), true);
  } else {
    // Daha yeni sürüm veya kurtarma: ekranlar Faz 10'da; şimdilik yüklemeyi durdur.
    document.body.insertAdjacentHTML("beforeend", `<div style="position:fixed;inset:0;display:grid;place-items:center;font:16px system-ui">${outcome.kind}</div>`);
    return;
  }
  const save = new SaveManager({ storage, store, wallClock: { nowMs: () => Date.now() }, log, appBuild: APP_BUILD });
  await save.start();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void save.flush().then(() => save.snapshot());
  });
  // 8) Mağaza yetkileri (docs/25 §3.7): web -> sahte, yerel -> MinikIap; açılış ve ön plana dönüşte uzlaştırma.
  const iapDefs = (corePack as unknown as { defs: { id: string; priceTier?: string }[] }).defs.filter((d) => d.id.startsWith("iap."));
  const iap = Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("MinikIap") ? new NativeIap() : new FakeIap(fakeCatalog(iapDefs.map((d) => ({ id: d.id, tier: d.priceTier ?? "" }))));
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
  const material = createPaletteMaterial(scene);

  const island = new IslandView(scene, material);
  island.build(store.getRoot().islands[0]!);
  const rig = new CameraRig();
  rig.bounds = island.bounds;
  rig.yawSnap = store.getRoot().player.tier === "easy";
  const cam = new RigCamera(scene, rig);
  const instr = new SceneInstrumentation(scene);

  // Girdi: jest makinesi -> niyet -> kamera (nesne niyetleri Faz 4'te yerleştirmeye gider).
  const easy = store.getRoot().player.tier === "easy";
  const machine = new GestureMachine({ lassoTool: false, carryMode: easy, longPressPickup: true }, easy ? THRESHOLDS_EASY : undefined);
  const input = new PointerAdapter(canvas, machine, { classify: () => "ground" });
  let lastFinger: { x: number; y: number } | null = null;
  let twoMid: { x: number; y: number } = { x: 0, y: 0 };
  const applyIntent = (i: Intent) => {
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
  canvas.addEventListener("wheel", (e) => rig.zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.offsetX, e.offsetY), { passive: true });

  let fps = 60;
  let last = performance.now();
  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    fps = fps * 0.95 + (1 / Math.max(1e-3, dt)) * 0.05;
    for (const i of input.flush()) applyIntent(i);
    cam.update(dt, canvas.clientWidth, canvas.clientHeight);
    scene.render();
  });
  window.addEventListener("resize", () => engine.resize());

  // 7) UI (Faz 8+): şimdilik geliştirici menüsü.
  if (DEV || params.get("debug") === "1") {
    mountDebugMenu(document.getElementById("ui")!, store, save, { fps: () => fps, drawCalls: () => instr.drawCallsCounter.current, backend });
  }
  (window as unknown as Record<string, unknown>)["__minik"] = { store, save, rig, scene, entitlements };
}

main().catch((e) => {
  document.body.insertAdjacentHTML("beforeend", `<pre style="position:fixed;bottom:0;left:0;right:0;background:#fff;color:#a00;padding:8px;white-space:pre-wrap">${String((e as Error)?.stack ?? e)}</pre>`);
});
