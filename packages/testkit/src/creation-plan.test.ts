import {
  createProfile,
  createRegistry,
  creationToBody,
  encodePlanCode,
  exportPlanCode,
  flattenCreation,
  previewImport,
  SOCKET_COMPAT_DEFAULT,
  Store,
  validatePlacement,
  type ContentLookup,
} from "@minik/core";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Creation, PlanBody } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { loadRepoContent } from "./content-fixture";

/**
 * Creation + Blueprint integration (docs/14 §3.18, docs/30): there is no real part content yet, so
 * fake part definitions are used. The rules file (socket-compat.json) comes from real content.
 */

const box = (min: number[], size: number[]) => ({ min, size });
const spatial = (o: Record<string, unknown>) => ({ footprint: { w: 1, d: 1 }, visualBounds: box([-8, 0, -8], [16, 16, 16]), height: 16, placementRule: "free", layer: 2, overlapClass: "structure", cost: 1, ...o });
const DEFS: Record<string, Record<string, unknown>> = {
  "part.prim.block_01": {
    ver: 1,
    free: true,
    colorChannels: 1,
    defaultColors: [3],
    spatial: spatial({
      collision: [box([-8, 0, -8], [16, 16, 16])],
      rotation: { step: 1, axes: "yaw+tilt" },
      scaleClass: "FREE",
      sockets: [
        { type: "flat", pos: [0, 16, 0], normal: [0, 1, 0] },
        { type: "flat", pos: [0, 0, 0], normal: [0, -1, 0] },
      ],
    }),
  },
  "part.post.round_01": {
    ver: 1,
    free: true,
    colorChannels: 1,
    defaultColors: [7],
    handles: [{ id: "H", kind: "height", min: 8, max: 96, step: 4, default: 32 }],
    spatial: spatial({ collision: [box([-2, 0, -2], [4, 32, 4])], rotation: { step: 1, axes: "yaw" }, scaleClass: "FIXED", sockets: [{ type: "peg", pos: [0, 32, 0], normal: [0, 1, 0] }] }),
  },
  "part.floor.platform_01": {
    ver: 1,
    free: true,
    colorChannels: 1,
    defaultColors: [9],
    spatial: spatial({ collision: [box([-16, 0, -16], [32, 4, 32])], rotation: { step: 90, axes: "yaw" }, scaleClass: "FIXED", sockets: [{ type: "hole", pos: [-12, 0, -12], normal: [0, -1, 0] }] }),
  },
  "part.trim.flag_01": { ver: 1, recipe: "rcp.part.flag_01", colorChannels: 1, defaultColors: [1], spatial: spatial({ collision: [box([-2, 0, -2], [4, 24, 4])], rotation: { step: 15, axes: "yaw" }, scaleClass: "FIXED" }) },
  "part.old.block_01": { ver: 1, deprecated: true, remapTo: { id: "part.prim.block_01", transform: { yawAdd: 90 } } },
  "part.old.legacy_01": { ver: 2, deprecated: true, legacyMesh: true, spatial: spatial({ collision: [box([-8, 0, -8], [16, 8, 16])], rotation: { step: 90, axes: "yaw" }, scaleClass: "FIXED" }) },
  "beh.motion.spin_01": { ver: 1 },
};

const repo = loadRepoContent();
const content: ContentLookup = { get: <T>(id: string) => (DEFS[id] ?? repo.get(id)) as T | undefined, rule: <T>(name: string) => repo.rule<T>(name) };

function store(): Store {
  const root = createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
  return new Store(createRegistry(), root, { dev: true, content });
}
const must = (r: ReturnType<Store["dispatch"]>) => {
  if (!r.ok) throw new Error(`${r.code} ${r.reasons.join(",")}`);
  return r;
};
const last = (s: Store): Creation => s.getRoot().creations[s.getRoot().creations.length - 1]!;
const newCreation = (s: Store, maxParts = 150) => {
  must(s.dispatch({ type: "creation.create", payload: { maxParts } }));
  return last(s).id;
};
const add = (s: Store, creation: number, ref: string, pos: number[], extra: Record<string, unknown> = {}) => must(s.dispatch({ type: "creation.addPart", payload: { creation, ref, pos, yaw: 0, ...extra } }));

/** A 150-part castle: 8x8 floor + two stories of walls + a tower, colored and grouped. */
function buildCastle(s: Store): number {
  const id = newCreation(s, 150);
  let n = 0;
  for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++, n++) add(s, id, "part.prim.block_01", [8 + x * 16, 0, 8 + z * 16], { colors: [(x + z) % 4, 0, 0], group: 1 });
  for (let level = 1; level <= 3; level++) {
    for (let x = 0; x < 8; x++) {
      for (let z = 0; z < 8; z++) {
        if (x !== 0 && x !== 7 && z !== 0 && z !== 7) continue;
        if (n >= 140) continue;
        add(s, id, "part.prim.block_01", [8 + x * 16, level * 16, 8 + z * 16], { colors: [10 + level, 0, 0], group: 1 + level });
        n++;
      }
    }
  }
  for (let k = 0; n < 150; k++, n++) add(s, id, "part.prim.block_01", [56, 16 + k * 16, 56], { colors: [20, 0, 0], yaw: (k * 15) % 90 });
  return id;
}

describe("socket-compat.json", () => {
  it("içerik kural dosyası core'daki docs/15 §3.7.3 kopyasıyla aynı ve simetrik", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const json = JSON.parse(readFileSync(join(here, "..", "..", "content", "rules", "socket-compat.json"), "utf8")) as { types: string[]; compat: Record<string, string[]> };
    expect(json.compat).toEqual(SOCKET_COMPAT_DEFAULT);
    for (const a of json.types) for (const b of json.compat[a]!) expect(json.compat[b]).toContain(a);
    expect(repo.rule("socket-compat")).toEqual(json);
  });
});

describe("plan: kaydet -> kod -> içe aktar -> kur", () => {
  it("150 parça: kod QR hedefinin altında; gidiş-dönüş bayt-eşit; aynı plan ikinci kez 'bu sende var'", () => {
    const a = store();
    const id = buildCastle(a);
    expect(last(a).parts).toHaveLength(150);
    must(a.dispatch({ type: "settings.set", payload: { set: { relaxations: ["freeTextNames"] }, gate: "settings" } }));
    must(a.dispatch({ type: "creation.rename", payload: { creation: id, name: "Kale", emblem: ["emb.nature.sea_01", "emb.build.tower_01", "emb.sky.star_01"] } }));
    must(a.dispatch({ type: "creation.finish", payload: { creation: id } }));
    must(a.dispatch({ type: "blueprint.save", payload: { creation: id } }));
    const bp = a.getRoot().blueprints[0]!;
    const code = exportPlanCode(a.getRoot(), bp.id)!;
    expect(code.length).toBeLessThanOrEqual(2900);

    const b = store();
    const prev = previewImport(b.getRoot(), content, code);
    expect("ok" in prev).toBe(false);
    must(b.dispatch({ type: "blueprint.import", payload: { code } }));
    const imported = b.getRoot().blueprints[0]!;
    expect(imported.hash).toBe(bp.hash);
    expect(imported.origin.kind).toBe("import");
    must(b.dispatch({ type: "blueprint.build", payload: { blueprint: imported.id, maxParts: 150, target: "editor" } }));
    const rebuilt = last(b);
    expect(rebuilt.name).toBe("Kale");
    expect(rebuilt.state).toBe("draft");
    expect(rebuilt.unsupported).toEqual([]);
    must(b.dispatch({ type: "creation.finish", payload: { creation: rebuilt.id } }));
    must(b.dispatch({ type: "blueprint.save", payload: { creation: rebuilt.id } }));
    const again = exportPlanCode(b.getRoot(), b.getRoot().blueprints[1]!.id);
    expect(again).toBe(code);
    const dup = b.dispatch({ type: "blueprint.import", payload: { code } });
    expect(dup.ok === false && dup.code).toBe("duplicate");
  });

  it("modüllü plan kendi kendine yeter; kurulunca modüller bitmiş yaratım olur; geri al hepsini kaldırır", () => {
    const a = store();
    const mod = newCreation(a);
    add(a, mod, "part.prim.block_01", [64, 0, 64]);
    add(a, mod, "part.post.round_01", [64, 16, 64]);
    must(a.dispatch({ type: "creation.finish", payload: { creation: mod } }));
    const top = newCreation(a);
    must(a.dispatch({ type: "creation.addPart", payload: { creation: top, module: mod, pos: [40, 0, 40], yaw: 0 } }));
    must(a.dispatch({ type: "creation.addPart", payload: { creation: top, module: mod, pos: [88, 0, 40], yaw: 90 } }));
    add(a, top, "part.prim.block_01", [64, 0, 90]);
    must(a.dispatch({ type: "creation.finish", payload: { creation: top } }));
    const body = creationToBody(a.getRoot(), content, last(a))!;
    expect(body[6]).toHaveLength(1);
    const code = encodePlanCode(body);

    const b = store();
    must(b.dispatch({ type: "blueprint.import", payload: { code } }));
    const before = b.getRoot().creations.length;
    must(b.dispatch({ type: "blueprint.build", payload: { blueprint: b.getRoot().blueprints[0]!.id, maxParts: 40, target: "island" } }));
    const built = b.getRoot().creations;
    expect(built).toHaveLength(before + 2);
    expect(built.every((c) => c.state === "finished")).toBe(true);
    expect(encodePlanCode(creationToBody(b.getRoot(), content, last(b))!)).toBe(code);
    expect(flattenCreation(b.getRoot(), content, last(b)).parts).toHaveLength(5);
    must(b.dispatch({ type: "history.undo", payload: { stack: "island" } }));
    expect(b.getRoot().creations).toHaveLength(before);
  });

  it("içe aktarma: kaldırılmış varlık remap, miras mesh, bilinmeyen yer tutucu; plan düşmez", () => {
    const body: PlanBody = [
      1,
      "1.0.0",
      "Eski",
      null,
      [
        ["part.old.block_01", 1],
        ["part.old.legacy_01", 1],
        ["part.gone.thing_01", 4],
      ],
      [
        [0, 64, 0, 64, 0, 0, 4, 4, 4, 1, 0, 0, 0, 0],
        [1, 64, 16, 64, 0, 0, 4, 4, 4, 1, 0, 0, 0, 0],
        [2, 64, 24, 64, 0, 0, 4, 4, 4, 1, 0, 0, 0, 0],
      ],
      [],
      [],
      [],
      null,
    ];
    const s = store();
    must(s.dispatch({ type: "blueprint.import", payload: { code: encodePlanCode(body) } }));
    const bp = s.getRoot().blueprints[0]!;
    expect(bp.legacy).toBe(2);
    expect(bp.body[4].map((a) => a[0])).toEqual(["part.prim.block_01", "part.old.legacy_01", "part.gone.thing_01"]);
    expect(bp.body[5][0]![4]).toBe(90);
    expect(bp.body[5].map((r) => r[13])).toEqual([0, 8, 16]);
    must(s.dispatch({ type: "blueprint.build", payload: { blueprint: bp.id, maxParts: 40 } }));
    const c = last(s);
    expect(c.parts.map((t) => t[14])).toEqual([0, 8, 16]);
    const setH = s.dispatch({ type: "creation.setHandle", payload: { creation: c.id, pid: 3, handle: "H", value: 8 } });
    expect(setH.ok === false && setH.code).toBe("legacy_part");
  });

  it("eksik tarif resimli liste olarak reddedilir; bütçe üstü plan kaydedilir ama kurulamaz; ad süzgeci", () => {
    const a = store();
    const id = newCreation(a);
    add(a, id, "part.prim.block_01", [64, 0, 64]);
    add(a, id, "part.trim.flag_01", [64, 16, 64]);
    add(a, id, "part.prim.block_01", [80, 0, 64]);
    must(a.dispatch({ type: "creation.finish", payload: { creation: id } }));
    must(a.dispatch({ type: "blueprint.save", payload: { creation: id } }));
    const bpId = a.getRoot().blueprints[0]!.id;
    const miss = a.dispatch({ type: "blueprint.build", payload: { blueprint: bpId, maxParts: 40 } });
    expect(miss.ok === false && miss.code).toBe("missing_recipes");
    expect(miss.ok === false && miss.reasons).toEqual(["part.trim.flag_01"]);

    const over = store();
    const oid = newCreation(over);
    for (let i = 0; i < 5; i++) add(over, oid, "part.prim.block_01", [8 + i * 16, 0, 8]);
    must(over.dispatch({ type: "creation.finish", payload: { creation: oid } }));
    const body = creationToBody(over.getRoot(), content, last(over))!;
    const named: PlanBody = [body[0], body[1], "a\u0007b", body[3], body[4], body[5], body[6], body[7], body[8], body[9]];
    const t = store();
    must(t.dispatch({ type: "blueprint.import", payload: { code: encodePlanCode(named) } }));
    const imported = t.getRoot().blueprints[0]!;
    expect(imported.body[2]).toBeNull();
    expect(imported.nameStatus).toBe("local_blocked");
    const r = t.dispatch({ type: "blueprint.build", payload: { blueprint: imported.id, maxParts: 4 } });
    expect(r.ok === false && r.code).toBe("over_budget");
  });

  it("desteksiz plan editöre taslak olarak kurulur, adaya kurulamaz", () => {
    const body: PlanBody = [1, "1.0.0", null, null, [["part.prim.block_01", 1]], [[0, 64, 0, 64, 0, 0, 4, 4, 4, 1, 0, 0, 0, 0], [0, 20, 60, 20, 0, 0, 4, 4, 4, 1, 0, 0, 0, 0]], [], [], [], null];
    const s = store();
    must(s.dispatch({ type: "blueprint.import", payload: { code: encodePlanCode(body) } }));
    const id = s.getRoot().blueprints[0]!.id;
    const island = s.dispatch({ type: "blueprint.build", payload: { blueprint: id, maxParts: 40, target: "island" } });
    expect(island.ok === false && island.code).toBe("UNSUPPORTED");
    must(s.dispatch({ type: "blueprint.build", payload: { blueprint: id, maxParts: 40, target: "editor" } }));
    expect(last(s).floating).toEqual([2]);
    expect(last(s).state).toBe("draft");
  });

  it("plan silme çöp kutusuna; geri getir; geri al", () => {
    const s = store();
    const id = newCreation(s);
    add(s, id, "part.prim.block_01", [64, 0, 64]);
    must(s.dispatch({ type: "blueprint.save", payload: { creation: id } }));
    const bp = s.getRoot().blueprints[0]!.id;
    must(s.dispatch({ type: "blueprint.delete", payload: { blueprint: bp } }));
    expect(s.getRoot().blueprints).toHaveLength(0);
    expect(s.getRoot().trash.at(-1)!.kind).toBe("blueprint");
    must(s.dispatch({ type: "history.undo", payload: { stack: "island" } }));
    expect(s.getRoot().blueprints.map((b) => b.id)).toEqual([bp]);
    must(s.dispatch({ type: "blueprint.delete", payload: { blueprint: bp } }));
    must(s.dispatch({ type: "blueprint.untrash", payload: { blueprint: bp } }));
    expect(s.getRoot().blueprints.map((b) => b.id)).toEqual([bp]);
  });
});

describe("adaya yerleştirme entegrasyonu (spatialOf: ref < 0)", () => {
  it("bitmiş yaratımın uzay tanımı yerleştirme doğrulayıcısında çözülür", () => {
    const s = store();
    const id = newCreation(s);
    add(s, id, "part.prim.block_01", [56, 0, 56]);
    add(s, id, "part.prim.block_01", [72, 0, 56]);
    expect(validatePlacement(s.getRoot(), content, { ref: `-${id}`, transform: { pos: [0, 0, 0], yaw: 0, scale: [4, 4, 4] } }).reasons[0]?.code).toBe("UNKNOWN_REF");
    must(s.dispatch({ type: "creation.finish", payload: { creation: id } }));
    const v = validatePlacement(s.getRoot(), content, { ref: `-${id}`, transform: { pos: [0, 0, 0], yaw: 0, scale: [4, 4, 4] } });
    expect(v.status).toBe("VALID");
    const air = validatePlacement(s.getRoot(), content, { ref: `-${id}`, transform: { pos: [0, 30, 0], yaw: 0, scale: [4, 4, 4] } });
    expect(air.status).toBe("FLOATING");
  });
});
