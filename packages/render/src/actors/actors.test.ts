import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { Scene } from "@babylonjs/core/scene.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { PET_TRI_CAP, TRI_CAP, type PartDef } from "@minik/character";
import { npc } from "@minik/core";
import { describe, expect, it } from "vitest";
import { boatAt, mover, stepMover, yawToward } from "./actor-motion";
import { ActorsView } from "./actors-view";
import { bubbleMesh, dotLayout, fitModel, pictogramMesh, resourceMesh, type Pictogram } from "./bubble-geo";
import { npcLook } from "./npc-look";

const defs = import.meta.glob<PartDef>("../../../content/defs/cpart/*.json", { eager: true, import: "default" });
const PARTS = Object.values(defs) as PartDef[];

describe("NPC görünümü (tohumlu varyasyon)", () => {
  it("belirleyici, zorunlu slotlar dolu, palet renkleri kullanılır", () => {
    const app = { appearanceSeed: 300117, palette: [3, 21, 40] };
    const a = npcLook(PARTS, app);
    expect(npcLook(PARTS, app).key).toBe(a.key);
    expect(a.input.parts.top).toBeTruthy();
    expect(a.input.parts.shoes).toBeTruthy();
    expect(a.input.colors?.top?.every((c) => app.palette.includes(c))).toBe(true);
    expect(a.input.detail).toBe(1);
  });

  it("ziyaretçi varyasyonu görünümü değiştirir", () => {
    const app = { appearanceSeed: 918273, palette: [14, 2, 33, 7] };
    const keys = new Set([1, 2, 3, 4, 5, 6].map((v) => npcLook(PARTS, app, v).key));
    expect(keys.size).toBeGreaterThan(3);
  });
});

describe("görünüm hareketi", () => {
  it("hedefe sabit hızla yürür, uzaktaysa ışınlanır", () => {
    const m = mover(0, 0);
    m.tx = 1;
    stepMover(m, 0.5, 1.2);
    expect(m.x).toBeCloseTo(0.6, 5);
    expect(m.moving).toBe(true);
    m.tx = 50;
    stepMover(m, 0.016, 1.2);
    expect(m.x).toBe(50);
  });

  it("yaw: model -z yönü hareket yönüne döner (aynalı kök)", () => {
    const y = yawToward(1, 0);
    // Babylon left-handed: (0,0,-1) -> (-sin, -cos)
    expect(-Math.sin(y)).toBeCloseTo(1, 6);
    expect(-Math.cos(y)).toBeCloseTo(0, 6);
  });

  it("tekne: denizden gelir, bekler, açılır, biter", () => {
    expect(boatAt(0).u).toBe(0);
    expect(boatAt(4).phase).toBe("dock");
    expect(boatAt(6).phase).toBe("out");
    expect(boatAt(20).phase).toBe("done");
  });
});

describe("istek balonu", () => {
  it("1-5 nokta, fazlası çubuk", () => {
    expect(dotLayout(3, 1)).toEqual({ mode: "dots", filled: [true, false, false] });
    expect(dotLayout(8, 4)).toEqual({ mode: "bar", fill: 0.5 });
  });

  it("tüm piktogramlar, balon ve kaynak simgeleri üretilir", () => {
    const ps: Pictogram[] = ["water", "home", "npc", "hand", "together", "camera", "sparkle", "flower", "note"];
    for (const p of ps) expect(pictogramMesh(p).indices.length).toBeGreaterThan(0);
    const b = bubbleMesh({ kind: "request", count: 2, have: 1, ready: false, pictogram: "water", reward: { coin: true, recipe: true } });
    expect(b.indices.length / 3).toBeLessThan(6000);
    expect(bubbleMesh({ kind: "story", count: 1, have: 0, ready: true, reward: { coin: false, recipe: false } }).indices.length).toBeGreaterThan(0);
    expect(resourceMesh("res.raw.wood_01")).not.toBeNull();
    expect(resourceMesh("deco.seat.bench_01")).toBeNull();
    const fitted = fitModel(resourceMesh("res.raw.stone_01")!, 0.34);
    let mx = 0;
    for (const v of fitted.positions) mx = Math.max(mx, Math.abs(v));
    expect(mx).toBeLessThanOrEqual(0.171);
  });
});

describe("ActorsView bütçesi (NullEngine)", () => {
  it("8 NPC + 3 hayvan: en çok 8 animasyonlu, 3 hayvan, üçgen ve çizim çağrısı sınırda", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const view = new ActorsView(scene, new StandardMaterial("m", scene), { terrainHeight: () => 0, modelFor: () => null, compilesPerFrame: 20 });
    const look = (i: number) => npcLook(PARTS, { appearanceSeed: 1000 + i, palette: [3, 21, 40] });
    const list = Array.from({ length: 10 }, (_, i) => ({ key: `npc.x.${i}`, look: look(i), x: i, z: 0, state: "AtPoint" as const, animated: true, sit: false }));
    view.syncNpcs(list);
    view.syncPets(
      ["cat", "dog", "bird", "cat"].map((species, i) => ({ uid: i + 1, species, colors: [], x: i, z: 2, state: "Roam" as const, flies: species === "bird", speed: 1 })),
    );
    view.setBubbles([{ key: "npc.x.0", picture: "", spec: { kind: "request", count: 1, have: 0, ready: false, reward: { coin: true, recipe: false } } }]);
    for (let i = 0; i < 5; i++) view.update(16, { x: 0, y: 10, z: -10 });
    const s = view.stats();
    expect(s.animatedNpcs).toBeLessThanOrEqual(npc.ANIMATED_MAX);
    expect(s.pets).toBe(3);
    expect(s.triangles).toBeLessThanOrEqual(10 * TRI_CAP + PET_TRI_CAP.cat + PET_TRI_CAP.dog + PET_TRI_CAP.bird + 4000);
    expect(s.drawCalls).toBeLessThanOrEqual(10 + 3 + 2);
    expect(view.hitTargets().some((t) => t.kind === "pet")).toBe(true);
    view.dispose();
    scene.dispose();
    engine.dispose();
  });
});
