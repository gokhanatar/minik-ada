import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, npc, pet, type Store } from "@minik/core";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

/**
 * İP-06 acceptance flow (core steps of the apps/game features/actors sim tick): on an island with a Café,
 * a visitor appears, a request is offered once the action counter fills, the request completes when it is
 * fulfilled and Coins arrive; the follower animal character follows along.
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const TRAVELER = "npc.visitor.traveler_01";
const SIKKE = "cur.soft.sikke_01";

const run = (s: Store, type: string, payload: unknown = {}, origin: "player" | "system" = "player") => {
  const r = s.dispatch({ type, payload }, origin);
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};

const coins = (s: Store) => {
  const r = s.getRoot();
  return r.wallet.currencies[String(r.idTable.indexOf(SIKKE))] ?? 0;
};

/** The open + offer step of the feature in the sim tick. */
function tick(s: Store): void {
  for (const id of npc.npcUnlockable(s.getRoot(), content, content.withPrefix("npc"))) run(s, "npc.unlock", { npc: id }, "system");
  if (npc.npcOfferDue(s.getRoot())) s.dispatch({ type: "npc.offerRequest", payload: { island: 0 } }, "system");
}

function cafeIsland(): Store {
  const s = newGameStore(content);
  fundStore(s, 3000);
  run(s, "progression.grantCp", { n: AS_THRESHOLDS[7]!, reason: "test" }, "system");
  run(s, "building.build", { id: "bld.community.cafe_01", pos: [0, 0, 0], yaw: 0 });
  return s;
}

describe("Kafe ziyaretçisi (İP-06 kabul)", () => {
  it("ziyaretçi gelir, resimli istek verir, karşılanınca tamamlanır: Sikke + ayrılış", () => {
    const s = cafeIsland();
    tick(s);
    expect(s.getRoot().npcs.some((e) => s.getRoot().idTable[e.defIx] === TRAVELER)).toBe(true);
    for (let i = 0; i < 12; i++) run(s, "economy.grant", { id: SIKKE, n: 1, reason: "test" }, "system");
    // Until a fulfillable "give" request arrives: offer it, otherwise "not now".
    let bubble: npc.NpcBubble | undefined;
    for (let attempt = 0; attempt < 30 && !bubble; attempt++) {
      tick(s);
      const open = npc.npcOpenRequests(s.getRoot(), content);
      const b = open.find((x) => x.npc.includes("#"));
      if (b && (b.id === "give_wood" || b.id === "give_stone")) bubble = b;
      else if (b) run(s, "npc.declineRequest", { rid: b.rid });
      for (let i = 0; i < 12; i++) run(s, "economy.grant", { id: SIKKE, n: 1, reason: "test" }, "system");
    }
    expect(bubble).toBeTruthy();
    const b = bubble!;
    expect(b.npc.startsWith(`${TRAVELER}#`)).toBe(true);
    expect(b.count).toBeGreaterThanOrEqual(1);
    expect(b.reward.coin).toBeGreaterThan(0);
    run(s, "economy.grant", { id: b.id === "give_wood" ? "res.raw.wood_01" : "res.raw.stone_01", n: 10, reason: "test" }, "system");
    expect(npc.npcOpenRequests(s.getRoot(), content).find((x) => x.rid === b.rid)!.ready).toBe(true);
    const before = coins(s);
    const r = run(s, "npc.completeRequest", { rid: b.rid, island: 0 });
    expect(r.events.some((e) => e.type === "npc.requestCompleted")).toBe(true);
    expect(coins(s)).toBe(before + b.reward.coin);
    // The visitor leaves once its request is done.
    expect(s.getRoot().npcs.some((e) => e.visit && e.request?.rid === b.rid)).toBe(false);
  });

  it("basılı tut -> şimdi değil: bedelsiz, ziyaretçi ayrılır", () => {
    const s = cafeIsland();
    tick(s);
    for (let i = 0; i < 12; i++) run(s, "economy.grant", { id: SIKKE, n: 1, reason: "test" }, "system");
    tick(s);
    const b = npc.npcOpenRequests(s.getRoot(), content)[0]!;
    const before = coins(s);
    run(s, "npc.declineRequest", { rid: b.rid });
    expect(coins(s)).toBe(before);
    expect(npc.npcOpenRequests(s.getRoot(), content)).toEqual([]);
  });
});

describe("hayvan takip", () => {
  it("peşteki hayvan karakterin (ya da kamera odağının) gerisinde durur", () => {
    const s = newGameStore(content);
    fundStore(s, 3000);
    run(s, "progression.grantCp", { n: AS_THRESHOLDS[11]!, reason: "test" }, "system");
    run(s, "building.build", { id: "bld.nature.pet_corner_01", pos: [0, 0, 0], yaw: 0 });
    for (const id of ["pet.cat.tabby_01", "pet.dog.pup_01", "pet.bird.sparrow_01"]) run(s, "reward.grant", { kind: "pet", id }, "system");
    const nav = (() => {
      const sim = npc.createNpcSim(content);
      npc.npcSimulate(s.getRoot(), sim, 1);
      return sim.nav!;
    })();
    for (const cell of [[2, 6], [-3, 1]] as const) {
      const poses = pet.petPoses(s.getRoot(), content, { player: { cell: [cell[0], cell[1]] }, nav });
      expect(poses).toHaveLength(3);
      const f = poses.find((p) => p.state === "Follow")!;
      expect(Math.max(Math.abs(f.cell[0] - cell[0]), Math.abs(f.cell[1] - cell[1]))).toBeLessThanOrEqual(4);
    }
  });
});
