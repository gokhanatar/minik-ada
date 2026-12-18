import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector.js";
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import type { Light } from "@babylonjs/core/Lights/light.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { flatPartOf, flattenCreation, type FlatMotion, type FlatPart, type PartGeom, type PartXf } from "@minik/core";
import { bounds } from "@minik/geo";
import { buildPrintAtlas, geoToBabylon, CreationBaker, M_PER_U, mergeOverlays, mergePlaced, OverlayMaterials, overlayMesh, partOverlays, previewMatrix, type NodeFrame, type PartRecipes, type PrintAtlas } from "@minik/render";
import type { Mesh as GeoMesh } from "@minik/geo";
import type { Creation, SaveRoot } from "@minik/schema";
import type { ContentDb } from "@minik/content";
import type { Hit } from "./session";

/**
 * Isolated editor scene (docs/14 §3.2): inside the same Babylon `Scene` as the island scene, but with its own root
 * node (far offset), its own layer mask, its own camera and its own studio light. Island objects are invisible to the editor
 * camera, editor objects are invisible to the island camera; island lights do not illuminate editor objects
 * (the Sky Dial has no effect). The board is 8x8 cells, the size box 8x8x12 cells.
 *
 * Core coordinates are U (integer); scene meters = U / 16 (`M_PER_U`). One mesh per static part
 * (for selection/dragging); the single baked mesh is drawn only on the island after Finish.
 */

export const EDITOR_LAYER = 0x10000000;
/** World offset of the editor root (m): far from the island, outside the camera clip planes. */
const OFFSET = new Vector3(4096, 0, 4096);
const DEG = Math.PI / 180;
const BOX_U: [number, number, number] = [128, 192, 128];

interface PartMesh {
  mesh: Mesh;
  sig: string;
}

export interface StageOptions {
  scene: Scene;
  content: ContentDb;
  recipes: PartRecipes;
  material: Material;
}

const norm = (n: number) => (Math.abs(n) < 0.5 ? 0 : Math.sign(n));

export class EditorStage {
  readonly root: TransformNode;
  readonly camera: ArcRotateCamera;
  private readonly scene: Scene;
  private readonly content: ContentDb;
  private readonly material: Material;
  private readonly baker: CreationBaker;
  /** Print and pattern overlays: same material and same face as the creation on the island (`render/creation/overlay`). */
  private readonly overlayMats: OverlayMaterials;
  private printMat: Material | null = null;
  private atlasSig = "";
  private readonly parts = new Map<number, PartMesh>();
  /** The part's node frame for the Animate preview (local box and position). */
  private readonly frames = new WeakMap<Mesh, NodeFrame>();
  private readonly statics: Mesh[] = [];
  private readonly lights: Light[] = [];
  private readonly saved: Array<{ light: Light; mask: number }> = [];
  private readonly selBox: Mesh;
  private readonly marker: Mesh;
  private ghost: { mesh: Mesh; sig: string } | null = null;
  private prevCamera: Camera | null = null;
  private shown = false;
  private t = 0;
  private hiddenPid: number | null = null;

  constructor(o: StageOptions) {
    this.scene = o.scene;
    this.content = o.content;
    this.material = o.material;
    this.baker = new CreationBaker(o.recipes);
    const scene = o.scene;
    this.overlayMats = new OverlayMaterials(scene);
    this.root = new TransformNode("editor_root", scene);
    this.root.position.copyFrom(OFFSET);

    // Environment: a cream-blue dome at infinite distance, ground board, grid and size box lines.
    const dome = MeshBuilder.CreateSphere("editor_dome", { diameter: 300, sideOrientation: Mesh.BACKSIDE, segments: 12 }, scene);
    const domeMat = new StandardMaterial("editor_dome_mat", scene);
    domeMat.disableLighting = true;
    domeMat.emissiveColor = Color3.FromHexString("#E9EEF6");
    domeMat.backFaceCulling = false;
    dome.material = domeMat;
    dome.infiniteDistance = true;
    dome.isPickable = false;
    this.adopt(dome, false);

    const table = MeshBuilder.CreateBox("editor_table", { width: 8.6, height: 0.4, depth: 8.6 }, scene);
    const tableMat = new StandardMaterial("editor_table_mat", scene);
    tableMat.diffuseColor = Color3.FromHexString("#FBF1DC");
    tableMat.specularColor = Color3.Black();
    tableMat.emissiveColor = Color3.FromHexString("#F1E4C8");
    table.material = tableMat;
    table.position.set(4, -0.2, 4);
    table.isPickable = false;
    this.adopt(table);

    const grid: Vector3[][] = [];
    for (let i = 0; i <= 8; i++) {
      grid.push([new Vector3(i, 0.01, 0), new Vector3(i, 0.01, 8)]);
      grid.push([new Vector3(0, 0.01, i), new Vector3(8, 0.01, i)]);
    }
    const gridLines = MeshBuilder.CreateLineSystem("editor_grid", { lines: grid }, scene);
    gridLines.color = Color3.FromHexString("#D9C9A6");
    gridLines.isPickable = false;
    this.adopt(gridLines);

    const [bw, bh, bd] = [BOX_U[0] * M_PER_U, BOX_U[1] * M_PER_U, BOX_U[2] * M_PER_U];
    const c = [
      [0, 0, 0], [bw, 0, 0], [bw, 0, bd], [0, 0, bd],
      [0, bh, 0], [bw, bh, 0], [bw, bh, bd], [0, bh, bd],
    ].map(([x, y, z]) => new Vector3(x!, y!, z!));
    const edge = (a: number, b: number) => [c[a]!, c[b]!];
    const frame = MeshBuilder.CreateLineSystem("editor_box", { lines: [edge(0, 4), edge(1, 5), edge(2, 6), edge(3, 7), edge(4, 5), edge(5, 6), edge(6, 7), edge(7, 4)] }, scene);
    frame.color = Color3.FromHexString("#B7C5DA");
    frame.alpha = 0.6;
    frame.isPickable = false;
    this.adopt(frame);

    // Selection box (wireframe) and socket marker.
    this.selBox = MeshBuilder.CreateBox("editor_sel", { size: 1 }, scene);
    const selMat = new StandardMaterial("editor_sel_mat", scene);
    selMat.wireframe = true;
    selMat.disableLighting = true;
    selMat.emissiveColor = Color3.FromHexString("#E2705F");
    this.selBox.material = selMat;
    this.selBox.isPickable = false;
    this.selBox.setEnabled(false);
    this.adopt(this.selBox);
    this.marker = MeshBuilder.CreateSphere("editor_marker", { diameter: 0.34, segments: 8 }, scene);
    const markMat = new StandardMaterial("editor_marker_mat", scene);
    markMat.disableLighting = true;
    markMat.emissiveColor = Color3.FromHexString("#4FB86A");
    this.marker.material = markMat;
    this.marker.isPickable = false;
    this.marker.setEnabled(false);
    this.adopt(this.marker);

    // Fixed studio light (daytime): lights only the editor layer.
    const hemi = new HemisphericLight("editor_hemi", new Vector3(0, 1, 0), scene);
    hemi.intensity = 0.8;
    hemi.groundColor = new Color3(0.62, 0.58, 0.68);
    hemi.includeOnlyWithLayerMask = EDITOR_LAYER;
    const sun = new DirectionalLight("editor_sun", new Vector3(-0.4, -1, -0.5), scene);
    sun.intensity = 0.6;
    sun.includeOnlyWithLayerMask = EDITOR_LAYER;
    this.lights.push(hemi, sun);

    this.camera = new ArcRotateCamera("editor_cam", -Math.PI / 2 - 0.65, 1.05, 24, new Vector3(OFFSET.x + 4, 2.2, OFFSET.z + 4), scene);
    this.camera.fov = (25 * Math.PI) / 180;
    this.camera.minZ = 0.5;
    this.camera.maxZ = 400;
    this.camera.layerMask = EDITOR_LAYER;
    // Editor tilt 5..85 degrees (docs/18 §3.7); beta is measured from the vertical.
    this.camera.lowerBetaLimit = 5 * DEG;
    this.camera.upperBetaLimit = 85 * DEG;
    this.camera.lowerRadiusLimit = 7;
    this.camera.upperRadiusLimit = 46;
    this.root.setEnabled(false);
    this.camera.detachControl();
    this.setVisible(false);
  }

  private adopt(m: Mesh, parented = true): void {
    m.layerMask = EDITOR_LAYER;
    if (parented) m.parent = this.root;
    this.statics.push(m);
  }

  private setVisible(on: boolean): void {
    for (const m of this.statics) m.setEnabled(on);
    this.selBox.setEnabled(false);
    this.marker.setEnabled(false);
    for (const l of this.lights) l.setEnabled(on);
    for (const p of this.parts.values()) p.mesh.setEnabled(on);
    this.ghost?.mesh.setEnabled(false);
  }

  get visible(): boolean {
    return this.shown;
  }

  /** Activates the editor camera; island lights do not illuminate editor objects. */
  show(): void {
    if (this.shown) return;
    this.shown = true;
    this.prevCamera = this.scene.activeCamera;
    this.scene.activeCamera = this.camera;
    this.saved.length = 0;
    for (const l of this.scene.lights) {
      if (this.lights.includes(l)) continue;
      this.saved.push({ light: l, mask: l.excludeWithLayerMask });
      l.excludeWithLayerMask = l.excludeWithLayerMask | EDITOR_LAYER;
    }
    this.root.setEnabled(true);
    this.setVisible(true);
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    for (const s of this.saved) s.light.excludeWithLayerMask = s.mask;
    this.saved.length = 0;
    if (this.prevCamera) this.scene.activeCamera = this.prevCamera;
    this.prevCamera = null;
    this.setGhost(null);
    this.setVisible(false);
    this.root.setEnabled(false);
  }

  /** Per frame: keep the active camera, animate the marker glow. */
  update(dt: number, reduced: boolean): void {
    if (!this.shown) return;
    if (this.scene.activeCamera !== this.camera) this.scene.activeCamera = this.camera;
    this.t += dt;
    if (this.marker.isEnabled()) {
      const s = reduced ? 1 : 1 + 0.18 * Math.sin(this.t * 9);
      this.marker.scaling.setAll(s);
    }
  }

  // --- Camera ---------------------------------------------------------------------

  orbit(dx: number, dy: number): void {
    this.camera.alpha -= dx * 0.008;
    this.camera.beta = Math.min(this.camera.upperBetaLimit ?? 1.48, Math.max(this.camera.lowerBetaLimit ?? 0.09, this.camera.beta - dy * 0.006));
  }

  zoom(factor: number): void {
    this.camera.radius = Math.min(this.camera.upperRadiusLimit ?? 46, Math.max(this.camera.lowerRadiusLimit ?? 7, this.camera.radius / factor));
  }

  /** Two-finger twist: rotates the camera around the target (radians). */
  twist(rad: number): void {
    this.camera.alpha -= rad;
  }

  /** Button step: horizontal rotation (degrees). */
  orbitStep(deg: number): void {
    this.camera.alpha += deg * DEG;
  }

  /** Button: view height presets (side, middle, top-down). */
  tiltPreset(): void {
    const presets = [25, 50, 75].map((d) => d * DEG);
    const next = presets.find((b) => b > this.camera.beta + 0.05) ?? presets[0]!;
    this.camera.beta = next;
  }

  /** Moves the target to a point (U) (obstacle focus). */
  focus(u: readonly [number, number, number]): void {
    this.camera.target.set(OFFSET.x + u[0] * M_PER_U, u[1] * M_PER_U, OFFSET.z + u[2] * M_PER_U);
  }

  /** Camera position in editor coordinates (U). */
  cameraPosU(): [number, number, number] {
    const p = this.camera.position;
    return [(p.x - OFFSET.x) / M_PER_U, p.y / M_PER_U, (p.z - OFFSET.z) / M_PER_U];
  }

  // --- Pick ray ---------------------------------------------------------------------

  private toU(p: Vector3): [number, number, number] {
    return [(p.x - OFFSET.x) / M_PER_U, p.y / M_PER_U, (p.z - OFFSET.z) / M_PER_U];
  }

  /** Part at the screen point (CSS px, canvas-local); `exclude` skips the dragged part. */
  pickPart(x: number, y: number, exclude?: number): { pid: number; hit: Hit } | null {
    const info = this.scene.pick(x, y, (m) => (m.metadata as { editorPid?: number } | null)?.editorPid !== undefined && (m.metadata as { editorPid: number }).editorPid !== exclude && m.isEnabled(), false, this.camera);
    if (!info?.hit || !info.pickedMesh || !info.pickedPoint) return null;
    const pid = (info.pickedMesh.metadata as { editorPid: number }).editorPid;
    const n = info.getNormal(true, true);
    const normal: [number, number, number] = n ? [norm(n.x), norm(n.y), norm(n.z)] : [0, 1, 0];
    // Dominant axis: so side and top faces do not get mixed up.
    if (n) {
      const ax = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
      const big = ax.indexOf(Math.max(...ax));
      normal[0] = big === 0 ? Math.sign(n.x) : 0;
      normal[1] = big === 1 ? Math.sign(n.y) : 0;
      normal[2] = big === 2 ? Math.sign(n.z) : 0;
    }
    return { pid, hit: { point: this.toU(info.pickedPoint), normal } };
  }

  /** Intersection of the ray with the ground plane (y = 0) (U); clamped to the box if it leaves the board. */
  pickGround(x: number, y: number): Hit | null {
    const ray = this.scene.createPickingRay(x, y, null as unknown as Matrix, this.camera);
    if (ray.direction.y >= -1e-4) return null;
    const t = -ray.origin.y / ray.direction.y;
    const p = ray.origin.add(ray.direction.scale(t));
    const u = this.toU(p);
    const clamp = (v: number, max: number) => Math.min(max - 1, Math.max(1, v));
    return { point: [clamp(u[0], BOX_U[0]), 0, clamp(u[2], BOX_U[2])], normal: [0, 1, 0] };
  }

  // --- Parts ------------------------------------------------------------------------

  private flatMesh(flat: FlatPart, offset: readonly [number, number, number], bare: boolean, atlas: PrintAtlas | null = null): Mesh {
    const defaults = this.content.get<{ defaultColors?: number[] }>(flat.recipeId)?.defaultColors;
    const mesh = this.baker.partMesh(flat, 0, defaults);
    const t = flat.transform;
    const pos: [number, number, number] = bare ? [0, 0, 0] : [(t.pos[0] + offset[0]) * M_PER_U, (t.pos[1] + offset[1]) * M_PER_U, (t.pos[2] + offset[2]) * M_PER_U];
    const yaw = bare ? 0 : t.yaw;
    const placed = mergePlaced([{ mesh, pos, yaw }]);
    const m = geoToBabylon("editor_part", placed, this.scene, this.material);
    m.layerMask = EDITOR_LAYER;
    m.parent = this.root;
    if (!bare) {
      this.addOverlays(m, flat, mesh, pos, yaw, atlas);
      const b = bounds(mesh);
      const cx = (b.min[0] + b.max[0]) / 2;
      const cz = (b.min[2] + b.max[2]) / 2;
      this.frames.set(m, { pos, yaw, pivot: [cx, b.min[1], cz, (b.min[1] + b.max[1]) / 2], hinge: [b.min[0], cz] });
    }
    return m;
  }

  /** Print and pattern overlays are children of the part: they travel with it in the Animate preview and the section. */
  private addOverlays(m: Mesh, flat: FlatPart, local: GeoMesh, pos: [number, number, number], yaw: number, atlas: PrintAtlas | null): void {
    const ov = partOverlays(flat, local, atlas, flat.colors.length);
    const add = (geo: Parameters<typeof overlayMesh>[2] | null, mat: Material | null, name: string) => {
      if (!geo || !mat) return;
      const placed = mergeOverlays([{ geo, pos, yaw }]);
      if (!placed) return;
      const o = overlayMesh(this.scene, name, placed, mat);
      o.layerMask = EDITOR_LAYER;
      o.parent = m;
    };
    add(ov.print, this.printMat, "editor_print");
    add(ov.pattern, ov.pattern ? this.overlayMats.pattern(ov.patternKind) : null, "editor_pattern");
  }

  /**
   * Applies the saved draft to the scene: only the mesh of a changed part is rebuilt. Unsupported
   * parts are purple; the selected part is marked with a wireframe.
   */
  sync(root: SaveRoot, c: Creation, geoms: readonly PartGeom[], selected: number | null, orphans: ReadonlySet<number>): void {
    const flat = flattenCreation(root, this.content, c);
    const pivot = flat.pivot;
    const seen = new Set<number>();
    // Print atlas: all drawings in a single texture (same as the bake on the island); refreshed if the set of drawings changes.
    const atlas = buildPrintAtlas(flat.parts.flatMap((fp) => (fp.drawing !== undefined ? [fp.drawing] : [])));
    const aSig = atlas ? [...atlas.slots.keys()].join("|") : "";
    if (aSig !== this.atlasSig) {
      this.atlasSig = aSig;
      this.overlayMats.disposePrint(this.printMat);
      this.printMat = atlas ? this.overlayMats.print("editor_print_mat", atlas.rgba) : null;
    }
    for (const fp of flat.parts) {
      const pid = fp.path[fp.path.length - 1]!;
      seen.add(pid);
      const slot = fp.drawing !== undefined ? (atlas?.slots.get(fp.drawing) ?? -1) : -1;
      const sig = `${fp.recipeId}|${JSON.stringify(fp.params)}|${fp.transform.pos.join(",")}|${fp.transform.yaw}|${fp.transform.tilt}|${fp.transform.scale.join(",")}|${fp.colors.join(",")}|${pivot[0]},${pivot[2]}|${fp.pattern ? JSON.stringify(fp.pattern) : ""}|${slot >= 0 ? `${aSig}#${slot}` : ""}`;
      const have = this.parts.get(pid);
      if (have?.sig === sig) continue;
      have?.mesh.dispose();
      const mesh = this.flatMesh(fp, pivot, false, atlas);
      mesh.metadata = { editorPid: pid };
      mesh.isPickable = true;
      mesh.setEnabled(this.shown);
      this.parts.set(pid, { mesh, sig });
    }
    for (const [pid, p] of this.parts) {
      if (seen.has(pid)) continue;
      p.mesh.dispose();
      this.parts.delete(pid);
    }
    for (const [pid, p] of this.parts) {
      const orphan = orphans.has(pid);
      p.mesh.renderOverlay = orphan;
      if (orphan) {
        p.mesh.overlayColor = Color3.FromHexString("#8E63D9");
        p.mesh.overlayAlpha = 0.55;
      }
      p.mesh.visibility = pid === this.hiddenPid ? 0.3 : 1;
    }
    const g = selected !== null ? geoms.find((x) => x.pid === selected) : undefined;
    if (g) {
      const [x0, y0, z0, x1, y1, z1] = g.aabb;
      const pad = 0.04;
      this.selBox.position.set(((x0 + x1) / 2) * M_PER_U, ((y0 + y1) / 2) * M_PER_U, ((z0 + z1) / 2) * M_PER_U);
      this.selBox.scaling.set((x1 - x0) * M_PER_U + pad, (y1 - y0) * M_PER_U + pad, (z1 - z0) * M_PER_U + pad);
      this.selBox.parent = this.root;
      this.selBox.setEnabled(this.shown);
    } else this.selBox.setEnabled(false);
  }

  /**
   * Animate preview: same math as the node on the island (`render/creation/motion-math`), in the part's
   * local axes. A tap-toggle goes back and forth on its own in the preview.
   */
  preview(pid: number, motions: readonly FlatMotion[], t: number, reduced: boolean): void {
    const mesh = this.parts.get(pid)?.mesh;
    const f = mesh ? this.frames.get(mesh) : undefined;
    if (!mesh || !f) return;
    const open = reduced ? 0 : 0.5 - 0.5 * Math.cos((t % 2.4) * ((Math.PI * 2) / 2.4));
    const m = new Float32Array(16);
    mesh.setPreTransformMatrix(previewMatrix(m, 0, motions, f, t, open, reduced) ? Matrix.FromArray(m) : Matrix.Identity());
  }

  stopPreview(pid: number): void {
    this.parts.get(pid)?.mesh.setPreTransformMatrix(Matrix.Identity());
  }

  /** The part's scene mesh (editor-tools: floor section, animate preview, print decal). */
  meshOf(pid: number): Mesh | undefined {
    return this.parts.get(pid)?.mesh;
  }

  /** Fades the original mesh of the dragged part. */
  hideOriginal(pid: number | null): void {
    this.hiddenPid = pid;
    for (const [id, p] of this.parts) p.mesh.visibility = id === pid ? 0.3 : 1;
  }

  /**
   * Drag ghost. If `ref` is given it is a new part; the same applies to an existing part: the ghost is built with `FlatPart`,
   * and position/yaw come from the node (not rebuilt on every move). `socketAt` is the position (U) of the captured socket:
   * the glowing marker.
   */
  setGhost(g: { ref: string; xf: PartXf; colors?: readonly number[]; handles?: Readonly<Record<string, number>> } | null, socketAt?: readonly [number, number, number] | null): void {
    if (!g) {
      this.ghost?.mesh.setEnabled(false);
      this.marker.setEnabled(false);
      return;
    }
    const flat = flatPartOf(this.content, g.ref, { pos: [0, 0, 0], yaw: 0, tilt: g.xf.tilt, scale: g.xf.scale }, g.colors, g.handles);
    if (!flat) return;
    const sig = `${g.ref}|${g.xf.tilt}|${g.xf.scale.join(",")}|${(g.colors ?? []).join(",")}`;
    if (this.ghost?.sig !== sig) {
      this.ghost?.mesh.dispose();
      const mesh = this.flatMesh(flat, [0, 0, 0], true);
      mesh.isPickable = false;
      mesh.visibility = 0.7;
      this.ghost = { mesh, sig };
    }
    const m = this.ghost.mesh;
    m.setEnabled(this.shown);
    m.position.set(g.xf.pos[0] * M_PER_U, g.xf.pos[1] * M_PER_U, g.xf.pos[2] * M_PER_U);
    m.rotation.set(0, g.xf.yaw * DEG, 0);
    m.renderOverlay = socketAt != null;
    if (socketAt) {
      m.overlayColor = Color3.FromHexString("#4FB86A");
      m.overlayAlpha = 0.28;
      this.marker.position.set(socketAt[0] * M_PER_U, socketAt[1] * M_PER_U, socketAt[2] * M_PER_U);
      this.marker.parent = this.root;
      this.marker.setEnabled(this.shown);
    } else this.marker.setEnabled(false);
  }

  /** Required cleanup: deletes all Babylon objects. */
  dispose(): void {
    this.hide();
    for (const p of this.parts.values()) p.mesh.dispose();
    this.parts.clear();
    this.ghost?.mesh.dispose();
    for (const m of this.statics) m.dispose(false, true);
    for (const l of this.lights) l.dispose();
    this.overlayMats.dispose();
    this.camera.dispose();
    this.root.dispose();
  }
}
