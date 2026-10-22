import { drawing, type Store } from "@minik/core";
import type * as T from "@minik/ui/editor-tools";

/**
 * Resim Tahtası mantığı (docs/14 §3.8): 64x64 palet indeksli tuval, tahta içi geri al (30 vuruş),
 * simetri, damga. Tahta açıkken kayda hiçbir şey yazılmaz; Tamam'da tek komut grubu
 * (`drawing.create` + `drawing.save` + `drawing.attach`, bir geri al adımı) gider, Vazgeç'te hiçbiri.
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
    /** Parçada önceden baskı varsa üzerinde düzenlenir. */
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

  /** 16. renk reddedilir: en çok 15 renk (docs/14 §3.8); tuval o vuruşta değişmez. */
  private tooMany(px: Int16Array): boolean {
    return drawing.colorsOf(px).length > drawing.MAX_COLORS;
  }

  stroke(points: ReadonlyArray<readonly [number, number]>, end: boolean): void {
    const clamp = (n: number) => Math.max(0, Math.min(drawing.DRAWING_SIZE - 1, Math.round(n)));
    // Sayısal olmayan nokta (yerleşimsiz tuval) vuruşa girmez: Bresenham sonsuza dek döner.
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
      // Damga: vuruş başına tek basış (ilk nokta); fırça/silgi: tüm noktalar.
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

  /** Tamam: boş tuval hiçbir şey yazmaz. Çizim yaratılır, kaydedilir, parçaya basılır (tek geri al). */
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
