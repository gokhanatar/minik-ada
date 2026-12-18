import type { ContentDb } from "@minik/content";
import { encodeMinik, encodeSnapshot, exportFullBackup, importIsland, migrate, readHeader, readMinik, readSnapshot, type MinikHeader, type Store } from "@minik/core";
import { SAVE_VERSION, SaveRoot } from "@minik/schema";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/**
 * Golden save files (docs/39 §3.13, docs/41): samples frozen per version for saveVersion 1.
 * The files are under version control; even when the code changes, the old byte sequence must load and write back to the same bytes.
 * If the schema changes on purpose (saveVersion goes up) these files are NOT changed: a new golden file is added for the
 * new version and the migration test converts the old one into the new one. If only the v1 files need regenerating:
 * `MINIK_GOLDEN_REGEN=1 npx vitest run packages/testkit/src/golden-save`.
 */

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures", "golden");
const SAV = join(dir, "golden-v1.sav");
const MINIK = join(dir, "golden-v1.minik");
const EXPORT = { exportedAt: 1_790_000_000_000, appVersion: "1.0.0", platform: "web" as const };

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
}, 120_000);

/** Deterministic sample profile: a few decor items, no island name, fixed seed. */
function goldenStore(): Store {
  const s = newGameStore(content);
  fundStore(s, 200);
  for (const [ref, x, z] of [
    ["deco.seat.bench_01", 0, 0],
    ["deco.prop.crate_01", 16, 0],
    ["deco.prop.barrel_01", 0, 16],
  ] as const) {
    const r = s.dispatch({ type: "island.placeObject", payload: { ref, pos: [x, 0, z], yaw: 0 } });
    if (!r.ok) throw new Error(`${ref}: ${r.code}`);
  }
  return s;
}

function encodeSav(root: unknown): Uint8Array {
  return encodeSnapshot({ root, saveVersion: SAVE_VERSION, contentVersion: "1.0.0", appBuild: 1, createdAtMs: 1_790_000_000_000, writtenAtMs: 1_790_000_100_000, deviceId: TEST_DEVICE, playerId: TEST_PLAYER, seq: 7 });
}

if (process.env["MINIK_GOLDEN_REGEN"] === "1") {
  it("altın dosyaları yeniden üretir (yalnızca elle)", () => {
    mkdirSync(dir, { recursive: true });
    const root = goldenStore().getRoot();
    writeFileSync(SAV, encodeSav(root));
    writeFileSync(MINIK, exportFullBackup(root, EXPORT));
    expect(existsSync(SAV) && existsSync(MINIK)).toBe(true);
  });
}

describe("altın kayıt v1 (.sav)", () => {
  const bytes = () => new Uint8Array(readFileSync(SAV));

  it("başlık saveVersion 1 der; kap sağlam ve imza geçerli", () => {
    const h = readHeader(bytes());
    expect(h).not.toBeNull();
    expect(h!.saveVersion).toBe(1);
    expect(h!.seq).toBe(7);
    expect(h!.playerId).toBe(TEST_PLAYER);
    const r = readSnapshot(bytes(), SAVE_VERSION);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.tampered).toBe(false);
  });

  it("yükle -> şema geçer -> bayt-eşit yeniden yaz", () => {
    const b = bytes();
    const r = readSnapshot(b, SAVE_VERSION);
    if (r.kind !== "ok") throw new Error(r.kind);
    const root = SaveRoot.parse(r.payload);
    expect(root.meta.saveVersion).toBe(1);
    expect(root.islands[0]!.objects).toHaveLength(3);
    const again = encodeSav(root);
    expect(Buffer.from(again).equals(Buffer.from(b))).toBe(true);
  });

  it("v1 -> hedef sürüm göçü kimliktir; ileride v2 göçü bu dosyadan başlar", () => {
    const r = readSnapshot(bytes(), SAVE_VERSION);
    if (r.kind !== "ok") throw new Error(r.kind);
    // While the target version is 1 the migration chain is empty; once the version goes up this line tests the old file's migration.
    const migrated = migrate(r.payload, 1, undefined, 1);
    expect(migrated).toEqual(r.payload);
    expect(SaveRoot.safeParse(migrated).success).toBe(true);
  });

  it("gerçek içerikle üretilen profil altın dosyayla aynı baytlardır (belirleyicilik)", () => {
    const fresh = encodeSav(goldenStore().getRoot());
    expect(Buffer.from(fresh).equals(Buffer.from(bytes()))).toBe(true);
  });
});

describe("altın dışa aktarma v1 (.minik)", () => {
  const bytes = () => new Uint8Array(readFileSync(MINIK));

  it("kap okunur, tam yedek, imza doğrulanır", () => {
    const f = readMinik(bytes());
    if (!f.ok) throw new Error(f.detail);
    expect(f.kind).toBe("island_full");
    expect(f.unverified).toBe(false);
    expect((f.header as MinikHeader).saveVersion).toBe(1);
  });

  it("içe aktarma hattından karantinasız geçer", () => {
    const r = importIsland(bytes(), { content, contentVersion: "1.0.0", expectKind: "island_full" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.report.quarantined).toBe(0);
    expect(r.snapshot.island.objects).toHaveLength(3);
    expect(r.profile).not.toBeNull();
  });

  it("yükle -> bayt-eşit yeniden yaz", () => {
    const b = bytes();
    const f = readMinik(b);
    if (!f.ok) throw new Error(f.detail);
    const again = encodeMinik({ kind: f.kind, header: f.header as MinikHeader, snap: f.sections.SNAP, priv: f.sections.PRIV, flags: f.flags });
    expect(Buffer.from(again).equals(Buffer.from(b))).toBe(true);
  });

  it("gerçek içerikle üretilen dışa aktarma altın dosyayla aynı baytlardır", () => {
    const fresh = exportFullBackup(goldenStore().getRoot(), EXPORT);
    expect(Buffer.from(fresh).equals(Buffer.from(bytes()))).toBe(true);
  });
});
