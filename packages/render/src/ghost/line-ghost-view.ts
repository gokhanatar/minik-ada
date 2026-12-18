import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { FresnelParameters } from "@babylonjs/core/Materials/fresnelParameters.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Mesh as GeoMesh } from "@minik/geo";
import { applyNodeTransform, setGeo } from "../objects/babylon-mesh";
import type { TransformU } from "../objects/coords";
import { hexRgb01, TONE_HEX, type GhostTone } from "./ghost-style";

/**
 * Line mode ghosts (docs/16 §3.5, plan §13 item 12): each candidate piece along the line is a separate
 * single mesh. A valid piece is green, an invalid one red with a slight shake (text-free: color + motion),
 * a piece without enough material is faded. The pool grows and never shrinks (at most one line = 64 pieces).
 */

export type LinePieceTone = "ok" | "bad" | "poor";

export interface LineGhostPiece {
  geo: GeoMesh;
  t: TransformU;
  tone: LinePieceTone;
}

function material(scene: Scene, name: string, palette: BaseTexture | null, tone: GhostTone, alpha: number): StandardMaterial {
  const [r, g, b] = hexRgb01(TONE_HEX[tone]);
  const c = new Color3(r, g, b);
  const m = new StandardMaterial(name, scene);
  m.diffuseTexture = palette;
  m.specularColor = Color3.Black();
  m.alpha = alpha;
  m.needDepthPrePass = true;
  m.emissiveColor = c.scale(0.38);
  m.diffuseColor = Color3.Lerp(Color3.White(), c, 0.35);
  m.emissiveFresnelParameters = new FresnelParameters({ leftColor: c, rightColor: Color3.Black(), bias: 0.1, power: 2 });
  return m;
}

export class LineGhostView {
  private readonly pool: Array<{ mesh: Mesh; geo: GeoMesh | null }> = [];
  private readonly mats: Record<LinePieceTone, StandardMaterial>;
  private pieces: readonly LineGhostPiece[] = [];
  private clock = 0;
  reducedMotion = false;

  constructor(
    private readonly scene: Scene,
    palette: BaseTexture | null,
  ) {
    this.mats = {
      ok: material(scene, "line_ok", palette, "valid", 0.82),
      bad: material(scene, "line_bad", palette, "block", 0.7),
      poor: material(scene, "line_poor", palette, "warn", 0.38),
    };
  }

  get count(): number {
    return this.pieces.length;
  }

  show(pieces: readonly LineGhostPiece[]): void {
    this.pieces = pieces;
    while (this.pool.length < pieces.length) {
      const mesh = new Mesh(`line_ghost_${this.pool.length}`, this.scene);
      mesh.isPickable = false;
      mesh.setEnabled(false);
      this.pool.push({ mesh, geo: null });
    }
    this.pool.forEach((slot, i) => {
      const p = pieces[i];
      if (!p) {
        slot.mesh.setEnabled(false);
        return;
      }
      if (slot.geo !== p.geo) {
        setGeo(slot.mesh, p.geo);
        slot.geo = p.geo;
      }
      slot.mesh.material = this.mats[p.tone];
      slot.mesh.setEnabled(true);
    });
    this.place();
  }

  private place(): void {
    const shake = this.reducedMotion ? 0 : Math.sin(this.clock * 2 * Math.PI * 2.4) * 0.03;
    this.pieces.forEach((p, i) => {
      const slot = this.pool[i];
      if (slot) applyNodeTransform(slot.mesh, p.t, p.tone === "bad" ? { dx: shake } : undefined);
    });
  }

  update(dt: number): void {
    if (this.pieces.length === 0) return;
    this.clock += dt;
    this.place();
  }

  hide(): void {
    this.pieces = [];
    for (const s of this.pool) s.mesh.setEnabled(false);
  }

  dispose(): void {
    for (const s of this.pool) s.mesh.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
