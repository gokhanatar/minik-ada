import {
  AbstractEngine,
  ArcRotateCamera,
  Color3,
  Color4,
  CreateBoxVertexData,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Mesh,
  Scene,
  SceneInstrumentation,
  ShadowGenerator,
  StandardMaterial,
  Vector3,
  WebGPUEngine,
} from "@babylonjs/core";
import { buildCatalog, type ObjectType } from "./scene/catalog";
import { Character } from "./scene/characters";
import { ChunkManager, ISLAND_SIZE, type IslandObject } from "./scene/chunks";
import { bakeCreation, type BakedCreation } from "./scene/creations";
import { createPaletteTexture, paletteUv } from "./scene/palette";
import { mulberry32, range } from "./scene/rng";

export interface SpikeParams {
  engine: "auto" | "webgpu" | "webgl";
  objects: number;
  creations: number;
  chars: number;
  shadow: number;
  threshold: number;
  region: number;
  maxDpr: number;
  /** If the camera is farther than this radius, coarse LOD (overview). */
  lodRadius: number;
}

export function readParams(): SpikeParams {
  const q = new URLSearchParams(location.search);
  const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
  const eng = q.get("engine");
  return {
    engine: eng === "webgpu" || eng === "webgl" ? eng : "auto",
    objects: num("objects", 3000),
    creations: num("creations", 10),
    chars: num("chars", 8),
    shadow: num("shadow", 1024),
    threshold: num("threshold", 1_000_000),
    region: num("region", 3),
    maxDpr: num("dpr", 2),
    lodRadius: num("lodr", 30),
  };
}

export interface World {
  engine: AbstractEngine;
  scene: Scene;
  camera: ArcRotateCamera;
  chunks: ChunkManager;
  catalog: ObjectType[];
  creations: BakedCreation[];
  characters: Character[];
  instrumentation: SceneInstrumentation;
  backend: string;
  gpu: string;
  addRandomObject(): IslandObject;
  removeRandomObject(): void;
  updateLod(): void;
}

async function createEngine(canvas: HTMLCanvasElement, pref: SpikeParams["engine"]): Promise<{ engine: AbstractEngine; backend: string }> {
  if (pref !== "webgl" && (await WebGPUEngine.IsSupportedAsync)) {
    try {
      const engine = new WebGPUEngine(canvas, { antialias: true, stencil: false, powerPreference: "high-performance" });
      await engine.initAsync();
      return { engine, backend: "webgpu" };
    } catch (e) {
      console.warn("WebGPU başlatılamadı, WebGL2'ye düşülüyor", e);
    }
  }
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance" }, false);
  return { engine, backend: `webgl${engine.webGLVersion}` };
}

let uidSeq = 1;

export async function createWorld(canvas: HTMLCanvasElement, p: SpikeParams): Promise<World> {
  const { engine, backend } = await createEngine(canvas, p.engine);
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, p.maxDpr));

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.84, 0.92, 0.95, 1);
  scene.skipPointerMovePicking = true;
  scene.autoClear = true;

  const camera = new ArcRotateCamera("cam", Math.PI / 4, (50 * Math.PI) / 180, 110, Vector3.Zero(), scene);
  camera.fov = (25 * Math.PI) / 180;
  camera.lowerRadiusLimit = 12;
  camera.upperRadiusLimit = 160;
  camera.lowerBetaLimit = (10 * Math.PI) / 180;
  camera.upperBetaLimit = (75 * Math.PI) / 180;
  camera.minZ = 1;
  camera.maxZ = 400;
  camera.attachControl(canvas, true);

  const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.65;
  hemi.groundColor = new Color3(0.62, 0.58, 0.66);
  const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, -0.35), scene);
  sun.position = new Vector3(30, 60, 25);
  sun.intensity = 0.75;

  let shadowGen: ShadowGenerator | null = null;
  if (p.shadow > 0) {
    shadowGen = new ShadowGenerator(p.shadow, sun);
    shadowGen.usePercentageCloserFiltering = true;
    shadowGen.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    shadowGen.bias = 0.002;
    shadowGen.darkness = 0.35;
    sun.autoUpdateExtends = true;
  }
  // Meshes eligible to cast shadows; each frame only those in the camera's view
  // enter the shadow map (shadow draw cost limited to the visible area, narrow light frustum -> sharp shadows).
  const eligibleCasters = new Set<Mesh>();
  const addCaster = (m: Mesh) => {
    if (!shadowGen) return;
    eligibleCasters.add(m);
    m.onDisposeObservable.addOnce(() => eligibleCasters.delete(m));
  };
  if (shadowGen) {
    const renderList = shadowGen.getShadowMap()!.renderList!;
    scene.onAfterActiveMeshesEvaluationObservable.add(() => {
      renderList.length = 0;
      const active = scene.getActiveMeshes();
      for (let i = 0; i < active.length; i++) {
        const m = active.data[i] as Mesh;
        if (eligibleCasters.has(m)) renderList.push(m);
      }
    });
  }

  const palette = createPaletteTexture(scene);
  const mat = new StandardMaterial("palette", scene);
  mat.diffuseTexture = palette;
  mat.specularColor = Color3.Black();
  mat.freeze();

  // Island body: grass top surface + sand sides, water around it.
  const top = CreateBoxVertexData({ width: ISLAND_SIZE, height: 1, depth: ISLAND_SIZE });
  const [gu, gv] = paletteUv({ col: 4, row: 0 });
  top.uvs = new Float32Array(((top.positions?.length ?? 0) / 3) * 2).map((_, i) => (i % 2 === 0 ? gu : gv));
  const ground = new Mesh("ground", scene);
  top.applyToMesh(ground);
  ground.position.y = -0.5;
  ground.material = mat;
  ground.receiveShadows = true;
  ground.freezeWorldMatrix();

  const waterData = CreateBoxVertexData({ width: 260, height: 0.1, depth: 260 });
  const [wu, wv] = paletteUv({ col: 6, row: 1 });
  waterData.uvs = new Float32Array(((waterData.positions?.length ?? 0) / 3) * 2).map((_, i) => (i % 2 === 0 ? wu : wv));
  const water = new Mesh("water", scene);
  waterData.applyToMesh(water);
  water.position.y = -0.8;
  water.material = mat;
  water.freezeWorldMatrix();

  const catalog = buildCatalog();
  const chunks = new ChunkManager(scene, mat, catalog, {
    instanceThreshold: p.threshold,
    regionChunks: p.region,
    shadowCasters: addCaster,
  });

  // Zipf-like type distribution: some types are used a lot, most rarely (like real islands).
  const rng = mulberry32(42);
  const weights = catalog.map((_, i) => 1 / Math.pow(i + 1, 0.9));
  const total = weights.reduce((a, b) => a + b, 0);
  const pickType = () => {
    let r = rng() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i]!;
      if (r <= 0) return i;
    }
    return weights.length - 1;
  };
  const half = ISLAND_SIZE / 2 - 1;
  const makeObject = (): IslandObject => ({
    uid: uidSeq++,
    type: pickType(),
    x: range(rng, -half, half),
    z: range(rng, -half, half),
    rotY: Math.floor(rng() * 8) * (Math.PI / 4),
  });
  for (let i = 0; i < p.objects; i++) chunks.add(makeObject());
  chunks.flush();

  const creations: BakedCreation[] = [];
  for (let i = 0; i < p.creations; i++) {
    const a = (i / Math.max(1, p.creations)) * Math.PI * 2;
    const c = bakeCreation(scene, mat, 100 + i, Math.cos(a) * 14, Math.sin(a) * 14);
    addCaster(c.mesh);

    creations.push(c);
  }

  const characters: Character[] = [];
  for (let i = 0; i < p.chars; i++) {
    const ch = new Character(scene, mat, i, 4 + (i % 4) * 3, [((i % 3) - 1) * 8, (Math.floor(i / 3) - 1) * 8], 0.25 + (i % 3) * 0.08);
    addCaster(ch.mesh);
    characters.push(ch);
  }

  const instrumentation = new SceneInstrumentation(scene);
  instrumentation.captureFrameTime = true;

  const gpu = (() => {
    try {
      const info = (engine as Engine).getGlInfo();
      return `${info.vendor} / ${info.renderer}`;
    } catch {
      return "bilinmiyor";
    }
  })();

  return {
    engine,
    scene,
    camera,
    chunks,
    catalog,
    creations,
    characters,
    instrumentation,
    backend,
    gpu,
    addRandomObject() {
      const o = makeObject();
      chunks.add(o);
      return o;
    },
    updateLod() {
      const cp = camera.position;
      chunks.updateLod(cp.x, cp.y, cp.z, p.lodRadius);
      for (const c of creations) {
        const near = Vector3.Distance(cp, c.mesh.position) < p.lodRadius;
        if (c.mesh.isEnabled() !== near) {
          c.mesh.setEnabled(near);
          c.lod1.setEnabled(!near);
        }
      }
    },
    removeRandomObject() {
      const n = chunks.all.size;
      if (n === 0) return;
      const idx = Math.floor(rng() * n);
      let i = 0;
      for (const o of chunks.all) {
        if (i++ === idx) {
          chunks.remove(o);
          return;
        }
      }
    },
  };
}
