import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, pet, type Store } from "@minik/core";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

/** Pet view position (docs/21 §3.5): pure, deterministic, never writes to persistent state. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const run = (s: Store, type: string, payload: unknown = {}, origin: "player" | "system" = "player") => {
  const r = s.dispatch({ type, payload }, origin);
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};

function threePets(): Store {
  const s = newGameStore(content);
  fundStore(s, 3000);
  run(s, "progression.grantCp", { n: AS_THRESHOLDS[11]!, reason: "test" }, "system");
  run(s, "building.build", { id: "bld.nature.pet_corner_01", pos: [0, 0, 0], yaw: 0 });
  run(s, "island.placeObject", { ref: "deco.prop.crate_01", pos: [96, 0, 0], yaw: 0 });
  run(s, "island.placeObject", { ref: "deco.plant.round_tree_01", pos: [-96, 0, 0], yaw: 0 });
  for (const id of ["pet.cat.tabby_01", "pet.dog.pup_01", "pet.bird.sparrow_01"]) run(s, "reward.grant", { kind: "pet", id }, "system");
  return s;
}

describe("hayvan sim", () => {
  it("aktif hayvan yoksa boş; takip eden hayvan karakterin gerisinde, serbestler ev çevresinde", () => {
    expect(pet.petPoses(newGameStore(content).getRoot(), content)).toEqual([]);
    const s = threePets();
    const root = s.getRoot();
    const player = { cell: [2, 6] as [number, number], facing: 2 as const };
    const a = pet.petPoses(root, content, { player });
    expect(a.map((x) => x.pet)).toEqual(["pet.cat.tabby_01", "pet.dog.pup_01", "pet.bird.sparrow_01"]);
    const cat = a[0]!;
    expect(cat.state).toBe("Follow");
    expect(Math.max(Math.abs(cat.cell[0] - 2), Math.abs(cat.cell[1] - 6))).toBeLessThanOrEqual(4);
    for (const x of a.slice(1)) expect(["Roam", "Interact"]).toContain(x.state);
    // Deterministic and pure: same input same result, the root does not change.
    expect(pet.petPoses(root, content, { player })).toEqual(a);
    expect(s.getRoot()).toBe(root);
  });

  it("kuş peşteyken omza konar; gece serbest hayvanlar uyur", () => {
    const s = threePets();
    const bird = s.getRoot().pets.find((p) => s.getRoot().idTable[p.defIx] === "pet.bird.sparrow_01")!;
    const cat = s.getRoot().pets.find((p) => s.getRoot().idTable[p.defIx] === "pet.cat.tabby_01")!;
    run(s, "pet.setActive", { uid: cat.uid!, active: true, mode: "roam" });
    run(s, "pet.setActive", { uid: bird.uid!, active: true, mode: "follow" });
    const player = { cell: [3, 3] as [number, number] };
    const b = pet.petPoses(s.getRoot(), content, { player }).find((x) => x.uid === bird.uid)!;
    expect(b).toMatchObject({ state: "Follow", onShoulder: true, cell: [3, 3] });

    const root = s.getRoot();
    const night = { ...root, meta: { ...root.meta, clock: { ...root.meta.clock, phaseOverride: "night" as const } } };
    const poses = pet.petPoses(night, content, { player });
    expect(poses.find((x) => x.uid === cat.uid)!.state).toBe("Sleep");
    expect(poses.find((x) => x.uid === bird.uid)!.state).toBe("Follow");
  });

  it("dostluk yolunun 1. aşamasını geçen yabancı hayvan adada görünür (negatif uid), sevilince yol ilerler", () => {
    const s = newGameStore(content);
    fundStore(s, 3000);
    run(s, "progression.grantCp", { n: AS_THRESHOLDS[11]!, reason: "test" }, "system");
    run(s, "building.build", { id: "bld.nature.pet_corner_01", pos: [0, 0, 0], yaw: 0 });
    // A stranger is not visible before its path starts.
    expect(pet.petPoses(s.getRoot(), content)).toEqual([]);
    run(s, "island.placeObject", { ref: "deco.prop.crate_01", pos: [96, 0, 0], yaw: 0 });
    const poses = pet.petPoses(s.getRoot(), content);
    const cat = poses.find((p) => p.pet === "pet.cat.tabby_01");
    expect(cat).toBeDefined();
    expect(cat!.uid).toBeLessThan(0);
    const ix = s.getRoot().idTable.indexOf("pet.cat.tabby_01");
    expect(pet.strangerDefIx(cat!.uid)).toBe(ix);
    expect(pet.strangerUid(ix)).toBe(cat!.uid);
    // Tapping a visible stranger (pet.interact) is valid.
    expect(s.dispatch({ type: "pet.interact", payload: { pet: "pet.cat.tabby_01", kind: "pet" } }).ok).toBe(true);
  });
});
