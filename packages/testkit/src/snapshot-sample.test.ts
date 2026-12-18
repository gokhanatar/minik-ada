import {
  buildVisitView,
  CONFIRMABLE,
  createProfile,
  exportIsland,
  importIsland,
  internId,
  SAMPLE_ISLAND_MAX_BYTES,
  SampleIsland,
  sampleToMinik,
  validatePlacement,
  VisitSession,
} from "@minik/core";
import type { ContentDb } from "@minik/content";
import { buildContent, validateIslands } from "@minik/content/compiler";
import { SAVE_VERSION, type IslandObjectTuple, type SaveRoot } from "@minik/schema";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent } from "./content-fixture";

/** Embedded sample islands (docs/29 §3.2) and the read-only visit (docs/29 §3.3). */

const here = dirname(fileURLToPath(import.meta.url));
const islandsDir = join(here, "..", "..", "content", "islands");
const defsDir = join(here, "..", "..", "content", "defs");
const samples = readdirSync(islandsDir)
  .filter((n) => n.endsWith(".json"))
  .map((n) => ({ file: n, data: JSON.parse(readFileSync(join(islandsDir, n), "utf8")) as unknown }));

let content: ContentDb;
// Content compilation can exceed 10 s under load.
beforeAll(() => {
  content = loadRepoContent();
}, 120_000);
const OPT = { contentVersion: "1.0.0", saveVersion: SAVE_VERSION };

describe("örnek adalar", () => {
  it("en az bir örnek ada var; derleyici temiz", () => {
    expect(samples.length).toBeGreaterThanOrEqual(1);
    const r = buildContent(defsDir, "1.0.0");
    expect(r.issues).toEqual([]);
  });

  it("6 örnek ada (docs/29 §8); kimlik, ad anahtarı ve tema benzersiz; adlar Türkçe pakette", () => {
    expect(samples).toHaveLength(6);
    const src = samples.map((s) => SampleIsland.parse(s.data));
    expect(new Set(src.map((s) => s.id)).size).toBe(6);
    expect(new Set(src.map((s) => s.nameKey)).size).toBe(6);
    const tr = JSON.parse(readFileSync(join(here, "..", "..", "..", "locales", "tr", "content.json"), "utf8")) as Record<string, string>;
    for (const s of src) expect(tr[s.nameKey], s.nameKey).toBeTruthy();
    // theme: each island has at least 20 objects and 5 distinct definitions; no two islands share the same definition set
    const sets = src.map((s) => [...new Set(s.objects.map((o) => o.ref))].sort().join(","));
    for (const [i, s] of src.entries()) {
      expect(s.objects.length, s.id).toBeGreaterThanOrEqual(20);
      expect(new Set(s.objects.map((o) => o.ref)).size, s.id).toBeGreaterThanOrEqual(5);
      expect(sets.indexOf(sets[i]!), s.id).toBe(i);
    }
    // there are also islands with buildings and build parts (existing decor + building + parts showcase)
    expect(src.some((s) => s.objects.some((o) => o.ref.startsWith("bld.")))).toBe(true);
    expect(src.some((s) => s.objects.some((o) => o.ref.startsWith("part.")))).toBe(true);
  });

  it.each(samples)("$file: anlık görüntü belirleyici (aynı kaynak aynı bayt) ve salt-okunur ziyarette açılır", ({ data }) => {
    const a = sampleToMinik(data, OPT);
    const b = sampleToMinik(data, OPT);
    if (!a.ok || !b.ok) throw new Error("sampleToMinik");
    expect(Buffer.from(a.bytes).equals(Buffer.from(b.bytes))).toBe(true);
    const v = new VisitSession();
    expect(v.open({ source: "sample", id: a.id }, a.bytes, { content, contentVersion: "1.0.0" }).ok).toBe(true);
    expect(v.view!.objects.length).toBe(SampleIsland.parse(data).objects.length);
    expect(v.command("visit.exit")).toEqual({ ok: true });
  });

  it.each(samples)("$file: oyuncu dosyalarıyla aynı doğrulayıcıdan karantinasız geçer, boyut bütçesi içinde", ({ data }) => {
    const m = sampleToMinik(data, OPT);
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.bytes.length).toBeLessThanOrEqual(SAMPLE_ISLAND_MAX_BYTES);
    const r = importIsland(m.bytes, { content, contentVersion: "1.0.0", expectKind: "island_snapshot" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.report.quarantined).toBe(0);
    expect(r.report.flags).toEqual([]);
    // Free content only (docs/29 §3.2).
    for (const id of r.snapshot.ids) expect(content.get<{ origin: string }>(id)?.origin).not.toBe("paid");
  });

  it.each(samples)("$file: her nesne çekirdek yerleştirme doğrulayıcısına göre geçerli", ({ data }) => {
    const src = SampleIsland.parse(data);
    const base = createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 0, seed: 1, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
    let root: SaveRoot = { ...base, islands: [{ ...base.islands[0]!, parcels: src.parcels.map(([px, pz], order) => ({ px, pz, order })) }] };
    src.objects.forEach((o, i) => {
      const v = validatePlacement(root, content, { ref: o.ref, transform: { pos: o.pos, yaw: o.yaw, scale: [o.scale, o.scale, o.scale] } });
      expect(CONFIRMABLE.has(v.status), `${i} ${o.ref}: ${v.status} ${v.reasons.map((r) => r.code).join(",")}`).toBe(true);
      const { root: r2, ix } = internId(root, o.ref);
      const t: IslandObjectTuple = [i + 1, ix, o.pos[0], o.pos[1], o.pos[2], o.yaw, 0, o.scale, o.scale, o.scale, o.colors[0] ?? 0, 0, 0, 0];
      root = { ...r2, islands: [{ ...r2.islands[0]!, objects: [...r2.islands[0]!.objects, t] }] };
    });
  });

  it("derleyici örnek ada hatalarını yakalar", () => {
    const { defs } = { defs: new Map(content.withPrefix("deco").map((id) => [id, { prefix: "deco", def: content.get<Record<string, unknown>>(id)! }])) };
    defs.set("deco.paid.statue_01", { prefix: "deco", def: { ...content.get<Record<string, unknown>>("deco.prop.crate_01")!, id: "deco.paid.statue_01", origin: "paid" } });
    const bad = {
      id: "sample.island.broken_01",
      formatVer: 1,
      since: "1.0.0",
      nameKey: "world.sample.broken_01.name",
      emblem: [0, 0, 0],
      level: 2,
      parcels: [[0, 0]],
      objects: [
        { ref: "deco.missing.thing_01", pos: [8, 0, 8] },
        { ref: "deco.prop.crate_01", pos: [200, 0, 8] },
        { ref: "deco.prop.barrel_01", pos: [24, 0, 24] },
        { ref: "deco.prop.crate_01", pos: [24, 0, 24] },
        { ref: "deco.paid.statue_01", pos: [56, 0, 56] },
      ],
    };
    const rules = validateIslands([{ file: "islands/wrong_name.json", data: bad }], defs).map((i) => i.rule);
    for (const r of ["V-I02", "V-I04", "V-I05", "V-I07", "V-I08"]) expect(rules, r).toContain(r);
    expect(validateIslands([{ file: "islands/x.json", data: { id: "nope" } }], defs).map((i) => i.rule)).toContain("V-I01");
  });
});

describe("salt-okunur ziyaret", () => {
  it("örnek adayı açar; görünüm render girdisiyle uyumlu; kapalı liste dışı komut denied", () => {
    const m = sampleToMinik(samples[0]!.data, OPT);
    if (!m.ok) throw new Error(m.detail);
    const v = new VisitSession();
    expect(v.phase).toBe("idle");
    expect(v.command("visit.move")).toMatchObject({ ok: false, code: "denied" });
    const open = v.open({ source: "sample", id: m.id }, m.bytes, { content, contentVersion: "1.0.0" });
    expect(open.ok).toBe(true);
    expect(v.phase).toBe("active");
    const view = v.view!;
    expect(view.objects.length).toBe(SampleIsland.parse(samples[0]!.data).objects.length);
    expect(view.island.parcels.length).toBeGreaterThan(0);
    expect(view.objects.every((o) => content.get(o.id) !== undefined)).toBe(true);
    expect(Object.isFrozen(view)).toBe(true);
    for (const t of ["island.placeObject", "economy.grant", "history.undo", "building.build"]) expect(v.command(t)).toMatchObject({ ok: false, code: "denied" });
    expect(v.command("visit.photo")).toEqual({ ok: true });
    expect(v.command("visit.exit")).toEqual({ ok: true });
    expect(v.phase).toBe("idle");
    expect(v.view).toBeNull();
  });

  it("bozuk dosya ziyareti REJECTED'a düşer; içe aktarılan oyuncu adası gezilir", () => {
    const v = new VisitSession();
    const r = v.open({ source: "imported", localId: "x" }, new Uint8Array(64), { content, contentVersion: "1.0.0" });
    expect(r.ok).toBe(false);
    expect(v.phase).toBe("rejected");
    expect(v.report?.reason).toBe("not_a_minik");

    const m = sampleToMinik(samples[0]!.data, OPT);
    if (!m.ok) throw new Error(m.detail);
    const imported = importIsland(m.bytes, { content, contentVersion: "1.0.0" });
    if (!imported.ok) throw new Error("imp");
    const view = buildVisitView(imported.snapshot, imported.report);
    expect(view.level).toBe(SampleIsland.parse(samples[0]!.data).level);
    // A player island's visit payload opens through the same path too.
    const base = createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 0, seed: 1, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
    const own = exportIsland(base, { exportedAt: 0, appVersion: "t", platform: "web" });
    expect(v.open({ source: "imported", localId: "y" }, own, { content, contentVersion: "1.0.0" }).ok).toBe(true);
  });
});
