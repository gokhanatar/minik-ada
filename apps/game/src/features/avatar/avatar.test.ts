import { createProfile, type ContentLookup } from "@minik/core";
import type { IslandObjectTuple, SaveRoot } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { AUTONOMY_MS, AvatarBrain, GATHER_MS, pickWeighted, type BrainEvent, type Seat } from "./brain";
import { groundHit } from "./ground";
import { AvatarNav, cellOfM } from "./nav";
import { gatherCheck, iconIdOf, playerPoints } from "./points";

const BENCH = "deco.seat.bench_01";
const TREE = "deco.plant.round_tree_01";

const spatial = (w: number, extra: object = {}) => ({
  footprint: { w, d: 1, origin: [-8 * w, -8] },
  collision: [{ min: [-4, 0, -4], size: [8, 8, 8] }],
  visualBounds: { min: [-4, 0, -4], size: [8, 8, 8] },
  height: 8,
  placementRule: "ground",
  layer: 2,
  rotation: { step: 15, axes: "yaw" },
  scaleClass: "FIXED",
  overlapClass: "deco",
  sockets: [],
  cost: 2,
  ...extra,
});

const DEFS: Record<string, unknown> = {
  [BENCH]: {
    id: BENCH,
    kind: "decoration",
    spatial: spatial(2, { interactionPoints: [{ id: "p0", kind: "sit", pos: [-5, 7, 0], yaw: 0, animKey: "sit", for: ["player"] }, { id: "n0", kind: "sit", pos: [5, 7, 0], yaw: 0, animKey: "sit", for: ["npc"] }] }),
  },
  [TREE]: { id: TREE, kind: "decoration", spatial: spatial(1), gather: { res: "res.raw.wood_01", yield: 1, max: 4, regen: 6 } },
  "res.raw.wood_01": { id: "res.raw.wood_01", caps: [30] },
};
const content: ContentLookup = { get: <T,>(id: string) => DEFS[id] as T | undefined, rule: () => undefined };

function fresh(): SaveRoot {
  return createProfile({ playerId: "p", deviceId: "d", createdAt: 0, seed: 1, contentVersion: "t", appBuild: 1, manifestHash: "" });
}

/** Adds objects (writes IDs to idTable). Position in U relative to the cell center. */
function withObjects(root: SaveRoot, objs: Array<[uid: number, ref: string, cx: number, cz: number, yaw?: number]>): SaveRoot {
  const idTable = [...root.idTable];
  const tuples: IslandObjectTuple[] = objs.map(([uid, ref, cx, cz, yaw]) => {
    let ix = idTable.indexOf(ref);
    if (ix < 0) ix = idTable.push(ref) - 1;
    const w = ref === BENCH ? 2 : 1;
    return [uid, ix, cx * 16 + (w === 2 ? 16 : 8), 0, cz * 16 + 8, yaw ?? 0, 0, 4, 4, 4, 0, 0, 0, 0];
  });
  const island = { ...root.islands[0]!, objects: tuples };
  return { ...root, idTable, islands: [island, ...root.islands.slice(1)] };
}

describe("avatar nav", () => {
  it("ilk profilde dokunulan noktaya tam olarak gider", () => {
    const nav = new AvatarNav(fresh(), content);
    const r = nav.route({ x: 0.5, z: 0.5 }, { x: 5.3, z: -6.2 })!;
    expect(r.partial).toBe(false);
    expect(r.points.at(-1)).toEqual({ x: 5.3, z: -6.2 });
  });

  it("denize (açılmamış parsel) girmez: en yakın erişilebilir hücrede durur", () => {
    const nav = new AvatarNav(fresh(), content);
    const r = nav.route({ x: 0.5, z: 0.5 }, { x: 20.5, z: 0.5 })!;
    expect(r.partial).toBe(true);
    const end = r.points.at(-1)!;
    expect(nav.walkable(cellOfM(end.x, end.z))).toBe(true);
    expect(end.x).toBeLessThan(8);
  });

  it("katı nesnenin hücresine girmez, etrafından dolaşır", () => {
    // Wall: column x = 2 along z = -8..6 (z = 7 open).
    const objs: Array<[number, string, number, number]> = [];
    for (let z = -8; z <= 6; z++) objs.push([100 + z + 8, TREE, 2, z]);
    const root = withObjects(fresh(), objs);
    const nav = new AvatarNav(root, content);
    expect(nav.walkable([2, 0])).toBe(false);
    const r = nav.route({ x: 0.5, z: 0.5 }, { x: 4.5, z: 0.5 })!;
    expect(r.partial).toBe(false);
    // Every sample between waypoints is on a walkable cell.
    let prev = { x: 0.5, z: 0.5 };
    for (const p of r.points) {
      for (let k = 0; k <= 20; k++) {
        const x = prev.x + ((p.x - prev.x) * k) / 20;
        const z = prev.z + ((p.z - prev.z) * k) / 20;
        expect(nav.walkable(cellOfM(x, z))).toBe(true);
      }
      prev = p;
    }
    expect(r.points.some((p) => p.z > 6.9)).toBe(true);
  });

  it("nesnenin yaklaşma hücreleri ayak izi dışında ve erişilebilir", () => {
    const root = withObjects(fresh(), [[1, TREE, 3, 3]]);
    const nav = new AvatarNav(root, content);
    const cells = nav.approachCells({ x: 0.5, z: 0.5 }, [[3, 3]]);
    expect(cells.length).toBe(8);
    expect(cells.every((c) => !(c[0] === 3 && c[1] === 3) && nav.walkable(c))).toBe(true);
    // Nearest (diagonal 2,2), then the orthogonal neighbors.
    expect(cells[0]).toEqual([2, 2]);
    expect(cells.slice(1, 3).sort()).toEqual([[2, 3], [3, 2]]);
  });
});

describe("avatar points", () => {
  it("yalnızca oyuncu noktaları, nesne dönüşüyle dünyaya çevrilir", () => {
    const root = withObjects(fresh(), [[1, BENCH, 0, 0, 90]]);
    const pts = playerPoints(root, content);
    expect(pts.map((p) => p.id)).toEqual(["p0"]);
    const p = pts[0]!;
    // Pivot (1, 0.5) m; local (-5, 0) U, yaw 90: x' = x cos + z sin = 0, z' = z cos - x sin = 5 U.
    expect(p.x).toBeCloseTo(1, 5);
    expect(p.z).toBeCloseTo(0.5 + 5 / 16, 5);
    expect(p.y).toBeCloseTo(7 / 16, 5);
    expect(p.fx).toBeCloseTo(1, 5);
    expect(p.fz).toBeCloseTo(0, 5);
  });

  it("toplama ön denetimi: şarj yoksa boş, varsa tamam, depo doluysa dolu", () => {
    let root = withObjects(fresh(), [[7, TREE, 3, 3]]);
    expect(gatherCheck(root, content, 7)).toMatchObject({ ok: false, why: "empty" });
    root = { ...root, inventory: { ...root.inventory, nodes: { "7": 2 } } };
    expect(gatherCheck(root, content, 7)).toEqual({ ok: true, res: "res.raw.wood_01" });
    const idTable = [...root.idTable, "res.raw.wood_01"];
    root = { ...root, idTable, inventory: { ...root.inventory, materials: { [String(idTable.length - 1)]: 30 } } };
    expect(gatherCheck(root, content, 7)).toMatchObject({ ok: false, why: "storage_full" });
    expect(gatherCheck(root, content, 999)).toMatchObject({ ok: false, why: "not_a_node" });
  });

  it("ikon kimliği", () => {
    expect(iconIdOf("res.raw.wood_01")).toBe("res.wood");
    expect(iconIdOf("cur.unlock.ilham_01")).toBe("cur.ilham");
  });
});

describe("avatar brain", () => {
  const run = (b: AvatarBrain, ms: number, step = 16): BrainEvent[] => {
    const out: BrainEvent[] = [];
    for (let t = 0; t < ms; t += step) out.push(...b.update(step));
    return out;
  };

  it("yolu 1,5 m/sn ile izler, kısa yolda koşmaz", () => {
    const b = new AvatarBrain({ x: 0, z: 0 });
    b.go([{ x: 3, z: 0 }], { kind: "walk" }, 3);
    expect(b.running).toBe(false);
    run(b, 1000);
    expect(b.x).toBeCloseTo(1.5, 1);
    run(b, 1100);
    expect(b.phase).toBe("idle");
    expect(b.x).toBe(3);
    expect(b.fx).toBeCloseTo(1);
  });

  it("8 m'den uzun yolda koşar", () => {
    const b = new AvatarBrain({ x: 0, z: 0 });
    b.go([{ x: 10, z: 0 }], { kind: "walk" }, 10);
    expect(b.running).toBe(true);
  });

  it("toplama: varışta 3 vuruş, sonra gatherDone; şarjsızda başlamaz", () => {
    const b = new AvatarBrain({ x: 0, z: 0 });
    const ev = b.go([{ x: 1, z: 0 }], { kind: "gather", uid: 5, face: { x: 1, z: 1 }, can: true }, 1);
    expect(ev).toEqual([]);
    const a = run(b, 700);
    expect(a).toContainEqual({ type: "gatherStart", uid: 5, can: true });
    expect(b.phase).toBe("gather");
    expect(b.fz).toBeCloseTo(1);
    const d = run(b, GATHER_MS + 50);
    expect(d).toContainEqual({ type: "gatherDone", uid: 5, can: true });
    expect(b.phase).toBe("idle");

    const e = new AvatarBrain({ x: 0, z: 0 });
    const ev2 = e.go([], { kind: "gather", uid: 5, face: { x: 1, z: 0 }, can: false }, 0);
    expect(ev2).toEqual([]);
    expect(e.phase).toBe("idle");
  });

  const seat: Seat = { uid: 9, point: "p0", x: 2, y: 0.4, z: 2, fx: 0, fz: 1, seated: true };

  it("etkinlik: noktaya oturur, bitince ödüllü activityEnd, kalkınca yaklaşma noktasına döner", () => {
    const b = new AvatarBrain({ x: 0, z: 0 });
    b.go([{ x: 2, z: 1 }], { kind: "activity", seat, auto: false }, 2.3);
    const s = run(b, 2000);
    expect(s.some((e) => e.type === "activityStart")).toBe(true);
    expect([b.x, b.z]).toEqual([2, 2]);
    const end = run(b, 3100);
    expect(end).toContainEqual({ type: "activityEnd", seat, auto: false, rewarded: true });
    expect([b.x, b.z]).toEqual([2, 1]);
  });

  it("dokunuş etkinliği keser, ödül yine verilir; otonom etkinlik ödülsüz", () => {
    const b = new AvatarBrain({ x: 2, z: 1 });
    b.go([], { kind: "activity", seat, auto: false }, 0);
    const ev = b.go([{ x: 0, z: 0 }], { kind: "walk" }, 2);
    expect(ev).toContainEqual({ type: "activityEnd", seat, auto: false, rewarded: true });
    const c = new AvatarBrain({ x: 2, z: 1 });
    c.go([], { kind: "activity", seat, auto: true }, 0);
    expect(c.stop()).toContainEqual({ type: "activityEnd", seat, auto: true, rewarded: false });
  });

  it("nesne kalkınca abort ödülsüz keser", () => {
    const b = new AvatarBrain({ x: 2, z: 1 });
    b.go([], { kind: "activity", seat, auto: false }, 0);
    b.abort();
    expect(b.phase).toBe("idle");
    expect(run(b, 100).some((e) => e.type === "activityEnd")).toBe(false);
  });

  it("6 sn komutsuz kalınca otonom olay; dokunuş sayacı sıfırlar", () => {
    const b = new AvatarBrain({ x: 0, z: 0 });
    expect(run(b, AUTONOMY_MS - 100)).toEqual([]);
    b.poke();
    expect(run(b, AUTONOMY_MS - 100)).toEqual([]);
    expect(run(b, 200)).toEqual([{ type: "autonomy" }]);
    b.autonomy = false;
    expect(run(b, AUTONOMY_MS * 2)).toEqual([]);
  });

  it("ağırlıklı seçim yakını yeğler, boşta -1", () => {
    expect(pickWeighted([], 0.5)).toBe(-1);
    expect(pickWeighted([0, 9], 0.85)).toBe(0);
    expect(pickWeighted([0, 9], 0.95)).toBe(1);
  });
});

describe("ground hit", () => {
  it("düz zeminde y = 0 düzlemi, basamakta basamağın üstü", () => {
    const ray = { o: { x: 0, y: 10, z: 0 }, d: { x: 0.6, y: -0.8, z: 0 } };
    expect(groundHit(ray, () => 0)).toEqual({ x: 7.5, z: 0 });
    const g = groundHit(ray, (x) => (x > 6 ? 2 : 0))!;
    expect(g.x).toBeCloseTo(6, 5);
    expect(groundHit({ o: { x: 0, y: 10, z: 0 }, d: { x: 1, y: 0, z: 0 } }, () => 0)).toBeNull();
  });
});
