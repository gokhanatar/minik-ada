import { ContentDb, type ContentPack } from "@minik/content";
import { buildContent, loadSources, validateDefs, type SourceDef } from "@minik/content/compiler";
import { AS_THRESHOLDS, conditions, createProfile, createRegistry, encodePayload, pet, quest, Store, toPersisted, type Command, type TxRecord } from "@minik/core";
import { Pet, PetState, SaveRoot } from "@minik/schema";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/**
 * The pet system with real content (docs/21): friendship path (via reaction), count interval,
 * active limit, bond and cosmetics, reward and paid pets, save, validator.
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const CAT = "pet.cat.tabby_01";
const DOG = "pet.dog.pup_01";
const BIRD = "pet.bird.sparrow_01";
const CORNER = "bld.nature.pet_corner_01";
const here = dirname(fileURLToPath(import.meta.url));
const defsDir = join(here, "..", "..", "content", "defs");

const run = (s: Store, type: string, payload: unknown = {}, origin: "player" | "system" = "player") => {
  const r = s.dispatch({ type, payload }, origin);
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};
const entry = (s: Store, id: string) => {
  const ix = s.getRoot().idTable.indexOf(id);
  return s.getRoot().pets.find((p) => p.defIx === ix);
};
/** Advances the action counter (the count interval is actions, not the clock). */
const tick = (s: Store, n: number) => {
  for (let i = 0; i < n; i++) run(s, "economy.grant", { id: "res.raw.wood_01", n: 1, reason: "test" }, "system");
};
const owned = (s: Store, id: string) => conditions.evalCondition(s.getRoot(), { type: "pet_owned", id }, content);

function cornerStore(c: ContentDb = content): Store {
  const s = newGameStore(c);
  fundStore(s, 3000);
  run(s, "progression.grantCp", { n: AS_THRESHOLDS[11]!, reason: "test" }, "system");
  run(s, "building.build", { id: CORNER, pos: [0, 0, 0], yaw: 0 });
  return s;
}

/** Befriends the cat from start to finish; returns the number of counted interactions. */
function befriendCat(s: Store): void {
  run(s, "island.placeObject", { ref: "deco.prop.crate_01", pos: [96, 0, 0], yaw: 0 });
  for (let i = 0; i < 5; i++) {
    run(s, "pet.interact", { pet: CAT, kind: "feed" });
    tick(s, 3);
  }
}

describe("hayvan içeriği", () => {
  it("1.0'ın üç türü: şemadan geçer, 3 aşamalı görünür yol, armağan <= 10, ücretsiz", () => {
    const ids = content.withPrefix("pet");
    expect(ids).toEqual([BIRD, CAT, DOG]);
    for (const id of ids) {
      const def = Pet.parse(content.get(id));
      expect(def.friendship.steps).toHaveLength(3);
      expect(def.paid).toBeUndefined();
      expect(def.unlock).toEqual({ type: "building", id: CORNER });
      const gifts = def.friendship.steps.flatMap((st) => st.objectives).filter((o) => o.type === "pet_interact").reduce((n, o) => n + o.count, 0);
      expect(gifts).toBeLessThanOrEqual(10);
      expect(def.friendship.steps[0]!.objectives[0]!.type).toBe("place");
    }
  });

  it("doğrulayıcı yol tasarım kurallarını zorlar; görev hayvan ödülü verebilir", () => {
    const sources = loadSources(defsDir);
    const cat = sources.find((x) => x.file.endsWith(`${CAT}.json`))!.data as Pet;
    const bad: SourceDef[] = [
      ...sources.filter((x) => !x.file.endsWith(`${CAT}.json`)),
      {
        file: `pet/${CAT}.json`,
        data: {
          ...cat,
          friendship: {
            steps: [
              { picture: CAT, objectives: [{ type: "pet_interact", mode: "event", id: CAT, count: 6 }] },
              { picture: CAT, objectives: [{ type: "earn", mode: "event", count: 2 }] },
              { picture: CAT, objectives: [{ type: "pet_interact", mode: "event", id: CAT, count: 6 }] },
            ],
          },
        },
      },
    ];
    const rules = validateDefs(bad).issues.map((i) => i.rule);
    expect(rules).toContain("V-H02");
    expect(rules).toContain("V-H03");

    const reward: SourceDef[] = [
      ...sources,
      {
        file: "qst/qst.explore.kitten_01.json",
        data: {
          id: "qst.explore.kitten_01", ver: 1, since: "1.0.0", pack: "core", tags: ["quest"], nameKey: "qst.explore.kitten_01.name", origin: "base",
          kind: "explore", steps: [{ id: "a", objectives: [{ type: "pet_interact", mode: "event", id: CAT, count: 1 }] }],
          rewards: [{ kind: "pet", id: DOG }], repeat: "once", optional: true, priority: 1, picture: { target: CAT, rewardIcon: DOG },
        },
      },
    ];
    expect(validateDefs(reward).issues).toEqual([]);
  });
});

describe("dostluk yolu (gerçek komutlar)", () => {
  it("Hayvan Köşesi kurulunca üç yol açılır; kap/kutu konmadan hayvan görünmez", () => {
    const s = newGameStore(content);
    expect(s.getRoot().pets).toEqual([]);
    const s2 = cornerStore();
    for (const id of [CAT, DOG, BIRD]) expect(entry(s2, id)).toMatchObject({ owned: false, friendship: { step: 0 } });
    expect(s2.dispatch({ type: "pet.interact", payload: { pet: CAT, kind: "pet" } })).toMatchObject({ ok: false, code: "not_visible" });
    expect(s.getRoot().pets).toEqual([]);
  });

  it("kedi: kutu -> toplam 5 armağan -> dost; sayım eylem sayacıyla aralıklı, sayaç geri gitmez", () => {
    const s = cornerStore();
    const r = run(s, "island.placeObject", { ref: "deco.prop.crate_01", pos: [96, 0, 0], yaw: 0 });
    expect(r.events.some((e) => e.type === "pet.pathStepCompleted" && (e.data as { pet: string }).pet === CAT)).toBe(true);
    expect(entry(s, CAT)!.friendship).toMatchObject({ step: 1, progress: [0] });

    const first = run(s, "pet.interact", { pet: CAT, kind: "feed" });
    expect(first.events.map((e) => e.type)).toContain("pet.interacted");
    expect(entry(s, CAT)!.friendship.progress).toEqual([1]);
    // Bowl full: an immediate second gift only plays a reaction and is not counted (no warning/penalty).
    const again = run(s, "pet.interact", { pet: CAT, kind: "feed" });
    expect(again.events.map((e) => e.type)).toEqual(["pet.reacted"]);
    expect(entry(s, CAT)!.friendship.progress).toEqual([1]);

    // Progress is kept even if the A1 object is removed.
    const uid = s.getRoot().islands[0]!.objects.find((o) => s.getRoot().idTable[o[1]] === "deco.prop.crate_01")![0];
    run(s, "island.removeObjects", { uids: [uid], mode: "store" });
    expect(entry(s, CAT)!.friendship.step).toBe(1);

    tick(s, 2);
    run(s, "pet.interact", { pet: CAT, kind: "feed" });
    expect(entry(s, CAT)!.friendship).toMatchObject({ step: 2, progress: [0] });
    for (let i = 0; i < 2; i++) {
      tick(s, 3);
      run(s, "pet.interact", { pet: CAT, kind: "play" });
    }
    expect(owned(s, CAT)).toBe(false);
    tick(s, 3);
    const last = run(s, "pet.interact", { pet: CAT, kind: "feed" });
    expect(last.events.map((e) => e.type)).toContain("pet.adopted");
    const cat = entry(s, CAT)!;
    expect(cat).toMatchObject({ owned: true, source: "path", mode: "follow", bond: 0 });
    expect(s.getRoot().islands[0]!.activePets).toEqual([cat.uid]);
    expect(owned(s, CAT)).toBe(true);
    expect(PetState.safeParse(cat).success).toBe(true);
    expect(SaveRoot.safeParse(s.getRoot()).success).toBe(true);
  });

  it("geri al yerleştirmeyi geri alır, dostluğu geri almaz", () => {
    const s = cornerStore();
    run(s, "island.placeObject", { ref: "deco.seat.bench_01", pos: [96, 0, 0], yaw: 0 });
    expect(entry(s, DOG)!.friendship.step).toBe(1);
    run(s, "history.undo", { stack: "island" });
    expect(s.getRoot().islands[0]!.objects.some((o) => s.getRoot().idTable[o[1]] === "deco.seat.bench_01")).toBe(false);
    expect(entry(s, DOG)!.friendship.step).toBe(1);
  });

  it("kuş yolu: ağaç -> armağan + 3 bitki durum koşulu; görev etkileşim hedefi aynı olayı sayar", () => {
    const s = cornerStore();
    run(s, "island.placeObject", { ref: "deco.plant.round_tree_01", pos: [96, 0, 0], yaw: 0 });
    for (let i = 0; i < 8; i++) {
      const r = run(s, "pet.interact", { pet: BIRD, kind: "feed" });
      // The quest system's contract: `pet.interacted {pet}`.
      const hit = r.events.find((e) => e.type === "pet.interacted")!;
      expect(quest.OBJECTIVE_EVENT_MAP.pet_interact.events).toContain(hit.type);
      expect(quest.OBJECTIVE_EVENT_MAP.pet_interact.read(hit.data as Record<string, unknown>)[0]!.key).toBe(BIRD);
      tick(s, 3);
    }
    expect(entry(s, BIRD)!.friendship).toMatchObject({ step: 2, progress: [4, 1] });
    run(s, "island.placeObject", { ref: "deco.plant.bush_01", pos: [-96, 0, 96], yaw: 0 });
    run(s, "island.placeObject", { ref: "deco.plant.flower_01", pos: [-96, 0, -96], yaw: 0 });
    expect(owned(s, BIRD)).toBe(true);
  });
});

describe("dost hayvanlar", () => {
  it("bağ puanı aralıklı ve monoton; kozmetik yuvası bağ düzeyiyle açılır", () => {
    const s = cornerStore();
    befriendCat(s);
    const uid = entry(s, CAT)!.uid!;
    expect(s.dispatch({ type: "pet.setCosmetic", payload: { uid, slot: "head", id: null } })).toMatchObject({ ok: false, code: "slot_locked" });
    expect(s.dispatch({ type: "pet.setCosmetic", payload: { uid, slot: "neck", id: "deco.prop.crate_01" } })).toMatchObject({ ok: false, code: "not_pet_cosmetic" });
    run(s, "pet.setCosmetic", { uid, slot: "neck", id: null });

    let bond = 0;
    for (let i = 0; i < 30; i++) {
      run(s, "pet.interact", { pet: CAT, kind: "pet" });
      const b = entry(s, CAT)!.bond;
      expect(b).toBeGreaterThanOrEqual(bond);
      bond = b;
      tick(s, 1);
    }
    // 30 pets, counted every 5 actions (pet + 1 filler = 2 actions/round).
    expect(bond).toBe(10);
    expect(pet.bondLevel(bond)).toBe(2);
    expect(pet.bondLevel(12)).toBe(3);
    expect(pet.bondLevel(35)).toBe(5);
  });

  it("ödül hayvanı reward.grant -> pet.adopt; ikinci teslim etkisiz; en çok 3 aktif, en çok 2 peşte", () => {
    const s = cornerStore();
    befriendCat(s);
    run(s, "reward.grant", { kind: "pet", id: DOG }, "system");
    run(s, "reward.grant", { kind: "pet", id: BIRD }, "system");
    const again = run(s, "reward.grant", { kind: "pet", id: DOG }, "system");
    expect(again.events.some((e) => e.type === "pet.adopted")).toBe(false);
    const [c, d, b] = [CAT, DOG, BIRD].map((id) => entry(s, id)!);
    expect(d!.source).toBe("reward");
    expect(s.getRoot().islands[0]!.activePets).toEqual([c!.uid, d!.uid, b!.uid]);
    expect([c!.mode, d!.mode, b!.mode]).toEqual(["follow", "roam", "roam"]);

    run(s, "pet.setActive", { uid: d!.uid, active: true, mode: "follow" });
    run(s, "pet.setActive", { uid: b!.uid, active: true, mode: "follow" });
    expect(entry(s, BIRD)!.mode).toBe("roam");

    run(s, "pet.setActive", { uid: c!.uid, active: false });
    expect(s.getRoot().islands[0]!.activePets).toEqual([d!.uid, b!.uid]);
    expect(conditions.evalCondition(s.getRoot(), { type: "pet_owned", id: CAT }, content)).toBe(true);
    run(s, "history.undo", { stack: "island" });
    expect(s.getRoot().islands[0]!.activePets).toContain(c!.uid);
    expect(entry(s, CAT)!.mode).toBe("follow");
  });

  it("ücretli hayvan: yetkiyle doğrudan gelir (yol yok); 4. hayvan aktif sınırına takılır", () => {
    const res = buildContent(defsDir, "1.0.0");
    const packs = Object.values(res.output!.packs) as ContentPack[];
    const iap = { id: "iap.pet.parrot_01", ver: 1, since: "1.1.0", pack: "pets", tags: ["iap"], nameKey: "iap.pet.parrot_01.name", origin: "paid", productId: "iap.pet.parrot_01", type: "non_consumable", section: "cosmetic", grants: [], giftCopies: 0, priceTier: "K3", parentGate: true, familyShareable: true, refundPolicy: "keep_placed" };
    const parrot = { ...(content.get(BIRD) as object), id: "pet.bird.parrot_01", nameKey: "pet.bird.parrot_01.name", origin: "paid", paid: iap.id, friendship: { steps: [] } };
    delete (parrot as { unlock?: unknown }).unlock;
    expect(Pet.safeParse(parrot).success).toBe(true);
    const c2 = new ContentDb([...packs, { contentVersion: "1.0.0", defs: [iap, parrot] } as unknown as ContentPack]);

    const s = cornerStore(c2);
    expect(s.dispatch({ type: "pet.adopt", payload: { pet: "pet.bird.parrot_01", source: "paid" } })).toMatchObject({ ok: false, code: "not_entitled" });
    expect(s.dispatch({ type: "reward.grant", payload: { kind: "pet", id: "pet.bird.parrot_01" } }, "system")).toMatchObject({ ok: false, code: "paid_pet" });
    befriendCat(s);
    run(s, "reward.grant", { kind: "pet", id: DOG }, "system");
    run(s, "reward.grant", { kind: "pet", id: BIRD }, "system");
    const grant: Command = { type: "wallet.grantEntitlement", payload: { id: iap.id, source: "store", store: "fake", txIdHash: "ab12", at: 1_790_000_000_000, via: "purchase", price: 4999, currency: "TRY" } };
    const r = s.dispatch(grant, "system");
    expect(r.ok).toBe(true);
    const parrotEntry = s.getRoot().pets.find((p) => s.getRoot().idTable[p.defIx] === "pet.bird.parrot_01")!;
    expect(parrotEntry).toMatchObject({ owned: true, source: "paid" });
    // Active limit full: it arrives resting; it cannot become active until one is moved to the corner.
    expect(s.getRoot().islands[0]!.activePets).toHaveLength(3);
    expect(s.getRoot().islands[0]!.activePets).not.toContain(parrotEntry.uid);
    expect(s.dispatch({ type: "pet.setActive", payload: { uid: parrotEntry.uid!, active: true } })).toMatchObject({ ok: false, code: "active_full" });
    run(s, "pet.setActive", { uid: entry(s, DOG)!.uid!, active: false });
    run(s, "pet.setActive", { uid: parrotEntry.uid!, active: true });
    expect(s.getRoot().islands[0]!.activePets).toContain(parrotEntry.uid);
  });
});

describe("kayıt ve yeniden oynatma", () => {
  it("günlükten yeniden oynatma aynı kökü üretir; bakım yapılmadan hiçbir sayaç azalmaz", () => {
    const records: TxRecord[] = [];
    const s = cornerStore();
    const s0 = s.getRoot();
    s.onCommit((r) => records.push(r));
    befriendCat(s);
    const before = entry(s, CAT)!;
    tick(s, 50);
    expect(entry(s, CAT)).toEqual(before);

    const replay = new Store(createRegistry(), s0, { dev: true, content });
    for (const rec of records) expect(replay.replay(rec).ok, `seq ${rec.seq}`).toBe(true);
    const bytes = (r: SaveRoot) => Array.from(encodePayload({ ...toPersisted(r), undo: [] })).join(",");
    expect(bytes(replay.getRoot())).toBe(bytes(s.getRoot()));
    const fresh = createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1, seed: 1, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
    expect(SaveRoot.safeParse({ ...fresh, pets: [{ defIx: 0, owned: true, friendship: { step: 3, progress: [] }, bond: 1, accessories: { neck: 2 }, colors: [1] }] }).success).toBe(true);
    expect(SaveRoot.safeParse({ ...fresh, pets: [{ defIx: 0, owned: true, hunger: 3 }] }).success).toBe(false);
  });
});
