import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MS, RETENTION } from "../config";
import { collectionIdOf, TTL_COLLECTIONS, TTL_EXPLICIT, TTL_RULES, withTtl } from "./retention";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const indexes = JSON.parse(readFileSync(join(root, "firestore.indexes.json"), "utf8")) as { fieldOverrides: Array<{ collectionGroup: string; fieldPath: string; ttl?: boolean; indexes: Array<{ queryScope: string }> }> };
const lifecycle = JSON.parse(readFileSync(join(root, "storage-lifecycle.json"), "utf8")) as { lifecycle: { rule: Array<{ action: { type: string }; condition: { age: number; matchesPrefix?: string[]; matchesPattern?: string } }> } };

describe("saklama: Firestore TTL (U-03)", () => {
  it("koleksiyon kimliği: kök ve alt koleksiyon", () => {
    expect(collectionIdOf("visits/v1")).toBe("visits");
    expect(collectionIdOf("players/p/inbox/r1")).toBe("inbox");
    expect(collectionIdOf("showcaseEntries/e/stickers/p2")).toBe("stickers");
  });

  it("withTtl: taban alandan + süre + pay; taban yoksa yazma anından; açık expireAt'a ve kuralsız koleksiyona dokunmaz; girdiyi değiştirmez", () => {
    const now = 1_000_000_000_000;
    const v = { createdAtMs: now - 5 * MS.day, x: 1 };
    const out = withTtl("visits/v1", v, now);
    expect(out.expireAt).toBe(now - 5 * MS.day + RETENTION.visitsMs + RETENTION.ttlGraceMs);
    expect(v).toEqual({ createdAtMs: now - 5 * MS.day, x: 1 });
    expect(withTtl("reactions/r", {}, now).expireAt).toBe(now + RETENTION.reactionsMs + RETENTION.ttlGraceMs);
    expect(withTtl("players/p/inbox/r", { at: now }, now).expireAt).toBe(now + RETENTION.reactionsMs + RETENTION.ttlGraceMs);
    expect(withTtl("showcaseEntries/e/stickers/p", { at: now }, now).expireAt).toBe(now + RETENTION.showcaseReactionMs + RETENTION.ttlGraceMs);
    expect(withTtl("reports/r", { createdAtMs: now }, now).expireAt).toBe(now + RETENTION.reportsMs + RETENTION.ttlGraceMs);
    const explicit = { expireAt: 5 };
    expect(withTtl("visits/v", explicit, now)).toBe(explicit);
    const plain = { a: 1 };
    expect(withTtl("players/p", plain, now)).toBe(plain);
    expect(withTtl("showcaseEntries/e", plain, now)).toBe(plain);
  });

  it("TTL ilkesi yapılandırma dosyasıyla ESLEŞİR: her koleksiyonda `expireAt` ttl:true ve artan tek alan dizini", () => {
    const ttl = indexes.fieldOverrides.filter((o) => o.ttl === true);
    expect(ttl.every((o) => o.fieldPath === "expireAt")).toBe(true);
    expect(new Set(ttl.map((o) => o.collectionGroup))).toEqual(new Set(TTL_COLLECTIONS));
    expect(ttl.length).toBe(TTL_COLLECTIONS.length);
    for (const o of ttl) expect(o.indexes.length, o.collectionGroup).toBeGreaterThan(0);
    expect(TTL_EXPLICIT.every((c) => TTL_COLLECTIONS.includes(c))).toBe(true);
    expect(new Set(TTL_RULES.map((r) => r.collection)).size).toBe(TTL_RULES.length);
    // Alt koleksiyonlar (`inbox`, `stickers`) koleksiyon-grubu kapsamında.
    for (const c of ["inbox", "stickers"]) expect(ttl.find((o) => o.collectionGroup === c)?.indexes.every((i) => i.queryScope === "COLLECTION_GROUP"), c).toBe(true);
  });
});

describe("saklama: Storage yaşam döngüsü (U-03)", () => {
  const days = (ms: number): number => Math.ceil(ms / MS.day);
  const rule = (needle: string) => lifecycle.lifecycle.rule.find((r) => (r.condition.matchesPrefix ?? []).includes(needle) || r.condition.matchesPattern?.includes(needle));
  it("her kural silmedir ve süresi sunucu sabitinden ≥ 1 gün FAZLA (yedek ağ, birincil temizlikten sonra)", () => {
    const expected: Array<[string, number]> = [
      ["/incoming/", RETENTION.incomingMs],
      ["/conflict/", RETENTION.conflictMs],
      ["plans-incoming/", RETENTION.incomingMs],
      ["showcase-incoming/", RETENTION.incomingMs],
      ["exports/", RETENTION.exportMs],
      ["review/", RETENTION.reviewImagesMs],
      ["analytics/", RETENTION.analyticsMs],
      ["showcase/", RETENTION.showcaseArchiveMs],
    ];
    for (const [needle, ms] of expected) {
      const r = rule(needle);
      expect(r, needle).toBeDefined();
      expect(r!.action.type).toBe("Delete");
      expect(r!.condition.age, needle).toBeGreaterThanOrEqual(days(ms) + 1);
    }
    expect(lifecycle.lifecycle.rule).toHaveLength(expected.length);
  });
  it("kalıcı veriye (güncel kayıt, geçmiş, anlık görüntü, onaylı plan) dokunan kural yok", () => {
    for (const r of lifecycle.lifecycle.rule) {
      const text = JSON.stringify(r.condition);
      expect(text).not.toMatch(/current|history|snapshots\/|"plans\/"/);
    }
  });
});
