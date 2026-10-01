import type { IslandObjectTuple } from "@minik/schema";
import { chunkOfU } from "./coords";

/**
 * Görünümün bildiği nesne tablosu ve chunk üyelikleri (docs/37 §3.3). Saf: durumdan gelen
 * nesne dizisiyle karşılaştırıp yalnızca etkilenen chunk'ları "kirli" olarak döndürür.
 */

export interface ObjRec {
  chunk: number;
  tuple: IslandObjectTuple;
}

/** Görsel imza: ref, konum, yaw, tilt, ölçek, renkler (alan 1..12); bayraklar görüntüyü değiştirmez. */
export function sameVisual(a: readonly number[], b: readonly number[]): boolean {
  if (a === b) return true;
  for (let i = 1; i <= 12; i++) if (a[i] !== b[i]) return false;
  return true;
}

type Lookup = (uid: number) => IslandObjectTuple | undefined;
const lookups = new WeakMap<readonly IslandObjectTuple[], Lookup>();

/**
 * uid -> kayıt. Core diziyi uid sırasında tutar (`insertSorted`); sıralıysa ikili arama,
 * değilse (bozuk/içe aktarılmış kayıt) bir kerelik harita. Dizi kimliğiyle önbellekli.
 */
export function uidLookup(objects: readonly IslandObjectTuple[]): Lookup {
  const hit = lookups.get(objects);
  if (hit) return hit;
  let sorted = true;
  for (let i = 1; i < objects.length; i++) {
    if (objects[i - 1]![0] >= objects[i]![0]) {
      sorted = false;
      break;
    }
  }
  let fn: Lookup;
  if (sorted) {
    fn = (uid) => {
      let lo = 0;
      let hi = objects.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const u = objects[mid]![0];
        if (u === uid) return objects[mid];
        if (u < uid) lo = mid + 1;
        else hi = mid - 1;
      }
      return undefined;
    };
  } else {
    const map = new Map(objects.map((o) => [o[0], o]));
    fn = (uid) => map.get(uid);
  }
  lookups.set(objects, fn);
  return fn;
}

export class ChunkIndex {
  readonly recs = new Map<number, ObjRec>();
  readonly members = new Map<number, Set<number>>();

  private put(tuple: IslandObjectTuple, dirty: Set<number>): void {
    const uid = tuple[0];
    const chunk = chunkOfU(tuple[2], tuple[4]);
    const old = this.recs.get(uid);
    if (old) {
      if (sameVisual(old.tuple, tuple)) {
        old.tuple = tuple;
        return;
      }
      dirty.add(old.chunk);
      if (old.chunk !== chunk) {
        const prev = this.members.get(old.chunk);
        prev?.delete(uid);
        if (prev && prev.size === 0) this.members.delete(old.chunk);
      }
    }
    this.recs.set(uid, { chunk, tuple });
    let set = this.members.get(chunk);
    if (!set) this.members.set(chunk, (set = new Set()));
    set.add(uid);
    dirty.add(chunk);
  }

  private drop(uid: number, dirty: Set<number>): void {
    const old = this.recs.get(uid);
    if (!old) return;
    this.recs.delete(uid);
    const set = this.members.get(old.chunk);
    set?.delete(uid);
    if (set && set.size === 0) this.members.delete(old.chunk);
    dirty.add(old.chunk);
  }

  /** Olay yolu: yalnızca verilen uid'ler (yerleştirildi / kaldırıldı / taşındı) karşılaştırılır. */
  syncUids(objects: readonly IslandObjectTuple[], uids: readonly number[]): Set<number> {
    const dirty = new Set<number>();
    const find = uidLookup(objects);
    for (const uid of uids) {
      const t = find(uid);
      if (t) this.put(t, dirty);
      else this.drop(uid, dirty);
    }
    return dirty;
  }

  /** Tam karşılaştırma (yükleme, sıfırlama, olaysız değişim): O(n), yine yalnızca farkı kirletir. */
  diffAll(objects: readonly IslandObjectTuple[]): Set<number> {
    const dirty = new Set<number>();
    const seen = new Set<number>();
    for (const t of objects) {
      seen.add(t[0]);
      this.put(t, dirty);
    }
    for (const uid of [...this.recs.keys()]) if (!seen.has(uid)) this.drop(uid, dirty);
    return dirty;
  }

  clear(): Set<number> {
    const dirty = new Set(this.members.keys());
    this.recs.clear();
    this.members.clear();
    return dirty;
  }
}
