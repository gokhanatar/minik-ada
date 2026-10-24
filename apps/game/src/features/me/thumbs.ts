import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera.js";
import { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { CreateScreenshotUsingRenderTargetAsync } from "@babylonjs/core/Misc/screenshotTools.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { EngineStore } from "@babylonjs/core/Engines/engineStore.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { Scene } from "@babylonjs/core/scene.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import { compileOutfit, idle, restPose, type OutfitInput, type Slot } from "@minik/character";
import { CharacterView, createPaletteMaterial } from "@minik/render";

/**
 * Gardırop küçük resim fırını (docs/13 §3.13 adım 9, docs/66 İP-05): ana sahneye dokunmayan ayrı
 * önizleme sahnesi + kendi kamerası; karakter derlenir, slota göre kamera odaklanır, hedef dokuya
 * çizilip PNG adresine çevrilir. Kuyruk kare kancasından tek tek işlenir (aynı anda bir çekim).
 * Sahne ana döngüde çizilmez; yalnızca çekim anında render hedefine çizilir.
 */

export type Focus = "head" | "torso" | "legs" | "feet" | "wrist" | "full";

export function focusOf(slot: Slot | "full"): Focus {
  switch (slot) {
    case "hair":
    case "hat":
    case "glasses":
    case "earring":
    case "mask":
    case "beard":
      return "head";
    case "bottom":
      return "legs";
    case "shoes":
      return "feet";
    case "wrist":
      return "wrist";
    case "full":
      return "full";
    default:
      return "torso";
  }
}

/** Odak bölgesi: merkez yüksekliği ve kare kenarı, boy oranı olarak. */
const FRAME: Readonly<Record<Focus, readonly [number, number]>> = {
  head: [0.84, 0.42],
  torso: [0.6, 0.56],
  legs: [0.3, 0.6],
  feet: [0.06, 0.3],
  wrist: [0.48, 0.5],
  full: [0.5, 1.12],
};

interface Job {
  key: string;
  input: OutfitInput;
  focus: Focus;
  px: number;
}

export class ThumbBaker {
  private readonly scene: Scene;
  private readonly cam: ArcRotateCamera;
  private readonly view: CharacterView;
  private readonly urls = new Map<string, string>();
  private readonly queued = new Set<string>();
  private queue: Job[] = [];
  private busy = false;
  private readonly listeners = new Set<() => void>();
  private disposed = false;

  constructor(
    private readonly engine: AbstractEngine,
    private readonly onError: (key: string, err: string) => void = () => {},
  ) {
    // Yeni sahne "son kurulan sahne" olur; sahnesiz kurulan nesneler ana sahneye gitsin diye geri alınır.
    const main = EngineStore.LastCreatedScene;
    this.scene = new Scene(engine, { virtual: true });
    if (main) EngineStore._LastCreatedScene = main;
    this.scene.clearColor = new Color4(0, 0, 0, 0);
    this.scene.ambientColor = new Color3(1, 1, 1);
    this.scene.skipPointerMovePicking = true;
    const hemi = new HemisphericLight("me_hemi", new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.85;
    hemi.groundColor = new Color3(0.62, 0.58, 0.68);
    const key = new DirectionalLight("me_key", new Vector3(0.35, -0.6, 0.8), this.scene);
    key.intensity = 0.55;
    this.view = new CharacterView(this.scene, createPaletteMaterial(this.scene), "me_thumb");
    this.cam = new ArcRotateCamera("me_cam", -Math.PI / 2 - 0.35, 1.38, 6, Vector3.Zero(), this.scene);
    this.cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
    this.cam.minZ = 0.05;
    this.cam.maxZ = 40;
    this.scene.activeCamera = this.cam;
  }

  url(key: string): string | null {
    return this.urls.get(key) ?? null;
  }

  has(key: string): boolean {
    return this.urls.has(key) || this.queued.has(key);
  }

  /** Kuyruğa ekler; `front` = hemen görünen (ayna) önce çekilir. */
  request(key: string, input: OutfitInput, focus: Focus, px: number, front = false): void {
    if (this.has(key) || this.disposed) return;
    this.queued.add(key);
    const job = { key, input, focus, px };
    if (front) this.queue.unshift(job);
    else this.queue.push(job);
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  get pending(): number {
    return this.queue.length + (this.busy ? 1 : 0);
  }

  /** Kare kancası: boşsa sıradaki çekimi başlatır. */
  pump(): void {
    if (this.busy || this.disposed) return;
    const job = this.queue.shift();
    if (!job) return;
    this.busy = true;
    void this.shoot(job)
      .then((url) => {
        this.urls.set(job.key, url);
        for (const fn of [...this.listeners]) fn();
      })
      .catch((e: unknown) => this.onError(job.key, String((e as Error)?.message ?? e)))
      .finally(() => {
        this.queued.delete(job.key);
        this.busy = false;
      });
  }

  private async shoot(job: Job): Promise<string> {
    const mesh = compileOutfit(job.input);
    this.view.setMesh(mesh);
    this.view.applyPose(idle(0, 0, restPose()));
    // Boy: bind pozunda en yüksek köşe (ab -> m) + ayakkabı tabanı.
    let top = 0;
    for (let i = 1; i < mesh.positions.length; i += 3) top = Math.max(top, mesh.positions[i]!);
    const h = (top + mesh.rootLift) / 256;
    const [cy, side] = FRAME[job.focus];
    const half = (side * h) / 2;
    this.cam.target.set(0, cy * h, 0);
    this.cam.orthoLeft = -half;
    this.cam.orthoRight = half;
    this.cam.orthoTop = half;
    this.cam.orthoBottom = -half;
    this.view.skeleton.prepare(true);
    return CreateScreenshotUsingRenderTargetAsync(this.engine, this.cam, { width: job.px, height: job.px }, "image/png", 4, false);
  }

  dispose(): void {
    this.disposed = true;
    this.queue = [];
    this.listeners.clear();
    this.view.dispose();
    this.scene.dispose();
  }
}
