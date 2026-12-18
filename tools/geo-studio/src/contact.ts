import { ArcRotateCamera, CreateGround, Engine, type Mesh, StandardMaterial, Color3, Vector3 } from "@babylonjs/core";
import { bounds, type Mesh as GeoMesh } from "@minik/geo";
import { createStudioScene, hex, toBabylon } from "./scene";

/** docs/48 §8: thumbnail camera yaw 45, pitch 35, FOV 25; fit to the bounding sphere + 8% margin. */
const THUMB_YAW = 45;
const THUMB_PITCH = 35;
const THUMB_FOV = 25;
const THUMB_PAD = 1.08;

/** A single headless scene; all objects are drawn with the same lighting and camera rule. */
export class ThumbRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly engine: Engine;
  private readonly scene;
  private readonly material;
  private readonly lights;
  private readonly camera: ArcRotateCamera;

  constructor(size = 384) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = size;
    this.canvas.height = size;
    this.engine = new Engine(this.canvas, true, { preserveDrawingBuffer: true, stencil: true }, false);
    const { scene, lights, material } = createStudioScene(this.engine);
    this.scene = scene;
    this.material = material;
    this.lights = lights;
    scene.clearColor.set(0.984, 0.961, 0.918, 1);
    const ground = CreateGround("ground", { width: 30, height: 30 }, scene);
    const gm = new StandardMaterial("gm", scene);
    gm.diffuseColor = hex("#FBF5EA");
    gm.specularColor = Color3.Black();
    ground.material = gm;
    ground.receiveShadows = true;
    ground.position.y = -0.001;
    this.camera = new ArcRotateCamera("thumb", 0, 0, 5, Vector3.Zero(), scene);
    this.camera.fov = (THUMB_FOV * Math.PI) / 180;
    this.camera.minZ = 0.05;
  }

  async render(mesh: GeoMesh): Promise<string> {
    const obj: Mesh = toBabylon("thumb", mesh, this.scene, this.material);
    this.lights.shadows.getShadowMap()!.renderList = [obj];
    const b = bounds(mesh);
    const center = new Vector3((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
    const r = 0.5 * Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
    const cam = this.camera;
    cam.target = center;
    // ArcRotate: alpha is the horizontal angle, beta the angle from the pole
    cam.alpha = ((90 - THUMB_YAW) * Math.PI) / 180;
    cam.beta = ((90 - THUMB_PITCH) * Math.PI) / 180;
    cam.radius = (Math.max(0.15, r) / Math.sin(cam.fov / 2)) * THUMB_PAD;
    // shaders may not be compiled on the first frame; wait until they are ready
    await this.scene.whenReadyAsync();
    this.scene.render();
    this.scene.render();
    const url = this.canvas.toDataURL("image/png");
    obj.dispose();
    return url;
  }

  dispose(): void {
    this.engine.dispose();
  }
}

export interface SheetTile {
  readonly id: string;
  readonly lod0: string;
  readonly lod1: string;
  readonly tris: readonly [number, number, number];
  readonly status: "ok" | "warn" | "bad";
  readonly issues: number;
}

/** Lays out the whole sheet into a single PNG (for product owner sign-off). */
export async function composeSheet(tiles: readonly SheetTile[], cols = 5, cell = 256): Promise<string> {
  const capH = 44;
  const rows = Math.ceil(tiles.length / cols);
  const pad = 12;
  const W = cols * (cell + pad) + pad;
  const H = rows * (cell + capH + pad) + pad + 36;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#FBF5EA";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#4A3F3A";
  g.font = "bold 16px Segoe UI, sans-serif";
  g.fillText(`Minik Ada - temas sayfası (${tiles.length} nesne, LOD0, yaw 45 / eğim 35 / FOV 25)`, pad, 24);
  const load = (src: string) =>
    new Promise<HTMLImageElement>((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i]!;
    const x = pad + (i % cols) * (cell + pad);
    const y = 36 + pad + Math.floor(i / cols) * (cell + capH + pad);
    g.fillStyle = "#FFFDF8";
    g.fillRect(x, y, cell, cell + capH);
    g.drawImage(await load(t.lod0), x, y, cell, cell);
    const s = cell * 0.3;
    g.drawImage(await load(t.lod1), x + cell - s - 6, y + cell - s - 6, s, s);
    g.strokeStyle = "#E9DFCF";
    g.strokeRect(x + cell - s - 6, y + cell - s - 6, s, s);
    g.fillStyle = t.status === "ok" ? "#4FB86A" : t.status === "warn" ? "#F2B632" : "#D9483F";
    g.beginPath();
    g.arc(x + 10, y + cell + 15, 4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#4A3F3A";
    g.font = "bold 12px Segoe UI, sans-serif";
    g.fillText(t.id, x + 20, y + cell + 19);
    g.fillStyle = "#8C7F77";
    g.font = "12px Segoe UI, sans-serif";
    g.fillText(`üçgen ${t.tris[0]} / ${t.tris[1]} / ${t.tris[2]}`, x + 20, y + cell + 36);
  }
  return c.toDataURL("image/png");
}
