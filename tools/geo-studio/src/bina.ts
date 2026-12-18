import { ArcRotateCamera, Color3, CreateGround, Engine, StandardMaterial, Vector3 } from "@babylonjs/core";
import { bounds, runRecipe, validateRecipe, type Detail, type Mesh as GeoMesh } from "@minik/geo";
import { RECIPES, type RecipeEntry } from "./recipes";
import { createStudioScene, hex, toBabylon } from "./scene";

/**
 * Building contact sheet (docs/48 §3.12 "Building mode"): the 7 silhouettes of each building (docs/11 §3.1) side by side.
 * All levels in a row are drawn with the same camera (fitted to the bounding sphere of the largest level) so that
 * growth is visible. Query: ?only=<ID fragment>, ?lod=1, ?size=<px>, ?save=1 (writes to disk when done).
 */

const COLS = [
  { label: "L1", stage: 1, spec: 0 },
  { label: "L2", stage: 2, spec: 0 },
  { label: "L3", stage: 3, spec: 0 },
  { label: "L4-A", stage: 4, spec: 1 },
  { label: "L4-B", stage: 4, spec: 2 },
  { label: "L5-A", stage: 5, spec: 1 },
  { label: "L5-B", stage: 5, spec: 2 },
] as const;

const YAW = 45;
const PITCH = 35;
const FOV = 25;

const q = new URLSearchParams(location.search);
const only = q.get("only") ?? "";
const lod = (Number(q.get("lod")) || 0) as Detail;
const size = Number(q.get("size")) || 320;
const cellPx = Number(q.get("cell")) || 240;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

class FixedRenderer {
  private readonly canvas = document.createElement("canvas");
  private readonly engine: Engine;
  private readonly scene;
  private readonly material;
  private readonly lights;
  private readonly camera: ArcRotateCamera;

  constructor(px: number) {
    this.canvas.width = px;
    this.canvas.height = px;
    this.engine = new Engine(this.canvas, true, { preserveDrawingBuffer: true, stencil: true }, false);
    const { scene, lights, material } = createStudioScene(this.engine);
    this.scene = scene;
    this.material = material;
    this.lights = lights;
    scene.clearColor.set(0.984, 0.961, 0.918, 1);
    const ground = CreateGround("ground", { width: 40, height: 40 }, scene);
    const gm = new StandardMaterial("gm", scene);
    gm.diffuseColor = hex("#F3E9D8");
    gm.specularColor = Color3.Black();
    ground.material = gm;
    ground.receiveShadows = true;
    ground.position.y = -0.002;
    this.camera = new ArcRotateCamera("cam", 0, 0, 10, Vector3.Zero(), scene);
    this.camera.fov = (FOV * Math.PI) / 180;
    this.camera.minZ = 0.05;
  }

  async render(mesh: GeoMesh, center: Vector3, radius: number): Promise<string> {
    const obj = toBabylon("bina", mesh, this.scene, this.material);
    obj.receiveShadows = true;
    this.lights.shadows.getShadowMap()!.renderList = [obj];
    const cam = this.camera;
    cam.target = center;
    cam.alpha = ((90 - YAW) * Math.PI) / 180;
    cam.beta = ((90 - PITCH) * Math.PI) / 180;
    // the bounding sphere leaves too much margin; fitting to the box diagonal fills the frame
    cam.radius = (radius / Math.sin(cam.fov / 2)) * 0.86;
    await this.scene.whenReadyAsync();
    this.scene.render();
    this.scene.render();
    const url = this.canvas.toDataURL("image/png");
    obj.dispose();
    return url;
  }
}

interface Tile {
  url: string;
  tris: number;
  status: "ok" | "warn" | "bad";
  title: string;
}

interface Row {
  entry: RecipeEntry;
  tiles: Tile[];
}

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
}

async function compose(rows: readonly Row[]): Promise<string> {
  const cell = cellPx, capH = 22, pad = 8, labW = 190, headH = 56;
  const W = labW + COLS.length * (cell + pad) + pad;
  const H = headH + rows.length * (cell + capH + pad) + pad;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#FBF5EA";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#4A3F3A";
  g.font = "bold 16px Segoe UI, sans-serif";
  g.fillText(`Minik Ada - bina temas sayfası (${rows.length} bina x 7 silüet, LOD${lod}, yaw 45 / eğim 35 / FOV 25)`, pad, 22);
  g.font = "bold 13px Segoe UI, sans-serif";
  COLS.forEach((col, i) => g.fillText(col.label, labW + pad + i * (cell + pad) + cell / 2 - 14, headH - 10));
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]!;
    const y = headH + r * (cell + capH + pad);
    g.fillStyle = "#4A3F3A";
    g.font = "bold 12px Segoe UI, sans-serif";
    const parts = row.entry.recipe.id.split(".");
    g.fillText(parts.slice(0, 2).join("."), pad, y + cell / 2 - 6);
    g.fillText(parts.slice(2).join("."), pad, y + cell / 2 + 10);
    for (let i = 0; i < row.tiles.length; i++) {
      const t = row.tiles[i]!;
      const x = labW + pad + i * (cell + pad);
      g.fillStyle = "#FFFDF8";
      g.fillRect(x, y, cell, cell + capH);
      g.drawImage(await load(t.url), x, y, cell, cell);
      g.fillStyle = t.status === "ok" ? "#4FB86A" : t.status === "warn" ? "#F2B632" : "#D9483F";
      g.beginPath();
      g.arc(x + 9, y + cell + 11, 4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#8C7F77";
      g.font = "11px Segoe UI, sans-serif";
      g.fillText(`${t.tris} üçgen`, x + 18, y + cell + 15);
    }
  }
  return c.toDataURL("image/png");
}

async function saveToDisk(name: string, dataUrl: string): Promise<string> {
  const r = await fetch(`/__save?name=${encodeURIComponent(name)}`, { method: "POST", body: dataUrl });
  if (!r.ok) throw new Error(`kaydedilemedi (${r.status})`);
  return ((await r.json()) as { path: string }).path;
}

async function main(): Promise<void> {
  const entries = RECIPES.filter((e) => e.recipe.id.startsWith("bld.") && e.recipe.id.includes(only));
  const renderer = new FixedRenderer(size);
  const grid = $("bina-grid");
  const head = (t: string) => {
    const d = document.createElement("div");
    d.className = "hd";
    d.textContent = t;
    return d;
  };
  grid.append(head("bina"), ...COLS.map((c) => head(c.label)));
  const rows: Row[] = [];
  let bad = 0;
  for (const entry of entries) {
    $("bina-status").textContent = `${entry.recipe.id} çiziliyor...`;
    const meshes = COLS.map((c) => runRecipe(entry.recipe, { stage: c.stage, spec: c.spec }, lod).mesh);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const m of meshes) {
      const b = bounds(m);
      x0 = Math.min(x0, b.min[0]); y0 = Math.min(y0, b.min[1]); z0 = Math.min(z0, b.min[2]);
      x1 = Math.max(x1, b.max[0]); y1 = Math.max(y1, b.max[1]); z1 = Math.max(z1, b.max[2]);
    }
    const center = new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const radius = 0.5 * Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const lab = document.createElement("div");
    lab.className = "rowlab";
    lab.textContent = entry.recipe.id;
    grid.append(lab);
    const tiles: Tile[] = [];
    for (let i = 0; i < COLS.length; i++) {
      const col = COLS[i]!;
      const v = validateRecipe(entry.recipe, { params: { stage: col.stage, spec: col.spec }, source: entry.source });
      const status = v.issues.some((x) => x.level === "error") ? "bad" : v.issues.length ? "warn" : "ok";
      if (status === "bad") bad++;
      const title = v.issues.map((x) => `${x.rule} ${x.message}${x.found ? ` (${x.found})` : ""}`).join("\n") || "stil doğrulayıcı: temiz";
      const t: Tile = { url: await renderer.render(meshes[i]!, center, radius), tris: v.lods[lod].tris, status, title };
      tiles.push(t);
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.title = title;
      const img = new Image();
      img.src = t.url;
      img.alt = `${entry.recipe.id} ${col.label}`;
      const cap = document.createElement("div");
      cap.className = "cap";
      const dot = document.createElement("span");
      dot.className = `dot ${status}`;
      cap.append(dot, document.createTextNode(`${col.label} - ${t.tris} üçgen`));
      cell.append(img, cap);
      cell.onclick = () => window.open(`/#r=${entry.recipe.id}&lod=${lod}&p=stage:${col.stage},spec:${col.spec},yard:1`, "_blank");
      grid.append(cell);
      await new Promise((r) => setTimeout(r, 0));
    }
    rows.push({ entry, tiles });
  }
  const png = await compose(rows);
  ($("bina-download") as HTMLAnchorElement).href = png;
  $("bina-status").textContent = `${entries.length} bina, ${entries.length * COLS.length} silüet; doğrulayıcı hatası: ${bad}`;
  const save = async () => {
    try {
      $("bina-status").textContent = `kaydedildi: ${await saveToDisk(only || lod ? `bina-temas-${only || "lod" + lod}.png` : "bina-temas.png", png)}`;
    } catch (e) {
      $("bina-status").textContent = (e as Error).message;
    }
  };
  $("bina-save").onclick = () => void save();
  if (q.get("save") === "1") await save();
  Object.assign(window, { binaDone: true });
}

// do not auto-reload the page when recipe files change (so a long render is not cut off midway);
// reopen the page to see the new version
import.meta.hot?.accept(["./recipes", "./scene"], () => {});

void main();
