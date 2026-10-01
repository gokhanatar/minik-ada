import { SAVE_VERSION, SaveRoot } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { createProfile } from "../state/profile";
import { encodePayload, FloatInPayloadError, utf8 } from "./codec";
import { crc32c, hmacSha256, sha256, toHex } from "./hash";
import { encodeJournalHeader, encodeRecord, readJournal } from "./journal";
import { migrate } from "./migrations";
import { sanitize } from "./sanity";
import { encodeSnapshot, readSnapshot } from "./snapshot";

const PID = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
const DID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const profile = () =>
  createProfile({ playerId: PID, deviceId: DID, createdAt: 1_790_000_000_000, seed: 42, contentVersion: "1.0.0", appBuild: 1, manifestHash: "core" });

const enc = (root: unknown, seq = 0) =>
  encodeSnapshot({ root, saveVersion: SAVE_VERSION, contentVersion: "1.0.0", appBuild: 1, createdAtMs: 1, writtenAtMs: 2, deviceId: DID, playerId: PID, seq });

describe("özet fonksiyonları", () => {
  it("CRC-32C bilinen vektör", () => {
    expect(crc32c(utf8.encode("123456789")).toString(16)).toBe("e3069283");
  });
  it("SHA-256 bilinen vektörler", () => {
    expect(toHex(sha256(new Uint8Array()))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(toHex(sha256(utf8.encode("abc")))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    const long = utf8.encode("a".repeat(1000));
    expect(toHex(sha256(long))).toBe("41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3");
  });
  it("HMAC-SHA256 RFC 4231 vaka 2", () => {
    const mac = hmacSha256(utf8.encode("Jefe"), utf8.encode("what do ya want for nothing?"));
    expect(toHex(mac)).toBe("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
  });
});

describe("yük kodlama", () => {
  it("kayan nokta yazılamaz", () => {
    expect(() => encodePayload({ a: [1, 2.5] })).toThrow(FloatInPayloadError);
    expect(() => encodePayload({ a: Number.NaN })).toThrow(FloatInPayloadError);
  });
});

describe("anlık görüntü kabı", () => {
  it("kodla -> oku -> şema geçer ve bayt-eşit yeniden kodlanır", () => {
    const root = profile();
    const bytes = enc(root);
    const r = readSnapshot(bytes, SAVE_VERSION);
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.tampered).toBe(false);
    const parsed = SaveRoot.parse(r.payload);
    expect(parsed).toEqual(root);
    expect(enc(parsed)).toEqual(bytes);
  });

  it("bozulmaları doğru sınıflandırır, çökmez", () => {
    const bytes = enc(profile());
    const cases: Array<[string, Uint8Array, string]> = [
      ["boş", new Uint8Array(), "corrupt"],
      ["kesik", bytes.slice(0, bytes.length - 10), "corrupt"],
      ["yalnızca başlık", bytes.slice(0, 96), "corrupt"],
    ];
    for (const at of [0, 10, 50, 100, bytes.length - 50, bytes.length - 70]) {
      const b = bytes.slice();
      b[at]! ^= 0x40;
      cases.push([`bit hatası @${at}`, b, "corrupt"]);
    }
    for (const [name, b, expected] of cases) {
      const r = readSnapshot(b, SAVE_VERSION);
      expect(r.kind, name).toBe(expected);
    }
  });

  it("HMAC kuyruğu bozulursa yine yüklenir ama tampered işaretlenir", () => {
    const bytes = enc(profile());
    bytes[bytes.length - 20]! ^= 1; // hmac bölgesi
    const r = readSnapshot(bytes, SAVE_VERSION);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.tampered).toBe(true);
  });

  it("daha yeni saveVersion 'newer' döner", () => {
    const bytes = encodeSnapshot({ root: profile(), saveVersion: SAVE_VERSION + 1, contentVersion: "1.0.0", appBuild: 1, createdAtMs: 1, writtenAtMs: 2, deviceId: DID, playerId: PID, seq: 0 });
    expect(readSnapshot(bytes, SAVE_VERSION).kind).toBe("newer");
  });
});

describe("günlük", () => {
  const rec = (seq: number) => ({ seq, kind: 1 as const, gestureId: seq, gameMs: seq * 10, commands: [{ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: seq, reason: "t" } }], important: false, undo: false, check: [0, seq, 0] as [number, number, number] });

  it("kesik kuyruğu atlar, geçerli öneki kullanır", () => {
    const parts = [encodeJournalHeader({ saveVersion: 1, baseSeq: 0, deviceId: DID }), encodeRecord(rec(1)), encodeRecord(rec(2)), encodeRecord(rec(3))];
    const full = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) {
      full.set(p, o);
      o += p.length;
    }
    expect(readJournal(full).records.map((r) => r.seq)).toEqual([1, 2, 3]);
    for (let cut = full.length - 1; cut > 40; cut -= 7) {
      const r = readJournal(full.slice(0, cut));
      expect(r.records.length).toBeLessThan(3);
      r.records.forEach((x, i) => expect(x.seq).toBe(i + 1));
    }
  });
});

describe("migration ve makullük", () => {
  it("eksik migration adımı hata verir", () => {
    expect(() => migrate({ meta: {} }, 1, {}, 2)).toThrow();
    expect(migrate({ meta: { saveVersion: 1 } }, 1, { 1: (r) => ({ ...r, x: 1 }) }, 2)).toMatchObject({ x: 1, meta: { saveVersion: 2 } });
  });

  it("geçersiz nesne karantinaya, ada yüklenir; tekrar eden uid ayıklanır", () => {
    const root = profile();
    const good = [1, 0, 16, 0, 16, 0, 0, 4, 4, 4, 0, 0, 0, 0];
    const raw = JSON.parse(JSON.stringify(root));
    raw.islands[0].objects = [good, [2, 0, 1.5], good];
    raw.meta.nextUid = 1;
    const res = sanitize(raw, 0);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.root.islands[0]!.objects).toHaveLength(1);
    expect(res.root.quarantine).toHaveLength(2);
    expect(res.root.meta.nextUid).toBe(2);
  });
});
