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

/** Bu AS'nin ilk boş foto yuvası için CP komutu; kota doluysa ya da kare CP'ye sayılmıyorsa null. */
function photoCp(root: Parameters<CommandHandler<PhotoRecord>["apply"]>[0], kind: PhotoRecord["kind"]): Command | null {
  // Serbest Atölye karesi hiçbir şey üretmez (docs/24 §3.2 kural 7).
  if (kind === "atelier") return null;
  const isl = root.islands[0];
  if (!isl) return null;
  const seen = new Set(isl.uniqueSeen);
  for (let slot = 0; slot < PHOTO_QUOTA; slot++) {
    const key = KEY_PHOTO + isl.level * 4 + slot;
    if (!seen.has(key)) return { type: "progression.markUnique", payload: { defIx: key, cp: PHOTO_CP, island: 0 } };
  }
  return null;
}

export const photoRecord: CommandHandler<PhotoRecord> = {
  type: "photo.record",
  schema: PhotoRecord as unknown as z.ZodType<PhotoRecord>,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root, p) {
    const subjects = [...new Set(p.subjects)].sort();
    const cp = photoCp(root, p.kind);
    return {
      root,
      events: [{ type: "photo.taken", data: { kind: p.kind, ratio: p.ratio, subjects } }],
      inverse: [],
      derived: [{ type: "collection.count", payload: { key: "photo_take", n: 1 } }, ...(cp ? [cp] : [])],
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
