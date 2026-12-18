import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { Matrix } from "@babylonjs/core/Maths/math.vector.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";

/**
 * Brush preview (docs/17 §3.6, §3.10): cells under the finger and in the stroke are lit squares;
 * skipped cells are red. The terrain mesh is not rebuilt; a separate thin overlay (thin instance).
 */
export class BrushPreview {
  private readonly mesh: Mesh;
  private readonly bad: Mesh;
  private badLeft = 0;

  constructor(scene: Scene) {
    const mk = (name: string, color: Color3, alpha: number): Mesh => {
      const m = MeshBuilder.CreateGround(name, { width: 0.9, height: 0.9 }, scene);
      const mat = new StandardMaterial(name, scene);
      mat.disableLighting = true;
      mat.emissiveColor = color;
      mat.alpha = alpha;
      mat.alphaMode = Constants.ALPHA_COMBINE;
      mat.zOffset = -2;
      mat.fogEnabled = false;
      m.material = mat;
      m.isPickable = false;
      m.thinInstanceCount = 0;
      return m;
    };
    this.mesh = mk("terrain-brush", new Color3(1, 0.96, 0.75), 0.5);
    this.bad = mk("terrain-brush-bad", new Color3(0.85, 0.28, 0.25), 0.55);
  }

  /** Cells: [x, z]; `height` is the cell top surface (m). */
  show(cells: ReadonlyArray<readonly [number, number]>, height: (x: number, z: number) => number): void {
    this.set(this.mesh, cells, height);
  }

  /** Briefly shows skipped cells in red. */
  flashBad(cells: ReadonlyArray<readonly [number, number]>, height: (x: number, z: number) => number): void {
    this.set(this.bad, cells, height);
    this.badLeft = 1.2;
  }

  update(dt: number): void {
    if (this.badLeft <= 0) return;
    this.badLeft -= dt;
    if (this.badLeft <= 0) this.bad.thinInstanceCount = 0;
  }

  clear(): void {
    this.mesh.thinInstanceCount = 0;
    this.bad.thinInstanceCount = 0;
  }

  dispose(): void {
    this.mesh.material?.dispose();
    this.bad.material?.dispose();
    this.mesh.dispose();
    this.bad.dispose();
  }

  private set(m: Mesh, cells: ReadonlyArray<readonly [number, number]>, height: (x: number, z: number) => number): void {
    if (cells.length === 0) {
      m.thinInstanceCount = 0;
      return;
    }
    const buf = new Float32Array(cells.length * 16);
    cells.forEach(([x, z], i) => Matrix.Translation(x + 0.5, height(x + 0.5, z + 0.5) + 0.04, z + 0.5).copyToArray(buf, i * 16));
    m.thinInstanceSetBuffer("matrix", buf, 16, false);
    m.thinInstanceCount = cells.length;
  }
}
