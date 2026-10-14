import { pathing, type ContentLookup } from "@minik/core";
import type { SaveRoot } from "@minik/schema";

/**
 * Karakterin yol bulma görünümü (docs/12 §3.4, docs/20 §3.4): core ızgarası (açılmamış parsel,
 * su, katı ayak izi yürünemez) + yol önbelleği. Dünya metre <-> hücre (1 hücre = 1 m, köşe
 * tamsayıda). Saf; durum değişince `refresh` artımlı yeniler.
 */

export type Pt = { x: number; z: number };
type Cell = readonly [number, number];

export const cellOfM = (x: number, z: number): [number, number] => [Math.floor(x), Math.floor(z)];
export const centerOf = (c: Cell): Pt => ({ x: c[0] + 0.5, z: c[1] + 0.5 });

export interface Route {
  /** Başlangıç hariç, hedef dahil ara noktalar (m). */
  points: Pt[];
  /** Hedef ulaşılamaz olduğu için en yakın erişilebilir hücreye gidiliyor. */
  partial: boolean;
  /** Toplam uzunluk (m). */
  length: number;
}

export class AvatarNav {
  readonly nav: pathing.IslandNav;
  private readonly cache: pathing.PathCache;

  constructor(root: SaveRoot, private readonly content: ContentLookup) {
    this.nav = pathing.buildIslandNav(root, content);
    this.cache = new pathing.PathCache(this.nav.grid);
  }

  /** Değişen hücre sayısı. */
  refresh(root: SaveRoot): number {
    return pathing.refreshIslandNav(this.nav, root, this.content).length;
  }

  walkable(c: Cell): boolean {
    const g = this.nav.grid;
    const i = pathing.cellIx(g, c[0], c[1]);
    return i >= 0 && g.cost[i]! > 0;
  }

  private comp(c: Cell): number {
    return pathing.componentOf(this.nav.grid, c);
  }

  /** En yakın yürünebilir hücre; yoksa null. */
  nearest(c: Cell, maxR = 8): [number, number] | null {
    const i = pathing.nearestWalkable(this.nav.grid, c, maxR);
    return i < 0 ? null : pathing.cellXZ(this.nav.grid, i);
  }

  /**
   * `from` bileşeninde `to`ya en yakın hücre (halka araması, en çok `maxR`). Hedef ulaşılamazsa
   * karakter buraya yürür (docs/12 §3.4 kural 7).
   */
  nearestReachable(from: Cell, to: Cell, maxR = 12): [number, number] | null {
    const k = this.comp(from);
    if (k < 0) return null;
    if (this.comp(to) === k) return [to[0], to[1]];
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (let r = 1; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const c: Cell = [to[0] + dx, to[1] + dz];
          if (this.comp(c) !== k) continue;
          const d = dx * dx + dz * dz;
          if (d < bestD) {
            bestD = d;
            best = [c[0], c[1]];
          }
        }
      }
      if (best) return best;
    }
    if (maxR === 0) return null;
    // Uzak deniz dokunuşu: bileşenin bütün hücreleri arasında en yakın (48 x 48 ızgara, ucuz).
    const g = this.nav.grid;
    const label = pathing.components(g);
    for (let i = 0; i < label.length; i++) {
      if (label[i] !== k) continue;
      const [cx, cz] = pathing.cellXZ(g, i);
      const d = (cx - to[0]) ** 2 + (cz - to[1]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = [cx, cz];
      }
    }
    return best;
  }

  /**
   * `from` noktasından `to` noktasına rota. Hedef hücre yürünebilir ve erişilebilirse tam
   * dokunulan noktada biter; değilse en yakın erişilebilir hücrenin merkezinde (`partial`).
   */
  route(from: Pt, to: Pt): Route | null {
    const fc = cellOfM(from.x, from.z);
    const tc = cellOfM(to.x, to.z);
    const goal = this.nearestReachable(fc, tc);
    if (!goal) return null;
    const exact = goal[0] === tc[0] && goal[1] === tc[1];
    const p = this.cache.find(fc, goal);
    if (!p) return null;
    const points: Pt[] = p.waypoints.slice(1).map(centerOf);
    const end = exact ? { x: to.x, z: to.z } : centerOf(goal);
    if (points.length) points[points.length - 1] = end;
    else points.push(end);
    let length = 0;
    let prev = from;
    for (const q of points) {
      length += Math.hypot(q.x - prev.x, q.z - prev.z);
      prev = q;
    }
    return { points, partial: !exact, length };
  }

  /** Nesnenin ayak izini çevreleyen, `from`dan erişilebilir hücreler (yakından uzağa). */
  approachCells(from: Pt, cells: readonly Cell[]): Array<[number, number]> {
    const fc = cellOfM(from.x, from.z);
    const k = this.comp(fc);
    const own = new Set(cells.map((c) => `${c[0]},${c[1]}`));
    const seen = new Set<string>();
    const out: Array<[number, number]> = [];
    for (const c of cells) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const n: [number, number] = [c[0] + dx, c[1] + dz];
          const key = `${n[0]},${n[1]}`;
          if (own.has(key) || seen.has(key)) continue;
          seen.add(key);
          if (k >= 0 && this.comp(n) === k) out.push(n);
        }
      }
    }
    const d = (c: Cell) => (c[0] + 0.5 - from.x) ** 2 + (c[1] + 0.5 - from.z) ** 2;
    // Dik komşu çapraza hafifçe yeğlenir (nesneye yüzünü dönmek daha doğal).
    const diag = (c: Cell) => (cells.some((o) => Math.abs(o[0] - c[0]) + Math.abs(o[1] - c[1]) === 1) ? 0 : 1);
    return out.sort((a, b) => d(a) + diag(a) * 0.6 - d(b) - diag(b) * 0.6);
  }
}
