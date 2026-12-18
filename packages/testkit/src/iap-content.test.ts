import { validateDefs } from "@minik/content/compiler";
import type { Purchase } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { loadRepoContent } from "./content-fixture";

/** Product catalog content (docs/25 §3.3, §3.4, §4) and the validator product rules (V-M*). */

const CATALOG: Record<string, string> = {
  "iap.pack.founder_01": "K6",
  "iap.deco.garden_party_01": "K4",
  "iap.deco.seaside_01": "K4",
  "iap.deco.evening_lights_01": "K4",
  "iap.outfit.explorer_01": "K2",
  "iap.outfit.gardener_01": "K2",
  "iap.outfit.starry_01": "K2",
  "iap.skin.pastel_town_01": "K3",
  "iap.skin.wood_cabin_01": "K3",
  "iap.parts.arches_01": "K3",
};

const base = (id: string) => ({ id, ver: 1, since: "1.0.0", pack: "core", tags: ["iap"], nameKey: `item.${id}.name`, origin: "paid" });
const product = (id: string, over: Record<string, unknown> = {}) => ({
  file: `${id}.json`,
  data: { ...base(id), productId: id, type: "non_consumable", section: "decor", grants: [], giftCopies: 2, priceTier: "K4", parentGate: true, familyShareable: true, refundPolicy: "keep_placed", ...over },
});

describe("1.0 ürün kataloğu", () => {
  it("10 tüketilmeyen ürün, kimlik = mağaza ürün kimliği, kademeler docs/25 ile aynı", () => {
    const db = loadRepoContent();
    for (const [id, tier] of Object.entries(CATALOG)) {
      const p = db.get<Purchase>(id);
      expect(p, id).toBeDefined();
      expect(p).toMatchObject({ productId: id, type: "non_consumable", priceTier: tier, parentGate: true, origin: "paid", refundPolicy: "keep_placed" });
    }
    expect(db.get<Purchase>("iap.pack.founder_01")?.oneTime).toBe(true);
  });
});

describe("ürün doğrulayıcı kuralları", () => {
  const rulesOf = (defs: { file: string; data: unknown }[]) => validateDefs(defs).issues.map((i) => i.rule);

  it("geçerli ürün temiz", () => {
    expect(rulesOf([product("iap.deco.test_01")])).toEqual([]);
  });

  it("tüketilen ürün, bilinmeyen kademe, parasal ödül şemada reddedilir", () => {
    expect(rulesOf([product("iap.inci.small_01", { type: "consumable" })])).toContain("V-S04");
    expect(rulesOf([product("iap.deco.test_01", { priceTier: "K9" })])).toContain("V-S04");
    expect(rulesOf([product("iap.deco.test_01", { grants: [{ kind: "currency", id: "cur.premium.inci_01", n: 80 }] })])).toContain("V-S04");
    expect(rulesOf([product("iap.deco.test_01", { grants: [{ kind: "cp", n: 5 }] })])).toContain("V-S04");
    expect(rulesOf([product("iap.deco.test_01", { parentGate: false })])).toContain("V-S04");
  });

  it("kimlik eşleşmesi, ayrılmış kademe, origin, hediye ve tek seferlik kuralları", () => {
    expect(rulesOf([product("iap.deco.test_01", { productId: "iap.deco.other_01" })])).toContain("V-M01");
    expect(rulesOf([product("iap.deco.test_01", { priceTier: "K7" })])).toContain("V-M02");
    expect(rulesOf([product("iap.deco.test_01", { origin: "base" })])).toContain("V-M03");
    expect(rulesOf([product("iap.outfit.test_01", { section: "outfit", giftCopies: 2 })])).toContain("V-M04");
    expect(rulesOf([product("iap.deco.test_01", { oneTime: true })])).toContain("V-M04");
  });

  it("atıflar çözülmeli, ücretsiz içerik satılamaz, örtüşme yok, 1.0'da en çok 10 ürün", () => {
    expect(rulesOf([product("iap.deco.test_01", { grants: [{ kind: "recipe", id: "rcp.deco.missing_01" }] })])).toEqual(expect.arrayContaining(["V-R01"]));
    const free = { file: "cur.soft.sikke_01.json", data: { ...base("cur.soft.sikke_01"), origin: "base", role: "soft", module: "wallet", purchasable: false, hudVisible: "always" } };
    expect(rulesOf([free, product("iap.deco.test_01", { grants: [{ kind: "item", id: "cur.soft.sikke_01" }] })])).toContain("V-M05");
    const paid = { file: "cur.event.token_01.json", data: { ...base("cur.event.token_01"), role: "event", module: "wallet", purchasable: false, hudVisible: "always" } };
    const g = { grants: [{ kind: "item", id: "cur.event.token_01" }] };
    expect(rulesOf([paid, product("iap.deco.one_01", g), product("iap.deco.two_01", g)])).toContain("V-M06");
    const many = Array.from({ length: 11 }, (_, i) => product(`iap.deco.p${String.fromCharCode(97 + i)}_01`));
    expect(rulesOf(many)).toContain("V-M07");
  });
});
