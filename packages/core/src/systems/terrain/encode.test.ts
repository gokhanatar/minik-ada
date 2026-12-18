import { SAVE_VERSION, SaveRoot, TerrainChunk } from "@minik/schema";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { deflate, encodePayload } from "../../save/codec";
import { encodeSnapshot, readSnapshot } from "../../save/snapshot";
import { createProfile } from "../../state/profile";
import { CHUNK_CELLS, decodeChunk, emptyCells, encodeChunk, paintByte, terrainOf } from "../../shared/terrain";
import { decodeHeights, decodePaint, encodeHeights, encodePaint, fromBase64, toBase64, writeChunks } from "./encode";

const PID = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
const DID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

const levelsArb = fc.array(fc.integer({ min: -1, max: 3 }), { minLength: CHUNK_CELLS, maxLength: CHUNK_CELLS });
const paintArb = fc.array(
  fc.tuple(fc.integer({ min: 0, max: 7 }), fc.integer({ min: 0, max: 4 })).map(([b, o]) => paintByte(b, o)),
  { minLength: CHUNK_CELLS, maxLength: CHUNK_CELLS },
);
const rampArb = fc.array(fc.oneof({ weight: 6, arbitrary: fc.constant(0) }, { weight: 1, arbitrary: fc.integer({ min: 1, max: 4 }) }), {
  minLength: CHUNK_CELLS,
  maxLength: CHUNK_CELLS,
});

describe("arazi kodlama", () => {
  it("base64 RFC 4648 vektörleri; gidiş-dönüş; kanonik olmayan girdi reddedilir", () => {
    const vec: Array<[string, string]> = [["", ""], ["f", "Zg=="], ["fo", "Zm8="], ["foo", "Zm9v"], ["foob", "Zm9vYg=="], ["fooba", "Zm9vYmE="], ["foobar", "Zm9vYmFy"]];
    for (const [plain, b64] of vec) expect(toBase64([...plain].map((c) => c.charCodeAt(0)))).toBe(b64);
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 80 }), (bytes) => {
        const s = toBase64(bytes);
        expect([...fromBase64(s)!]).toEqual([...bytes]);
      }),
    );
    expect(fromBase64("QQ==")).not.toBeNull();
    expect(fromBase64("QR==")).toBeNull(); // stray bit
    expect(fromBase64("QQ=")).toBeNull();
    expect(fromBase64("Q*==")).toBeNull();
  });

  it("yükseklik: 64 hücre x 3 bit = 24 bayt (32 karakter), gidiş-dönüş eşit", () => {
    fc.assert(
      fc.property(levelsArb, (levels) => {
        const s = encodeHeights(levels);
        expect(s).toHaveLength(32);
        expect(TerrainChunk.shape.height.safeParse(s).success).toBe(true);
        const d = decodeHeights(s)!;
        expect(d.repaired).toBe(false);
        expect([...d.h]).toEqual(levels);
        expect(encodeHeights(d.h)).toBe(s);
      }),
    );
  });

  it("boya: RLE gidiş-dönüş eşit ve kanonik; düz chunk 2 bayt", () => {
    fc.assert(
      fc.property(paintArb, (paint) => {
        const s = encodePaint(paint);
        const d = decodePaint(s);
        expect(d.repaired).toBe(false);
        expect([...d.paint]).toEqual(paint);
        expect(encodePaint(d.paint)).toBe(s);
      }),
    );
    expect(encodePaint(new Uint8Array(CHUNK_CELLS))).toBe("QAA="); // [64, 0]
  });

  it("chunk: şemadan geçer, kodla(çöz(x)) === x bayt-eşit", () => {
    fc.assert(
      fc.property(levelsArb, paintArb, rampArb, fc.integer({ min: -3, max: 2 }), fc.integer({ min: -3, max: 2 }), (h, paint, ramp, px, pz) => {
        // A water cell has no ramp/top paint (the encoder input must be a valid state).
        const p = paint.map((v, i) => (h[i]! < 0 ? v & 15 : v));
        const r = ramp.map((v, i) => (h[i]! < 0 ? 0 : v));
        const c = encodeChunk(px, pz, { h, paint: p, ramp: r });
        const parsed = TerrainChunk.parse(JSON.parse(JSON.stringify(c)));
        const d = decodeChunk(parsed);
        expect(d.repaired).toBe(false);
        const again = encodeChunk(px, pz, d);
        expect(again).toEqual(parsed);
        expect(encodePayload(again)).toEqual(encodePayload(c));
      }),
    );
  });

  it("bozuk değer varsayılana çekilir ve işaretlenir (docs/17 §5)", () => {
    const bytes = new Uint8Array(24).fill(255); // every cell 7
    const d = decodeChunk({ px: 0, pz: 0, height: toBase64(bytes), paint: toBase64([64, 0x0f]) });
    expect(d.repaired).toBe(true);
    expect([...d.h].every((v) => v === 0)).toBe(true);
    expect([...d.paint].every((v) => v === 0)).toBe(true);
    const short = decodePaint(toBase64([10, 1]));
    expect(short.repaired).toBe(true);
    expect(short.paint[9]).toBe(1);
    expect(short.paint[10]).toBe(0);
  });

  it("kaydet -> yükle -> kaydet bayt-eşit; 36 chunk tipik arazi 5 KB altında", () => {
    const root = createProfile({ playerId: PID, deviceId: DID, createdAt: 1, seed: 3, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
    const parcels: SaveRoot["islands"][number]["parcels"] = [];
    const chunks: TerrainChunk[] = [];
    for (let px = -3; px <= 2; px++) {
      for (let pz = -3; pz <= 2; pz++) {
        parcels.push({ px, pz, order: parcels.length });
        const cells = emptyCells();
        for (let i = 0; i < CHUNK_CELLS; i++) {
          const lx = i % 8;
          const lz = Math.floor(i / 8);
          cells.h[i] = Math.min(3, Math.max(-1, Math.floor((lx + lz + px * 3 + pz) / 4) - 1));
          cells.paint[i] = paintByte(cells.h[i]! < 0 ? 2 : (lx * 3 + pz) % 8 < 5 ? 0 : 2, cells.h[i]! >= 0 && lx === 4 ? 1 : 0);
        }
        chunks.push(encodeChunk(px, pz, cells));
      }
    }
    const island = { ...root.islands[0]!, parcels, terrain: writeChunks([], chunks.map((c) => ({ px: c.px, pz: c.pz, chunk: c }))) };
    const full: SaveRoot = { ...root, islands: [island] };
    // docs/17 §6: 36 chunks <= 5 KB after RLE + deflate.
    expect(deflate(encodePayload(full.islands[0]!.terrain)).length).toBeLessThan(5 * 1024);
    const enc = (r: unknown) => encodeSnapshot({ root: r, saveVersion: SAVE_VERSION, contentVersion: "1.0.0", appBuild: 1, createdAtMs: 1, writtenAtMs: 2, deviceId: DID, playerId: PID, seq: 0 });
    const bytes = enc(full);
    const read = readSnapshot(bytes, SAVE_VERSION);
    expect(read.kind).toBe("ok");
    if (read.kind !== "ok") return;
    const parsed = SaveRoot.parse(read.payload);
    expect(enc(parsed)).toEqual(bytes);
    // The reader treats an open parcel without a chunk as the default and a closed one as sea.
    expect(terrainOf(parsed.islands[0]!).level(7, 7)).toBe(decodeChunk(chunks.find((c) => c.px === 0 && c.pz === 0)!).h[63]);
    expect(terrainOf(root.islands[0]!).level(0, 0)).toBe(0);
    expect(terrainOf(root.islands[0]!).level(20, 20)).toBe(-1);
  });
});
