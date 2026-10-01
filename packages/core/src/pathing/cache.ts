import { findPath, type Path } from "./astar";
import { cellIx, parcelSlot, type Cell, type NavGrid } from "./grid";

/**
 * Yol önbelleği (docs/20 §3.4): anahtar = (başlangıç, hedef) hücresi; değer = yol + geçtiği
 * parsellerin `navVersion` değerleri. Geçtiği parsellerden biri değiştiyse kayıt geçersizdir.
 * Ulaşılamaz sonuç ızgaranın genel sürümüne bağlanır: başka yerde açılan bir hücre onu
 * ulaşılabilir yapabilir. LRU, varsayılan 64 yol.
 */

export const PATH_CACHE_SIZE = 64;

interface Entry {
  path: Path | null;
  slots: number[];
  vers: number[];
  gver: number;
}

export class PathCache {
  private readonly map = new Map<number, Entry>();
  hits = 0;
  misses = 0;

  constructor(
    private readonly grid: NavGrid,
    readonly capacity = PATH_CACHE_SIZE,
  ) {}

  get size(): number {
    return this.map.size;
  }

  find(from: Cell, to: Cell): Path | null {
    const a = cellIx(this.grid, from[0], from[1]);
    const b = cellIx(this.grid, to[0], to[1]);
    if (a < 0 || b < 0) return null;
    const key = a * this.grid.w * this.grid.h + b;
    const e = this.map.get(key);
    if (e && this.valid(e)) {
      this.hits++;
      this.map.delete(key);
      this.map.set(key, e);
      return e.path;
    }
    this.misses++;
    const path = findPath(this.grid, from, to);
    const slots = path ? [...new Set(path.ix.map((i) => parcelSlot(this.grid, i)))] : [];
    const entry: Entry = { path, slots, vers: slots.map((s) => this.grid.parcelVer[s]!), gver: this.grid.version };
    this.map.delete(key);
    this.map.set(key, entry);
    if (this.map.size > this.capacity) this.map.delete(this.map.keys().next().value!);
    return path;
  }

  private valid(e: Entry): boolean {
    if (!e.path) return e.gver === this.grid.version;
    for (let i = 0; i < e.slots.length; i++) if (this.grid.parcelVer[e.slots[i]!] !== e.vers[i]) return false;
    return true;
  }

  clear(): void {
    this.map.clear();
  }
}
