import { z } from "zod";
import type { Command, CommandHandler } from "../../commands/types";

/**
 * Foto modu ve paylaşım kartı kayıtları (docs/31 §3.13, docs/30 §3.3). Görsel dosyanın kendisi
 * kayda girmez (albüm dizini, docs/31 §3.11); bu komutlar yalnızca "bir kare çekildi / kart
 * üretildi" bilgisini olay olarak yayar. Görev ilerlemesi (OBJECTIVE_EVENT_MAP `photo.taken`,
 * `sharecard.created`) ve Ada Defteri sayaçları bu olaylardan beslenir; sayaç başka sistemin dalı
 * olduğundan türetilmiş `collection.count` ile artar.
 *
 * Paylaşım ödüle bağlanmaz (docs/30 §1.6): `sharecard.record` kartın üretildiğini sayar, dışarı
 * gönderilip gönderilmediğini değil. Foto modu oyun kuralı değiştirmez (docs/31 §1.4): sayaç dışında
 * dal yazılmaz. Geri alınmaz (çekilen kare albümdedir; geri al onu silmez).
 */

export const PHOTO_RATIOS = ["9:16", "1:1", "4:5", "16:9"] as const;
export type PhotoRatioKey = (typeof PHOTO_RATIOS)[number];
export const PHOTO_SOURCES = ["island", "visit", "atelier"] as const;

/** Karede sayılan konu etiketleri (ör. "bench", "character"); doğrulayıcı biçimi sınırlar. */
const Tag = z.string().regex(/^[a-z][a-z0-9_]{0,31}$/);

const PhotoRecord = z.object({
  kind: z.enum(PHOTO_SOURCES),
  ratio: z.enum(PHOTO_RATIOS),
  subjects: z.array(Tag).max(32).default([]),
  /** Haftalık tema / görev kimliğinin içerik indeksi (docs/24 §3.2 kural 8); yoksa baskın konu etiketi anahtar olur. */
  taskKey: z.number().int().min(0).optional(),
});
type PhotoRecord = z.infer<typeof PhotoRecord>;

const CardRecord = z.object({
  template: z.string().regex(/^share\.card\.[a-z][a-z0-9_]*_\d{2}$/),
  ratio: z.enum(PHOTO_RATIOS),
});
type CardRecord = z.infer<typeof CardRecord>;

/** `cp.photo` (docs/24 §3.1, §3.2 kural 5): her AS'de kaydedilen ilk 3 kare 30 CP verir. */
export const PHOTO_CP = 30;
export const PHOTO_QUOTA = 3;
/** AS başına kota yuvası anahtarı (`uniqueSeen`, progression.markUnique): AS değişince yeni anahtarlar, sayaç sıfırlanmış olur. */
const KEY_PHOTO = 3_000_000;

/** Yenilik çarpanı (docs/24 §3.2 kural 8): AS 21 ve sonrası; daha önce CP almış anahtar taban CP'nin %15'ini verir. */
export const PHOTO_NOVELTY_FROM_AS = 21;
const NOVELTY_REPEAT_PCT = 15;
/** Yenilik anahtarı aralığı: [2^28, 2^28 + 2^21); diğer `uniqueSeen` aralıklarıyla (1e6..3e6, 2^29, 2^30) çakışmaz. */
const KEY_NOVELTY = 2 ** 28;

function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Baskın konu etiketi: en sık geçen; eşitlikte sözlük sırasında ilki (belirleyici). Konu yoksa null. */
export function dominantSubject(subjects: readonly string[]): string | null {
  const n = new Map<string, number>();
  for (const s of subjects) n.set(s, (n.get(s) ?? 0) + 1);
  let best: string | null = null;
  let bc = 0;
  for (const [s, k] of [...n.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    if (k > bc) {
      best = s;
      bc = k;
    }
  }
  return best;
}

/** Yenilik anahtarı: `taskKey` varsa o, yoksa baskın konu; ikisi de yoksa null (her kare yeni sayılır). */
export function photoNoveltyKey(p: Pick<PhotoRecord, "subjects" | "taskKey">): number | null {
  if (p.taskKey !== undefined) return KEY_NOVELTY + (p.taskKey % 0x100000) * 2;
  const d = dominantSubject(p.subjects);
  return d === null ? null : KEY_NOVELTY + (fnv(d) & 0xfffff) * 2 + 1;
}

/** Bu AS'nin ilk boş foto yuvası için CP komutları; kota doluysa ya da kare CP'ye sayılmıyorsa boş. */
function photoCp(root: Parameters<CommandHandler<PhotoRecord>["apply"]>[0], p: PhotoRecord): Command[] {
  // Serbest Atölye karesi hiçbir şey üretmez (docs/24 §3.2 kural 7).
  if (p.kind === "atelier") return [];
  const isl = root.islands[0];
  if (!isl) return [];
  const seen = new Set(isl.uniqueSeen);
  for (let slot = 0; slot < PHOTO_QUOTA; slot++) {
    const key = KEY_PHOTO + isl.level * 4 + slot;
    if (seen.has(key)) continue;
    const nk = isl.level >= PHOTO_NOVELTY_FROM_AS ? photoNoveltyKey(p) : null;
    const repeat = nk !== null && seen.has(nk);
    const cp = repeat ? Math.max(1, Math.floor((PHOTO_CP * NOVELTY_REPEAT_PCT) / 100)) : PHOTO_CP;
    const out: Command[] = [{ type: "progression.markUnique", payload: { defIx: key, cp, island: 0 } }];
    // Anahtar CP alınca "görüldü" olur (kota doluyken CP verilmeyen kare anahtarı yakmaz).
    if (nk !== null && !repeat) out.push({ type: "progression.markUnique", payload: { defIx: nk, cp: 0, island: 0 } });
    return out;
  }
  return [];
}

export const photoRecord: CommandHandler<PhotoRecord> = {
  type: "photo.record",
  schema: PhotoRecord as unknown as z.ZodType<PhotoRecord>,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root, p) {
    const subjects = [...new Set(p.subjects)].sort();
    const cp = photoCp(root, p);
    return {
      root,
      events: [{ type: "photo.taken", data: { kind: p.kind, ratio: p.ratio, subjects } }],
      inverse: [],
      derived: [{ type: "collection.count", payload: { key: "photo_take", n: 1 } }, ...cp],
    };
  },
};

export const sharecardRecord: CommandHandler<CardRecord> = {
  type: "sharecard.record",
  schema: CardRecord,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root, p) {
    return {
      root,
      events: [{ type: "sharecard.created", data: { template: p.template, ratio: p.ratio } }],
      inverse: [],
      derived: [{ type: "collection.count", payload: { key: "share_card", n: 1 } }],
    };
  },
};

export const photoHandlers = [photoRecord, sharecardRecord];
