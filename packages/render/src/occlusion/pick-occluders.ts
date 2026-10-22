/**
 * Engel seçimi (docs/18 §3.9), saf matematik: kamera ile öznenin örnek noktaları arasındaki
 * doğru parçasını kesen kutular engeldir. Özne kutunun içindeyse (destek, zemin kaplaması) atlanır;
 * en az 2 örneği kesen adaylar sayılır; kameraya en yakın `max` tanesi döner.
 */

export type V3 = readonly [number, number, number];

export interface Box {
  min: V3;
  max: V3;
}

export interface Candidate {
  uid: number;
  box: Box;
}

/** Doğru parçası (a -> b) kutuyu kesiyor mu (slab testi). */
export function segmentHitsBox(a: V3, b: V3, box: Box): boolean {
  let t0 = 0;
  let t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i]! - a[i]!;
    const lo = box.min[i]!;
    const hi = box.max[i]!;
    if (Math.abs(d) < 1e-9) {
      if (a[i]! < lo || a[i]! > hi) return false;
      continue;
    }
    let ta = (lo - a[i]!) / d;
    let tb = (hi - a[i]!) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

const inside = (p: V3, box: Box) => p[0] >= box.min[0] && p[0] <= box.max[0] && p[1] >= box.min[1] && p[1] <= box.max[1] && p[2] >= box.min[2] && p[2] <= box.max[2];

export function pickOccluders(cam: V3, samples: readonly V3[], cands: Iterable<Candidate>, opts: { max?: number; minHits?: number } = {}): number[] {
  const max = opts.max ?? 6;
  const minHits = Math.min(opts.minHits ?? 2, samples.length);
  const center = samples[0];
  if (!center) return [];
  const found: Array<{ uid: number; d: number }> = [];
  for (const c of cands) {
    if (inside(center, c.box)) continue;
    let hits = 0;
    for (const s of samples) if (segmentHitsBox(cam, s, c.box)) hits++;
    if (hits < minHits) continue;
    const cx = (c.box.min[0] + c.box.max[0]) / 2 - cam[0];
    const cy = (c.box.min[1] + c.box.max[1]) / 2 - cam[1];
    const cz = (c.box.min[2] + c.box.max[2]) / 2 - cam[2];
    found.push({ uid: c.uid, d: cx * cx + cy * cy + cz * cz });
  }
  found.sort((p, q) => p.d - q.d);
  return found.slice(0, max).map((f) => f.uid);
}
