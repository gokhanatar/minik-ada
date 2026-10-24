/**
 * Karedeki konu etiketleri (docs/31 §3.13; saf, Babylon yok). Çekim anında kadrajda yeterince
 * büyük görünen ada nesnelerinin tanım etiketlerini toplar; sıra belirleyicidir (ekran alanı
 * büyükten küçüğe, eşitlikte uid). Etiketler `photo.record.subjects` olur; core baskın etiketi
 * (en sık, eşitlikte sözlük sırasında ilki) AS 21+ yenilik anahtarı sayar.
 */

export interface ProjectorLike {
  /** Dünya noktası -> ekran pikseli + derinlik; kameranın arkasındaysa null. */
  project(x: number, y: number, z: number): { x: number; y: number; depth: number } | null;
  /** Bu derinlikte 1 m kaç piksel. */
  pxPerM(depth: number): number;
}

export interface SubjectTarget {
  uid: number;
  /** Çevrel küre (m). */
  cx: number;
  cy: number;
  cz: number;
  radius: number;
  tags: readonly string[];
}

export interface FrameBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Nesnenin ekran izdüşümü kadraj alanının en az bu kadarı olmalı (docs/31 §3.13 madde 2). */
export const MIN_FRAME_SHARE = 0.02;
export const MAX_SUBJECTS = 32;

/** Konu sayılmayan etiketler: malzeme, geometri ve varyant ipuçları (konu değil, nitelik). */
export const NON_SUBJECT_TAGS: ReadonlySet<string> = new Set(["variant", "line", "cell", "surface", "edge", "prop", "round", "wood", "stone", "metal", "fabric", "tile", "floor", "wall", "pole"]);

const TAG = /^[a-z][a-z0-9_]{0,31}$/;

/** Bir tanımın konu etiketleri: biçim geçerli, konu olmayanlar çıkarılmış, tekilleştirilmiş, sıralı. */
export function subjectTagsOf(tags: readonly string[] | undefined): string[] {
  return [...new Set((tags ?? []).filter((t) => TAG.test(t) && !NON_SUBJECT_TAGS.has(t)))].sort();
}

/**
 * Kadrajdaki konu etiketleri. Merkezi kadraj içinde ve ekran alanı (çevrel daire) kadraj alanının
 * `minShare`'inden büyük nesneler sayılır; her nesne etiketlerini bir kez ekler (tekrar = baskınlık
 * için sayım). En çok `cap` etiket.
 */
export function subjectsInFrame(targets: readonly SubjectTarget[], proj: ProjectorLike, frame: FrameBox, minShare = MIN_FRAME_SHARE, cap = MAX_SUBJECTS): string[] {
  const need = frame.w * frame.h * minShare;
  const seen: Array<{ uid: number; area: number; tags: string[] }> = [];
  for (const t of targets) {
    const tags = subjectTagsOf(t.tags);
    if (tags.length === 0) continue;
    const p = proj.project(t.cx, t.cy, t.cz);
    if (!p) continue;
    if (p.x < frame.x || p.x > frame.x + frame.w || p.y < frame.y || p.y > frame.y + frame.h) continue;
    const r = t.radius * proj.pxPerM(p.depth);
    const area = Math.PI * r * r;
    if (area < need) continue;
    seen.push({ uid: t.uid, area, tags });
  }
  seen.sort((a, b) => b.area - a.area || a.uid - b.uid);
  const out: string[] = [];
  for (const s of seen) for (const tag of s.tags) if (out.length < cap) out.push(tag);
  return out;
}
