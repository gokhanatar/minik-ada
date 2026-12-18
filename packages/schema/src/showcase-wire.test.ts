import { describe, expect, it } from "vitest";
import { PLAN_CATEGORIES, PlanItemWire } from "./plan-wire";
import {
  DiscoverListRequest,
  DiscoverListResponse,
  FORBIDDEN_RANK_KEYS,
  inspectShowcasePhoto,
  ModerationCurateRequest,
  SHOWCASE_PHOTO_MAX_BYTES,
  ShowcaseItemWire,
  ShowcaseListRequest,
  ShowcaseListResponse,
  ShowcaseReactRequest,
  ShowcaseRemoveRequest,
  ShowcaseSubmitRequest,
  showcaseIncomingPath,
  showcasePhotoPath,
  themeSlotOfWeek,
  weekEndMs,
  weekOfMs,
} from "./showcase-wire";

/** Smallest valid JPEG skeleton: SOI, APP0 (JFIF), SOF0 (w x h), SOS, data, EOI. */
function jpeg(w: number, h: number, extra: number[][] = []): Uint8Array {
  const sof = [0xff, 0xc0, 0x00, 0x0b, 0x08, h >> 8, h & 255, w >> 8, w & 255, 0x01, 0x01, 0x11, 0x00];
  const app0 = [0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00];
  const sos = [0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00];
  return Uint8Array.from([0xff, 0xd8, ...app0, ...extra.flat(), ...sof, ...sos, 0x12, 0x34, 0xff, 0xd9]);
}

describe("haftalık vitrin tel sözleşmesi (B5)", () => {
  it("hafta ve tema: pazartesi epokludur (core ile aynı), 52 tema döner, hafta sonu bir sonraki pazartesidir", () => {
    const monday = Date.UTC(1970, 0, 5);
    expect(weekOfMs(monday)).toBe(0);
    expect(weekOfMs(monday - 1)).toBe(-1);
    expect(weekOfMs(monday + 7 * 86_400_000 - 1)).toBe(0);
    expect(weekOfMs(monday + 7 * 86_400_000)).toBe(1);
    expect(weekEndMs(0)).toBe(monday + 7 * 86_400_000);
    expect(themeSlotOfWeek(0)).toBe(0);
    expect(themeSlotOfWeek(52)).toBe(0);
    expect(themeSlotOfWeek(53)).toBe(1);
    expect(themeSlotOfWeek(-1)).toBe(51);
    // 2026-10-26 pazartesi.
    expect(new Date(weekEndMs(weekOfMs(Date.UTC(2026, 9, 25)))).getUTCDay()).toBe(1);
  });

  it("yollar: yükleme sahibi yola gömülür, yayın dosyası öğe kimliğiyle", () => {
    expect(showcaseIncomingPath("pid", "entryAAAA1")).toBe("showcase-incoming/pid/entryAAAA1.jpg");
    expect(showcasePhotoPath("entryAAAA1")).toBe("showcase/entryAAAA1/photo.jpg");
  });

  it("istekler katı: bilinmeyen alan, kapsam ve çıkartma aralığı reddedilir", () => {
    const rid = "req-0123456789";
    expect(ShowcaseSubmitRequest.safeParse({ requestId: rid, planId: "planAAAA1" }).success).toBe(true);
    expect(ShowcaseSubmitRequest.safeParse({ requestId: rid, planId: "planAAAA1", audience: "public" }).success).toBe(true);
    expect(ShowcaseSubmitRequest.safeParse({ requestId: rid, planId: "planAAAA1", score: 5 }).success).toBe(false);
    expect(ShowcaseSubmitRequest.safeParse({ planId: "planAAAA1" }).success).toBe(false);
    expect(ShowcaseListRequest.safeParse({ scope: "week" }).success).toBe(true);
    expect(ShowcaseListRequest.safeParse({ scope: "top" }).success).toBe(false);
    expect(ShowcaseReactRequest.safeParse({ requestId: rid, entryId: "e1", sticker: 7 }).success).toBe(true);
    expect(ShowcaseReactRequest.safeParse({ requestId: rid, entryId: "e1", sticker: 8 }).success).toBe(false);
    expect(ShowcaseReactRequest.safeParse({ requestId: rid, entryId: "e1", sticker: 1, count: 2 }).success).toBe(false);
    expect(ShowcaseRemoveRequest.safeParse({ entryId: "e1" }).success).toBe(true);
  });

  it("Keşfet isteği: yalnız kapalı kategori; arama/serbest metin alanı yok", () => {
    expect(DiscoverListRequest.safeParse({}).success).toBe(true);
    for (const c of PLAN_CATEGORIES) expect(DiscoverListRequest.safeParse({ category: c }).success, c).toBe(true);
    expect(DiscoverListRequest.safeParse({ category: "Mavi Kule" }).success).toBe(false);
    expect(DiscoverListRequest.safeParse({ query: "kule" }).success).toBe(false);
    expect(DiscoverListRequest.safeParse({ search: "kule" }).success).toBe(false);
    expect(DiscoverListResponse.safeParse({ items: [] }).success).toBe(true);
  });

  it("SIRALAMA/PUAN/OY ALANI YOK: hiçbir yanıt şeması yasak anahtar taşımaz; öğeye eklenen yasak alan reddedilir", () => {
    const item = { entryId: "e1", ownerId: "p1", week: 10, kind: "plan", planId: "planAAAA1", status: "approved", audience: "friends", parts: 3, publishedAt: 1 };
    expect(ShowcaseItemWire.safeParse(item).success).toBe(true);
    const planItem = { planId: "planAAAA1", ownerId: "p1", status: "approved", audience: "friends", parts: 3, publishedAt: 1 };
    for (const k of FORBIDDEN_RANK_KEYS) {
      expect(ShowcaseItemWire.safeParse({ ...item, [k]: 1 }).success, `vitrin ${k}`).toBe(false);
      expect(PlanItemWire.safeParse({ ...planItem, [k]: 1 }).success, `plan ${k}`).toBe(false);
    }
    for (const shape of [ShowcaseItemWire.shape, PlanItemWire.shape]) for (const k of Object.keys(shape)) expect(FORBIDDEN_RANK_KEYS as readonly string[], k).not.toContain(k);
    expect(ShowcaseListResponse.safeParse({ week: 3, items: [item] }).success).toBe(true);
    // The received reactions are only a TYPE list (no counts): no duplicate/out-of-range values, no count field.
    expect(ShowcaseItemWire.safeParse({ ...item, mine: true, received: [0, 3] }).success).toBe(true);
    expect(ShowcaseItemWire.safeParse({ ...item, mine: true, received: [9] }).success).toBe(false);
    expect(ShowcaseItemWire.safeParse({ ...item, receivedCount: 4 }).success).toBe(false);
  });

  it("kürasyon isteği: yalnız plan/vitrin hedefi, kapalı kategori", () => {
    expect(ModerationCurateRequest.safeParse({ targetType: "plan", targetId: "planAAAA1", curated: true, kidSafe: true, category: "home" }).success).toBe(true);
    expect(ModerationCurateRequest.safeParse({ targetType: "island", targetId: "x", curated: true }).success).toBe(false);
    expect(ModerationCurateRequest.safeParse({ targetType: "plan", targetId: "x", curated: true, category: "serbest" }).success).toBe(false);
  });

  it("fotoğraf denetimi: geçerli JPEG kabul; boyut, bozuk, EXIF/IPTC/yorum ve kenar sınırı reddedilir", () => {
    expect(inspectShowcasePhoto(jpeg(640, 480))).toEqual({ ok: true, width: 640, height: 480 });
    expect(inspectShowcasePhoto(jpeg(10, 480))).toEqual({ ok: false, code: "photo_dimensions" });
    expect(inspectShowcasePhoto(jpeg(640, 2000))).toEqual({ ok: false, code: "photo_dimensions" });
    expect(inspectShowcasePhoto(jpeg(640, 480, [[0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00]]))).toEqual({ ok: false, code: "photo_metadata" });
    expect(inspectShowcasePhoto(jpeg(640, 480, [[0xff, 0xed, 0x00, 0x04, 0x00, 0x00]]))).toEqual({ ok: false, code: "photo_metadata" });
    expect(inspectShowcasePhoto(jpeg(640, 480, [[0xff, 0xfe, 0x00, 0x04, 0x68, 0x69]]))).toEqual({ ok: false, code: "photo_metadata" });
    expect(inspectShowcasePhoto(Uint8Array.from(Array.from("GIF89a-bu-bir-jpeg-degil-0000", (c) => c.charCodeAt(0))))).toEqual({ ok: false, code: "not_a_photo" });
    const cut = jpeg(640, 480).slice(0, -2);
    expect(inspectShowcasePhoto(cut)).toEqual({ ok: false, code: "not_a_photo" });
    expect(inspectShowcasePhoto(new Uint8Array(SHOWCASE_PHOTO_MAX_BYTES + 1))).toEqual({ ok: false, code: "too_large" });
  });
});
