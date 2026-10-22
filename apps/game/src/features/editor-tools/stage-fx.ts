import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene } from "@babylonjs/core";
import { TONE_HEX, TONES } from "@minik/geo";
import { M_PER_U } from "@minik/render";
import type { PartGeom } from "@minik/core";
import { EDITOR_LAYER, type EditorStage } from "../editor/stage";
import type { EditorTools } from "./tools";

/**
 * Editör sahnesine görsel katman (docs/14 §3.4, §3.8, §3.9): Canlandır ön izlemesi (dön, sallan,
 * zıpla), kat kesiti, çoklu seçim vurgusu ve Resim Tahtası baskısı (parçanın kameraya bakan
 * yüzünde küçük bir levha). Stage dosyasına yalnızca `meshOf(pid)` eklendi; geri kalan burada.
 * Zamanlayıcı yok: her şey kare kancasında oyun saatinden türer.
 */

const DEG = Math.PI / 180;
const BOX_H = 192;
const hex = (ix: number): string => {
  const tone = TONES[Math.floor(ix / 4) % TONES.length]!;
  return TONE_HEX[tone][ix % 4]!;
};

interface Decal {
  mesh: Mesh;
  tex: DynamicTexture;
  sig: string;
  face: number;
}

/** Yüz: 0 = -Z, 1 = +Z, 2 = -X, 3 = +X (kameraya en yakın yatay yüz). */
export function faceToward(cam: readonly [number, number, number], g: PartGeom): number {
  const cx = (g.aabb[0] + g.aabb[3]) / 2;
  const cz = (g.aabb[2] + g.aabb[5]) / 2;
  const dx = cam[0] - cx;
  const dz = cam[2] - cz;
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 3 : 2) : dz > 0 ? 1 : 0;
}

export class StageFx {
  private t = 0;
  private readonly animated = new Set<number>();
  private readonly decals = new Map<number, Decal>();
  private lit = new Set<number>();
  private geoms: readonly PartGeom[] = [];
  private geomKey: unknown = null;

  constructor(
    private readonly scene: Scene,
    private readonly stage: EditorStage,
    private readonly tools: EditorTools,
    private readonly reduced: () => boolean,
  ) {}

  private geomsOf(): readonly PartGeom[] {
    const c = this.tools.creation();
    if (this.geomKey !== c) {
      this.geomKey = c;
      this.geoms = this.tools.geoms();
    }
    return this.geoms;
  }

  update(dt: number): void {
    this.t += dt;
    const c = this.tools.creation();
    const geoms = this.geomsOf();
    const limit = this.tools.cut >= 100 ? Infinity : (this.tools.cut / 100) * BOX_H;
    const reduced = this.reduced();
    const next = new Set<number>();
    const multi = this.tools.multi;
    for (const g of geoms) {
      const mesh = this.stage.meshOf(g.pid);
      if (!mesh) continue;
      mesh.isVisible = g.aabb[1] < limit;
      // Çoklu seçim vurgusu.
      if (multi.has(g.pid)) {
        mesh.renderOverlay = true;
        mesh.overlayColor = Color3.FromHexString("#E2705F");
        mesh.overlayAlpha = 0.4;
        next.add(g.pid);
      } else if (this.lit.has(g.pid)) mesh.renderOverlay = false;
      // Canlandır ön izlemesi.
      const motions = this.tools.motionsOf(g.pid);
      if (motions.length > 0) {
        this.animate(mesh, g, motions[0]!, reduced);
        this.animated.add(g.pid);
      } else if (this.animated.has(g.pid)) {
        this.rest(mesh);
        this.animated.delete(g.pid);
      }
    }
    this.lit = next;
    for (const pid of [...this.animated]) if (!c.parts.some((p) => p[0] === pid)) this.animated.delete(pid);
    this.syncDecals(geoms, limit);
  }

  private animate(mesh: Mesh, g: PartGeom, kind: "spin" | "sway" | "bounce", reduced: boolean): void {
    const cx = ((g.aabb[0] + g.aabb[3]) / 2) * M_PER_U;
    const cz = ((g.aabb[2] + g.aabb[5]) / 2) * M_PER_U;
    const base = g.aabb[1] * M_PER_U;
    const mid = ((g.aabb[1] + g.aabb[4]) / 2) * M_PER_U;
    if (kind === "spin") {
      mesh.setPivotPoint(new Vector3(cx, mid, cz));
      mesh.rotation.set(0, this.t * (reduced ? 15 : 60) * DEG, 0);
      mesh.position.y = 0;
    } else if (kind === "sway") {
      mesh.setPivotPoint(new Vector3(cx, base, cz));
      mesh.rotation.set(0, 0, Math.sin(this.t * Math.PI) * (reduced ? 4 : 15) * DEG);
      mesh.position.y = 0;
    } else {
      mesh.setPivotPoint(new Vector3(cx, base, cz));
      mesh.rotation.set(0, 0, 0);
      mesh.position.y = reduced ? 0 : Math.abs(Math.sin(this.t * Math.PI * 2)) * 4 * M_PER_U;
    }
  }

  private rest(mesh: Mesh): void {
    mesh.setPivotPoint(Vector3.Zero());
    mesh.rotation.set(0, 0, 0);
    mesh.position.set(0, 0, 0);
  }

  // --- Baskı levhası ---------------------------------------------------------------------

  private syncDecals(geoms: readonly PartGeom[], limit: number): void {
    const want = new Map<number, PartGeom>();
    const cam = this.stage.cameraPosU();
    for (const g of geoms) if (this.tools.printOf(g.pid) !== null && g.aabb[1] < limit) want.set(g.pid, g);
    for (const [pid, d] of this.decals) {
      if (want.has(pid)) continue;
      d.tex.dispose();
      d.mesh.material?.dispose();
      d.mesh.dispose();
      this.decals.delete(pid);
    }
    for (const [pid, g] of want) {
      const px = this.tools.printPixels(pid);
      if (!px) continue;
      const face = faceToward(cam, g);
      const sig = `${this.tools.printOf(pid)}|${hash(px)}`;
      let d = this.decals.get(pid);
      if (d?.sig !== sig) {
        if (d) {
          d.tex.dispose();
          d.mesh.material?.dispose();
          d.mesh.dispose();
        }
        d = this.makeDecal(px, sig);
        this.decals.set(pid, d);
      }
      if (d.face !== face || d.mesh.metadata?.pid !== pid) this.place(d, g, face, pid);
    }
  }

  private makeDecal(px: Int16Array, sig: string): Decal {
    const tex = new DynamicTexture("editor_print", { width: 64, height: 64 }, this.scene, false, 1);
    tex.hasAlpha = true;
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const img = ctx.createImageData(64, 64);
    const cache = new Map<number, [number, number, number]>();
    for (let i = 0; i < 4096; i++) {
      const v = px[i]!;
      if (v < 0) continue;
      let rgb = cache.get(v);
      if (!rgb) {
        const h = hex(v);
        rgb = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
        cache.set(v, rgb);
      }
      img.data[i * 4] = rgb[0];
      img.data[i * 4 + 1] = rgb[1];
      img.data[i * 4 + 2] = rgb[2];
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    tex.update(true);
    const mat = new StandardMaterial("editor_print_mat", this.scene);
    mat.diffuseTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.emissiveColor = new Color3(0.9, 0.9, 0.9);
    mat.specularColor = Color3.Black();
    mat.backFaceCulling = false;
    const mesh = MeshBuilder.CreatePlane("editor_print", { size: 1 }, this.scene);
    mesh.material = mat;
    mesh.layerMask = EDITOR_LAYER;
    mesh.isPickable = false;
    mesh.parent = this.stage.root;
    return { mesh, tex, sig, face: -1 };
  }

  private place(d: Decal, g: PartGeom, face: number, pid: number): void {
    const [x0, y0, z0, x1, y1, z1] = g.aabb;
    const cx = ((x0 + x1) / 2) * M_PER_U;
    const cy = ((y0 + y1) / 2) * M_PER_U;
    const cz = ((z0 + z1) / 2) * M_PER_U;
    const nx = face === 3 ? 1 : face === 2 ? -1 : 0;
    const nz = face === 1 ? 1 : face === 0 ? -1 : 0;
    const w = (nx !== 0 ? z1 - z0 : x1 - x0) * M_PER_U;
    const h = (y1 - y0) * M_PER_U;
    const size = Math.max(0.1, Math.min(w, h) * 0.9);
    const out = nx !== 0 ? ((x1 - x0) / 2) * M_PER_U : ((z1 - z0) / 2) * M_PER_U;
    d.mesh.scaling.set(size, size, 1);
    d.mesh.position.set(cx + nx * (out + 0.006), cy, cz + nz * (out + 0.006));
    d.mesh.rotation.set(0, Math.atan2(-nx, -nz), 0);
    d.mesh.metadata = { pid };
    d.face = face;
  }

  dispose(): void {
    for (const pid of this.animated) {
      const m = this.stage.meshOf(pid);
      if (m) this.rest(m);
    }
    for (const g of this.geoms) {
      const m = this.stage.meshOf(g.pid);
      if (m) m.isVisible = true;
    }
    for (const d of this.decals.values()) {
      d.tex.dispose();
      d.mesh.material?.dispose();
      d.mesh.dispose();
    }
    this.decals.clear();
  }
}

function hash(px: Int16Array): number {
  let h = 5381;
  for (let i = 0; i < px.length; i++) h = (Math.imul(h, 33) + px[i]! + 2) | 0;
  return h;
}
