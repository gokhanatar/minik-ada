import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { FresnelParameters } from "@babylonjs/core/Materials/fresnelParameters.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { PlacementStatus } from "@minik/core";
import type { Mesh as GeoMesh } from "@minik/geo";
import { applyNodeTransform, setGeo } from "../objects/babylon-mesh";
import { M_PER_U, type TransformU } from "../objects/coords";
import type { ShadowCasters } from "../objects/shadow-casters";
import { dashPixels, ghostMotion, hexRgb01, PATTERN_PX, patternPixels, toneOf, TONE_HEX, type GhostTone } from "./ghost-style";

/**
 * Placement ghost (plan §4.3, docs/35 §3.12): the candidate object (an unmerged single mesh) is
 * tinted with the state tone; footprint cells are drawn on the ground with the tone's pattern;
 * colliding objects (`reasons[].otherUid`) are highlighted with a pulsing overlay. Color + pattern + motion.
 */

const TONES: readonly GhostTone[] = ["valid", "warn", "block", "float"];
const CELL_Y = 0.018;
const BAD_Y = 0.024;

export interface ConflictMark {
  geo: GeoMesh;
  t: TransformU;
  tone: GhostTone;
}

function color(tone: GhostTone): Color3 {
  const [r, g, b] = hexRgb01(TONE_HEX[tone]);
  return new Color3(r, g, b);
}

function cellsGeometry(mesh: Mesh, cells: ReadonlyArray<readonly [number, number]>, y: number): void {
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (const [cx, cz] of cells) {
    const b = pos.length / 3;
    pos.push(cx, y, cz, cx, y, cz + 1, cx + 1, y, cz + 1, cx + 1, y, cz);
    nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    uv.push(0, 0, 0, 1, 1, 1, 1, 0);
    // Counterclockwise seen from above in the left-handed scene (same winding as the island view).
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const vd = new VertexData();
  vd.positions = pos;
  vd.normals = nrm;
  vd.uvs = uv;
  vd.indices = idx;
  vd.applyToMesh(mesh, true);
  mesh.setEnabled(cells.length > 0);
}

export class GhostView {
  private readonly mesh: Mesh;
  private readonly mat: StandardMaterial;
  private readonly cells: Mesh;
  private readonly cellsMat: StandardMaterial;
  private readonly bad: Mesh;
  private readonly badMat: StandardMaterial;
  private readonly drop: Mesh;
  private readonly dropMat: StandardMaterial;
  private readonly conflictMat: StandardMaterial;
  private readonly patterns = new Map<GhostTone, BaseTexture>();
  private conflicts: Mesh[] = [];
  private conflictKey: string | null = null;
  private geo: GeoMesh | null = null;
  private t: TransformU | null = null;
  private tone: GhostTone = "valid";
  private toneT = 0;
  private clock = 0;
  private visible = false;
  reducedMotion = false;

  constructor(
    private readonly scene: Scene,
    palette: BaseTexture | null,
    private readonly casters: ShadowCasters | null = null,
  ) {
    for (const tone of TONES) {
      const tex = RawTexture.CreateRGBATexture(patternPixels(tone), PATTERN_PX, PATTERN_PX, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
      tex.wrapU = Constants.TEXTURE_WRAP_ADDRESSMODE;
      tex.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
      this.patterns.set(tone, tex);
    }

    this.mat = new StandardMaterial("ghost", scene);
    this.mat.diffuseTexture = palette;
    this.mat.specularColor = Color3.Black();
    this.mat.alpha = 0.82;
    this.mat.needDepthPrePass = true;
    this.mat.emissiveFresnelParameters = new FresnelParameters({ leftColor: Color3.White(), rightColor: Color3.Black(), bias: 0.1, power: 2 });
    this.mesh = new Mesh("ghost", scene);
    this.mesh.material = this.mat;
    this.mesh.isPickable = false;
    this.mesh.setEnabled(false);

    const flat = (name: string, zOffset: number) => {
      const m = new StandardMaterial(name, scene);
      m.disableLighting = true;
      m.diffuseColor = Color3.Black();
      m.specularColor = Color3.Black();
      m.backFaceCulling = false;
      m.zOffset = zOffset;
      return m;
    };
    this.cellsMat = flat("ghost_cells", -1);
    this.cells = new Mesh("ghost_cells", scene);
    this.cells.material = this.cellsMat;
    this.cells.isPickable = false;
    this.cells.setEnabled(false);

    this.badMat = flat("ghost_bad", -2);
    this.badMat.emissiveColor = color("block");
    this.badMat.opacityTexture = this.patterns.get("block")!;
    this.bad = new Mesh("ghost_bad", scene);
    this.bad.material = this.badMat;
    this.bad.isPickable = false;
    this.bad.setEnabled(false);

    this.dropMat = flat("ghost_drop", 0);
    this.dropMat.emissiveColor = color("float");
    const dash = RawTexture.CreateRGBATexture(dashPixels(), 16, 16, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE);
    dash.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
    this.dropMat.opacityTexture = dash;
    this.drop = new Mesh("ghost_drop", scene);
    const w = 0.03;
    const vd = new VertexData();
    // Two perpendicular strips: a dashed vertical line visible from every direction; height is set via scale.
    vd.positions = [-w, 0, 0, -w, 1, 0, w, 1, 0, w, 0, 0, 0, 0, -w, 0, 1, -w, 0, 1, w, 0, 0, w];
    vd.normals = [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0];
    vd.uvs = [0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0];
    vd.indices = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
    vd.applyToMesh(this.drop, false);
    this.drop.material = this.dropMat;
    this.drop.isPickable = false;
    this.drop.setEnabled(false);

    this.conflictMat = flat("ghost_conflict", -2);
    this.conflictMat.backFaceCulling = true;
    this.conflictMat.alpha = 0.45;

    this.applyTone("valid");
  }

  get isVisible(): boolean {
    return this.visible;
  }

  /** Shows the candidate mesh and its transform (not reloaded if the mesh has not changed). */
  show(geo: GeoMesh, t: TransformU): void {
    if (geo !== this.geo) {
      setGeo(this.mesh, geo);
      this.geo = geo;
    }
    this.t = t;
    if (!this.visible) {
      this.visible = true;
      this.mesh.setEnabled(true);
      this.casters?.add(this.mesh, true);
    }
    this.place();
  }

  setTransform(t: TransformU): void {
    this.t = t;
    this.place();
  }

  /** Validation result: tone, footprint cells, reason cells (occupied / off-island). */
  setStatus(status: PlacementStatus, cells: ReadonlyArray<readonly [number, number]>, badCells: ReadonlyArray<readonly [number, number]>): void {
    const tone = toneOf(status);
    if (tone !== this.tone) this.applyTone(tone);
    cellsGeometry(this.cells, cells, CELL_Y);
    cellsGeometry(this.bad, badCells, BAD_Y);
    if (!this.visible) {
      this.cells.setEnabled(false);
      this.bad.setEnabled(false);
    }
    this.place();
  }

  private applyTone(tone: GhostTone): void {
    const c = color(tone);
    // Motion restarts on every entry into a tone group (VALID: a single "settle").
    this.toneT = 0;
    this.tone = tone;
    this.mat.emissiveColor = c.scale(0.38);
    this.mat.diffuseColor = Color3.Lerp(Color3.White(), c, 0.35);
    this.mat.emissiveFresnelParameters!.leftColor = c;
    this.cellsMat.emissiveColor = c;
    this.cellsMat.opacityTexture = this.patterns.get(tone)!;
  }

  /** If `key` is given and matches the previous one, overlays are not rebuilt (every step while dragging). */
  setConflicts(list: readonly ConflictMark[], key?: string): void {
    if (key !== undefined && key === this.conflictKey) return;
    this.conflictKey = key ?? null;
    for (const m of this.conflicts) m.dispose();
    this.conflicts = list.map((c, i) => {
      const m = new Mesh(`ghost_conflict_${i}`, this.scene);
      setGeo(m, c.geo);
      const mat = this.conflictMat.clone(`ghost_conflict_${i}`);
      mat.emissiveColor = color(c.tone);
      m.material = mat;
      m.isPickable = false;
      applyNodeTransform(m, c.t, { s: 1.02 });
      m.onDisposeObservable.addOnce(() => mat.dispose());
      return m;
    });
  }

  private place(): void {
    const t = this.t;
    if (!t) return;
    const mo = ghostMotion(this.tone, this.toneT, this.reducedMotion);
    applyNodeTransform(this.mesh, t, mo);
    const floating = this.tone === "float" && t.pos[1] > 0;
    this.drop.setEnabled(this.visible && floating);
    if (floating) {
      const h = t.pos[1] * M_PER_U + mo.dy;
      this.drop.position.set(t.pos[0] * M_PER_U, 0, t.pos[2] * M_PER_U);
      this.drop.scaling.set(1, Math.max(0.01, h), 1);
      (this.dropMat.opacityTexture as RawTexture).vScale = Math.max(1, h * 6);
    }
    if (this.visible) {
      this.cells.setEnabled(this.cells.getTotalIndices() > 0);
      this.bad.setEnabled(this.bad.getTotalIndices() > 0);
    }
  }

  update(dt: number): void {
    if (!this.visible) return;
    this.clock += dt;
    this.toneT += dt;
    this.place();
    if (!this.reducedMotion) {
      // Pattern flow: the yellow/red/purple ground marker moves; green is a still glow.
      const tex = this.cellsMat.opacityTexture as RawTexture | null;
      if (tex && this.tone !== "valid") tex.uOffset = (this.clock * 0.35) % 1;
      (this.badMat.opacityTexture as RawTexture).uOffset = (this.clock * 0.35) % 1;
      const a = 0.3 + 0.25 * (0.5 + 0.5 * Math.sin(this.clock * 2 * Math.PI * 1.2));
      for (const m of this.conflicts) if (m.material) m.material.alpha = a;
    }
  }

  hide(): void {
    this.visible = false;
    this.mesh.setEnabled(false);
    this.cells.setEnabled(false);
    this.bad.setEnabled(false);
    this.drop.setEnabled(false);
    this.casters?.remove(this.mesh);
    this.setConflicts([]);
  }

  dispose(): void {
    this.hide();
    for (const m of [this.mesh, this.cells, this.bad, this.drop]) m.dispose();
    for (const t of this.patterns.values()) t.dispose();
  }
}
