import { z } from "zod";
import type { CommandHandler } from "../../commands/types";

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

export const photoRecord: CommandHandler<PhotoRecord> = {
  type: "photo.record",
  schema: PhotoRecord as unknown as z.ZodType<PhotoRecord>,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root, p) {
    const subjects = [...new Set(p.subjects)].sort();
    return {
      root,
      events: [{ type: "photo.taken", data: { kind: p.kind, ratio: p.ratio, subjects } }],
      inverse: [],
      derived: [{ type: "collection.count", payload: { key: "photo_take", n: 1 } }],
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
