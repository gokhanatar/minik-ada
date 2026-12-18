import { drawing, type Store } from "@minik/core";
import type * as T from "@minik/ui/editor-tools";

/**
 * Drawing Board logic (docs/14 §3.8): 64x64 palette-indexed canvas, in-board undo (30 strokes),
 * symmetry, stamp. Nothing is written to the save while the board is open; on Done a single command group
 * (`drawing.create` + `drawing.save` + `drawing.attach`, one undo step) is sent, on Cancel none.
 */

export const UNDO_MAX = 30;
const BRUSH = drawing.BRUSH_SIZES;

export class BoardSession {
  pixels: Int16Array = drawing.blankPixels();
  color = 9;
  tool: T.BoardTool = "brush";
  size = 1;
  stamp = 0;
  sym: 0 | 1 | 2 | 3 = 0;
  rev = 0;
  private readonly undoStack: Int16Array[] = [];
  private base: Int16Array | null = null;
  private pts: Array<readonly [number, number]> = [];

  constructor(
    private readonly store: Store,
    private readonly target: { creation: number; pid: number },
    /** If the part already has a print, it is edited in place. */
    initial: Int16Array | null,
  ) {
    if (initial) this.pixels = initial.slice();
  }

  view(): T.BoardView {
    return {
      pixels: this.pixels,
      color: this.color,
      tool: this.tool,
      size: this.size,
      stamp: this.stamp,
      stampCount: drawing.STAMPS.length,
      sym: this.sym,
      canUndo: this.undoStack.length > 0,
      usedColors: drawing.colorsOf(this.pixels).length,
      maxColors: drawing.MAX_COLORS,
      rev: this.rev,
    };
  }

  private push(prev: Int16Array): void {
    this.undoStack.push(prev);
    if (this.undoStack.length > UNDO_MAX) this.undoStack.shift();
  }

  /** A 16th color is rejected: at most 15 colors (docs/14 §3.8); the canvas does not change on that stroke. */
  private tooMany(px: Int16Array): boolean {
    return drawing.colorsOf(px).length > drawing.MAX_COLORS;
  }

  stroke(points: ReadonlyArray<readonly [number, number]>, end: boolean): void {
    const clamp = (n: number) => Math.max(0, Math.min(drawing.DRAWING_SIZE - 1, Math.round(n)));
    // Non-numeric points (canvas not laid out) do not enter the stroke: Bresenham would loop forever.
    const add = points.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [clamp(p[0]), clamp(p[1])] as const);
    if (this.tool === "fill") {
      if (add.length === 0 || this.base) return;
      const [x, y] = add[0]!;
      const next = drawing.floodFill(this.pixels, x, y, this.color);
      if (!this.tooMany(next)) {
        this.push(this.pixels);
        this.pixels = next;
        this.rev++;
      }
      return;
    }
    if (add.length > 0) {
      if (!this.base) {
        this.base = this.pixels;
        this.pts = [];
      }
      // Stamp: a single press per stroke (first point); brush/eraser: all points.
      this.pts = this.tool === "stamp" ? (this.pts.length === 0 ? [add[0]!] : this.pts) : [...this.pts, ...add];
      const spec: drawing.StrokeSpec = {
        color: this.tool === "eraser" ? null : this.color,
        size: BRUSH[this.size] ?? BRUSH[1],
        points: this.pts.slice(0, 512),
        sym: this.sym,
        ...(this.tool === "stamp" ? { stamp: { shape: this.stamp, size: this.size } } : {}),
      };
      const next = drawing.rasterStroke(this.base, spec);
      if (!this.tooMany(next)) {
        this.pixels = next;
        this.rev++;
      }
    }
    if (end && this.base) {
      if (this.pixels !== this.base) this.push(this.base);
      this.base = null;
      this.pts = [];
    }
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.pixels = prev;
    this.base = null;
    this.rev++;
  }

  clear(): void {
    if (drawing.colorsOf(this.pixels).length === 0) return;
    this.push(this.pixels);
    this.pixels = drawing.blankPixels();
    this.rev++;
  }

  isEmpty(): boolean {
    return drawing.colorsOf(this.pixels).length === 0;
  }

  /** Done: an empty canvas writes nothing. The drawing is created, saved and stamped onto the part (single undo). */
  commit(): boolean {
    if (this.isEmpty()) return true;
    const data = drawing.encodeDrawing(this.pixels);
    if (data === null) return false;
    const id = this.store.getRoot().meta.nextUid;
    const r = this.store.dispatch({
      type: "core.batch",
      payload: {
        commands: [
          { type: "drawing.create", payload: {} },
          { type: "drawing.save", payload: { id, data } },
          { type: "drawing.attach", payload: { drawing: id, target: { kind: "part", creation: this.target.creation, pid: this.target.pid } } },
        ],
      },
    });
    return r.ok;
  }
}
