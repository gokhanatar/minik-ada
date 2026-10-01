import { PARCEL_CELLS, type Island } from "@minik/schema";
import {
  chunkKey,
  decodeChunk,
  emptyCells,
  encodeChunk,
  isDefaultCells,
  localOf,
  parcelOf,
  terrainOf,
  type TerrainChunk,
  type TerrainRead,
} from "../../shared/terrain";

/**
 * Arazi kodlama/çözme (docs/47 §4.2.6). Biçimin kendisi `shared/terrain.ts` içindedir
 * (yerleştirme doğrulayıcı da okur); burada komutların kullandığı yazma kopyası durur.
 *
 * Gidiş-dönüş bayt-eşittir: dokunulmayan chunk nesnesi aynen kalır, dokunulan chunk
 * belirleyici olarak yeniden kodlanır, varsayılana dönen chunk kayıttan düşer.
 */

export {
  decodeChunk,
  decodeHeights,
  decodePaint,
  decodeRamps,
  encodeChunk,
  encodeHeights,
  encodePaint,
  encodeRamps,
  fromBase64,
  isDefaultCells,
  toBase64,
  type ChunkCells,
} from "../../shared/terrain";

interface Work {
  h: Int8Array;
  paint: Uint8Array;
  ramp: Uint8Array;
}

/** Önceki chunk değeri (null = chunk yoktu); ters komut bunu aynen geri yazar. */
export interface ChunkBefore {
  px: number;
  pz: number;
  chunk: TerrainChunk | null;
}

/** Yazma sırasında kopyalanan (copy-on-write) arazi görünümü. */
export class TerrainEdit implements TerrainRead {
  private readonly base: TerrainRead;
  private readonly existing = new Map<string, TerrainChunk>();
  private readonly work = new Map<string, Work>();

  constructor(private readonly island: Island) {
    this.base = terrainOf(island);
    for (const c of island.terrain) {
      const k = chunkKey(c.px, c.pz);
      if (!this.existing.has(k)) this.existing.set(k, c);
    }
  }

  private idx(cx: number, cz: number): { k: string; i: number } {
    return { k: chunkKey(parcelOf(cx), parcelOf(cz)), i: localOf(cz) * PARCEL_CELLS + localOf(cx) };
  }

  private writable(cx: number, cz: number): { w: Work; i: number } {
    const { k, i } = this.idx(cx, cz);
    let w = this.work.get(k);
    if (!w) {
      const c = this.existing.get(k);
      if (c) {
        const d = decodeChunk(c);
        w = { h: Int8Array.from(d.h), paint: Uint8Array.from(d.paint), ramp: Uint8Array.from(d.ramp) };
      } else {
        w = emptyCells();
      }
      this.work.set(k, w);
    }
    return { w, i };
  }

  open(cx: number, cz: number): boolean {
    return this.base.open(cx, cz);
  }
  level(cx: number, cz: number): number {
    const { k, i } = this.idx(cx, cz);
    const w = this.work.get(k);
    return w && this.base.open(cx, cz) ? w.h[i]! : this.base.level(cx, cz);
  }
  ramp(cx: number, cz: number): number {
    const { k, i } = this.idx(cx, cz);
    const w = this.work.get(k);
    return w && this.base.open(cx, cz) ? w.ramp[i]! : this.base.ramp(cx, cz);
  }
  paint(cx: number, cz: number): number {
    const { k, i } = this.idx(cx, cz);
    const w = this.work.get(k);
    return w && this.base.open(cx, cz) ? w.paint[i]! : this.base.paint(cx, cz);
  }

  setLevel(cx: number, cz: number, h: number): void {
    const { w, i } = this.writable(cx, cz);
    w.h[i] = h;
  }
  setPaint(cx: number, cz: number, p: number): void {
    const { w, i } = this.writable(cx, cz);
    w.paint[i] = p;
  }
  setRamp(cx: number, cz: number, r: number): void {
    const { w, i } = this.writable(cx, cz);
    w.ramp[i] = r;
  }

  /** Yeni `terrain` dizisi + değişen chunk'ların önceki değerleri. */
  commit(): { terrain: TerrainChunk[]; before: ChunkBefore[] } {
    const writes: Array<{ px: number; pz: number; chunk: TerrainChunk | null }> = [];
    const before: ChunkBefore[] = [];
    for (const [k, w] of [...this.work.entries()].sort(([a], [b]) => cmpKey(a, b))) {
      const [px, pz] = k.split(",").map(Number) as [number, number];
      const prev = this.existing.get(k) ?? null;
      const next = isDefaultCells(w) ? null : encodeChunk(px, pz, w);
      if (sameChunk(prev, next)) continue;
      before.push({ px, pz, chunk: prev });
      writes.push({ px, pz, chunk: next });
    }
    return { terrain: writeChunks(this.island.terrain, writes), before };
  }
}

function sameChunk(a: TerrainChunk | null, b: TerrainChunk | null): boolean {
  if (!a || !b) return a === b;
  const ra = a.ramps ?? [];
  const rb = b.ramps ?? [];
  return a.height === b.height && a.paint === b.paint && ra.length === rb.length && ra.every((v, i) => v === rb[i]);
}

function cmpKey(a: string, b: string): number {
  const [ax, az] = a.split(",").map(Number) as [number, number];
  const [bx, bz] = b.split(",").map(Number) as [number, number];
  return ax - bx || az - bz;
}

/**
 * Chunk'ları yerinde değiştirir/çıkarır; yeni chunk (px, pz) sırasındaki yerine girer.
 * Ters komut aynı fonksiyonla önceki değerleri geri yazar.
 */
export function writeChunks(terrain: readonly TerrainChunk[], writes: readonly { px: number; pz: number; chunk: TerrainChunk | null }[]): TerrainChunk[] {
  let out = [...terrain];
  for (const wr of writes) {
    const at = out.findIndex((c) => c.px === wr.px && c.pz === wr.pz);
    if (at >= 0) {
      if (wr.chunk) out[at] = wr.chunk;
      else out = out.filter((_, i) => i !== at);
      continue;
    }
    if (!wr.chunk) continue;
    let i = 0;
    while (i < out.length && (out[i]!.px < wr.px || (out[i]!.px === wr.px && out[i]!.pz < wr.pz))) i++;
    out.splice(i, 0, wr.chunk);
  }
  return out;
}
