import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { PartGeom } from "@minik/core";
import type { EditorStage } from "../editor/stage";
import type { EditorTools } from "./tools";

/**
 * Visual layer for the editor scene (docs/14 §3.4, §3.9): Animate preview (same math as motion on the island:
 * `render/creation/motion-math`), floor section and multi-select highlight. Print and pattern
 * overlays are now built in the scene itself (`EditorStage.sync`) and look the same as the creation on the island;
 * here only the section bound is propagated to children. No timers: everything derives from the game clock in the frame hook.
 */

const BOX_H = 192;

export class StageFx {
  private t = 0;
  private readonly animated = new Set<number>();
  private lit = new Set<number>();
  private geoms: readonly PartGeom[] = [];
  private geomKey: unknown = null;

  constructor(
    _scene: Scene,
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
      const visible = g.aabb[1] < limit;
      mesh.isVisible = visible;
      // Print and pattern overlays are children of the part: they are hidden together in the section.
      for (const ch of mesh.getChildMeshes(true)) ch.isVisible = visible;
      // Multi-select highlight.
      if (multi.has(g.pid)) {
        mesh.renderOverlay = true;
        mesh.overlayColor = Color3.FromHexString("#E2705F");
        mesh.overlayAlpha = 0.4;
        next.add(g.pid);
      } else if (this.lit.has(g.pid)) mesh.renderOverlay = false;
      // Animate preview.
      const motions = this.tools.motionsFull(g.pid);
      if (motions.length > 0) {
        this.stage.preview(g.pid, motions, this.t, reduced);
        this.animated.add(g.pid);
      } else if (this.animated.has(g.pid)) {
        this.stage.stopPreview(g.pid);
        this.animated.delete(g.pid);
      }
    }
    this.lit = next;
    for (const pid of [...this.animated]) {
      if (c.parts.some((p) => p[0] === pid)) continue;
      this.animated.delete(pid);
    }
  }

  dispose(): void {
    for (const pid of this.animated) this.stage.stopPreview(pid);
    this.animated.clear();
    for (const g of this.geoms) {
      const m = this.stage.meshOf(g.pid);
      if (!m) continue;
      m.isVisible = true;
      for (const ch of m.getChildMeshes(true)) ch.isVisible = true;
    }
  }
}
