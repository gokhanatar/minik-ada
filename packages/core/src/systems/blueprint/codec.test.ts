import fc from "fast-check";
import { deflateSync } from "fflate";
import type { PlanBody } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { encodePayload } from "../../save/codec";
import { crc32c } from "../../save/hash";
import { bodyHash } from "./body";
import { base32Decode, base32Encode, decodeEnvelope, decodePlanCode, decodePlanFile, encodeEnvelope, encodePlanCode, encodePlanFile, planFileToCode, PLAN_TEXT_PREFIX } from "./codec";
import { resolveAsset } from "./import";

const body = (n = 3): PlanBody => [
  1,
  "1.0.0",
  "Kule",
  ["emb.nature.sea_01", "emb.build.tower_01", "emb.sky.star_01"],
  [
    ["part.prim.block_01", 1],
    ["beh.motion.spin_01", 1],
  ],
  Array.from({ length: n }, (_, i) => [0, 64, i * 16, 64, 0, 0, 4, 4, 4, 3, 0, 0, 0, 0] as PlanBody[5][number]).concat([[0, 80, 0, 64, 90, 0, 4, 4, 4, 5, 0, 0, 1, 0, [[["R", 2]], [[1, 1, [["speed", 1]]]], -1]]]),
  [],
  [[0, 0, 1, 1]],
  [],
  null,
];

/** Hand-built envelope: for exercising the decoder limits (CRC is correct). */
function rawEnvelope(payload: Uint8Array, rawLen: number, ver = 1): Uint8Array {
  const len: number[] = [];
  let v = rawLen;
  do {
    let b = v & 0x7f;
    v = Math.floor(v / 128);
    if (v > 0) b |= 0x80;
    len.push(b);
  } while (v > 0);
  const out = new Uint8Array(2 + len.length + payload.length + 4);
  out.set([ver, 0, ...len], 0);
  out.set(payload, 2 + len.length);
  const crc = crc32c(out, 0, out.length - 4);
  out.set([crc & 255, (crc >>> 8) & 255, (crc >>> 16) & 255, (crc >>> 24) & 255], out.length - 4);
  return out;
}

describe("Crockford base32", () => {
  it("özellik: gidiş-dönüş kayıpsız; alfabede I, L, O, U yok", () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 300 }), (bytes) => {
        const s = base32Encode(bytes);
        if (/[ILOU]/.test(s)) return false;
        const back = base32Decode(s);
        return back !== null && back.length === bytes.length && back.every((b, i) => b === bytes[i]);
      }),
    );
  });
  it("küçük harf ve karışan harfler (o -> 0, l/i -> 1) kabul; geçersiz karakter reddedilir", () => {
    const s = base32Encode(Uint8Array.from([1, 2, 3, 250]));
    expect(base32Decode(s.toLowerCase())).toEqual(Uint8Array.from([1, 2, 3, 250]));
    expect(base32Decode("0O1IL")).toEqual(base32Decode("00111"));
    expect(base32Decode("AB*C")).toBeNull();
  });
});

describe("plan kodu zarfı", () => {
  it("kodla -> çöz -> kodla bayt-eşit; metin ve dosya aynı gövde", () => {
    const b = body();
    const code = encodePlanCode(b);
    expect(code.startsWith(PLAN_TEXT_PREFIX)).toBe(true);
    const dec = decodePlanCode(code);
    expect(dec.ok).toBe(true);
    if (!dec.ok) return;
    expect(dec.body).toEqual(b);
    expect(encodePlanCode(dec.body)).toBe(code);
    const file = encodePlanFile(b);
    const fdec = decodePlanFile(file);
    expect(fdec.ok && fdec.body).toEqual(b);
    expect(planFileToCode(file)).toBe(code);
    expect(bodyHash(b)).toMatch(/^[0-9a-f]{32}$/);
    // A code with added spaces/line breaks or converted to lowercase also decodes (copy-paste).
    expect(decodePlanCode(`  ${code.slice(0, 20).toLowerCase()}\n${code.slice(20)} `).ok).toBe(true);
  });

  it("bozuk kod reddi: önek, sürüm, CRC, kesik, boyut", () => {
    const code = encodePlanCode(body());
    expect(decodePlanCode("merhaba")).toMatchObject({ ok: false, code: "not_a_plan" });
    expect(decodePlanCode(code.replace("MNK1-", "MNK2-"))).toMatchObject({ ok: false, code: "newer_envelope" });
    const flipped = code.slice(0, 30) + (code[30] === "A" ? "B" : "A") + code.slice(31);
    expect(decodePlanCode(flipped)).toMatchObject({ ok: false, code: "corrupt" });
    expect(decodePlanCode(code.slice(0, code.length - 6))).toMatchObject({ ok: false });
    expect(decodePlanCode("MNK1-" + "0".repeat(30000))).toMatchObject({ ok: false, code: "too_large" });
    expect(decodePlanFile(Uint8Array.from([1, 2, 3, 4, 5]))).toMatchObject({ ok: false, code: "not_a_plan" });
  });

  it("sıkıştırma bombası: açılmış boyut tavanı (512 KB) zarfta yazılıdır, aşan reddedilir", () => {
    const raw = new Uint8Array(600 * 1024);
    const env = rawEnvelope(deflateSync(raw, { level: 9 }), raw.length);
    expect(decodeEnvelope(env)).toMatchObject({ ok: false, code: "too_large" });
    // Lying size: the actual inflated data is larger than the declared size -> corrupt.
    const lie = rawEnvelope(deflateSync(encodePayload(body()), { level: 9 }), 10);
    expect(decodeEnvelope(lie).ok).toBe(false);
  });

  it("MessagePack sınırları ve şema: derinlik, uzun dize, yanlış tip", () => {
    const deep: unknown[] = [];
    let cur = deep;
    for (let i = 0; i < 20; i++) {
      const n: unknown[] = [];
      cur.push(n);
      cur = n;
    }
    const enc = (v: unknown) => {
      const raw = encodePayload(v);
      return rawEnvelope(deflateSync(raw), raw.length);
    };
    expect(decodeEnvelope(enc(deep))).toMatchObject({ ok: false, code: "corrupt" });
    expect(decodeEnvelope(enc(["x".repeat(300)]))).toMatchObject({ ok: false, code: "corrupt" });
    expect(decodeEnvelope(enc([1, "1.0.0"]))).toMatchObject({ ok: false, code: "schema" });
    const bad = body();
    (bad[5][0] as number[])[1] = 1.5 as unknown as number;
    expect(() => encodeEnvelope(bad)).toThrow();
  });

  it("özellik (bulanıklaştırma): rastgele bayt ve metin asla istisna fırlatmaz, her zaman tanımlı kod döner", () => {
    const valid = encodeEnvelope(body(20));
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 400 }), fc.nat(), fc.integer({ min: 0, max: 255 }), (junk, at, val) => {
        const r1 = decodeEnvelope(junk);
        const mutated = Uint8Array.from(valid);
        mutated[at % mutated.length] = val;
        const r2 = decodeEnvelope(mutated);
        const r3 = decodePlanCode(PLAN_TEXT_PREFIX + base32Encode(junk));
        return [r1, r2, r3].every((r) => r.ok || ["too_large", "not_a_plan", "newer_envelope", "corrupt", "schema"].includes(r.code));
      }),
      { numRuns: 400 },
    );
  });

  it("150 parça hedefi: tipik yapı kodu QR alfasayısal sınırının ve ~2,9 KB hedefinin altında", () => {
    const rows: PlanBody[5] = [];
    for (let i = 0; i < 150; i++) {
      const x = 8 + (i % 8) * 16;
      const z = 8 + (Math.floor(i / 8) % 8) * 16;
      const y = Math.floor(i / 64) * 16;
      rows.push([i % 5 === 0 ? 1 : 0, x, y, z, (i % 4) * 90, 0, 4, 4, 4, (i * 7) % 48, 0, 0, Math.floor(i / 10), 0]);
    }
    const b: PlanBody = [1, "1.0.0", "Büyük Kale", null, [["part.prim.block_01", 1], ["part.prim.panel_01", 1]], rows, [], rows.slice(1, 120).map((_, i) => [i, 0, i + 1, 1] as [number, number, number, number]), [], null];
    const code = encodePlanCode(b);
    expect(code.length).toBeLessThanOrEqual(2900);
  });
});

describe("varlık çözümü (remap -> miras -> yer tutucu)", () => {
  const defs: Record<string, unknown> = {
    "part.a.new_01": { ver: 2 },
    "part.a.old_01": { deprecated: true, remapTo: { id: "part.a.new_01", transform: { offset: [4, 0, 0], yawAdd: 90 } } },
    "part.a.legacy_01": { deprecated: true, legacyMesh: true, ver: 3 },
    "part.a.loop_01": { deprecated: true, remapTo: { id: "part.a.loop_02" } },
    "part.a.loop_02": { deprecated: true, remapTo: { id: "part.a.loop_01" } },
  };
  const content = { get: <T>(id: string) => defs[id] as T | undefined, rule: () => undefined };
  it("zincir ve döngü", () => {
    expect(resolveAsset(content, "part.a.new_01", 1)).toMatchObject({ id: "part.a.new_01", status: "ok", ver: 2 });
    expect(resolveAsset(content, "part.a.old_01", 1)).toMatchObject({ id: "part.a.new_01", status: "remap", offset: [4, 0, 0], yawAdd: 90 });
    expect(resolveAsset(content, "part.a.legacy_01", 1)).toMatchObject({ status: "legacy" });
    expect(resolveAsset(content, "part.a.unknown_01", 1)).toMatchObject({ status: "placeholder", id: "part.a.unknown_01" });
    expect(resolveAsset(content, "part.a.loop_01", 1).status).toBe("placeholder");
  });
});
