import { decodePlanFile } from "@minik/core";
import { creationFixture } from "@minik/testkit";
import { beforeAll, describe, expect, it } from "vitest";
import { planFileOf, planShelf } from "./plan-shelf";

/** Publishing candidates and blueprint file: a blueprint saved from a real creation. */
let fx: ReturnType<typeof creationFixture>;
beforeAll(() => {
  fx = creationFixture({ copies: 0 });
  const r = fx.store.dispatch({ type: "blueprint.save", payload: { creation: fx.creation } });
  if (!r.ok) throw new Error(r.code);
}, 120_000);

describe("plan rafı ve yayın dosyası (B4)", () => {
  it("aday: parça sayısı, yerel küçük resim ref'i (-<yaratım>), taslak bayrağı; ad yalnızca yerel ad", () => {
    const shelf = planShelf(fx.store.getRoot());
    expect(shelf).toHaveLength(1);
    expect(shelf[0]).toMatchObject({ parts: 4, thumbRef: `-${fx.creation}`, draft: false, name: null });
  });

  it("yaratım silinmişse küçük resim ref'i yok (yedek resim); içe aktarılan planın da yaratımı yoktur", () => {
    const root = fx.store.getRoot();
    const gone = { ...root, creations: [] };
    expect(planShelf(gone)[0]!.thumbRef).toBeNull();
    const imported = { ...root, blueprints: root.blueprints.map((b) => ({ ...b, origin: { kind: "import" as const, importedAtPlayMs: 1 } })) };
    expect(planShelf(imported)[0]!.thumbRef).toBeNull();
  });

  it("dosya: geçerli zarf; ad istenmezse gövdeden çıkarılır (yalnız amblem), parça/grafik aynı; taslak ve bilinmeyen plan null", () => {
    const root = fx.store.getRoot();
    const id = root.blueprints[0]!.id;
    const named = { ...root, blueprints: root.blueprints.map((b) => ({ ...b, body: [b.body[0], b.body[1], "Mavi Kule", b.body[3], b.body[4], b.body[5], b.body[6], b.body[7], b.body[8], b.body[9]] as typeof b.body })) };
    const withName = decodePlanFile(planFileOf(named, id, true)!);
    const without = decodePlanFile(planFileOf(named, id, false)!);
    if (!withName.ok || !without.ok) throw new Error("plan çözülemedi");
    expect(withName.body[2]).toBe("Mavi Kule");
    expect(without.body[2]).toBeNull();
    expect(without.body[5]).toEqual(withName.body[5]);
    expect(planFileOf(root, 9999, true)).toBeNull();
    const draft = { ...root, blueprints: root.blueprints.map((b) => ({ ...b, draft: true })) };
    expect(planFileOf(draft, id, true)).toBeNull();
    expect(planShelf(draft)[0]!.draft).toBe(true);
  });

  it("zarf kimlik/zaman damgası taşımaz (SHR-C03): oyuncu ve cihaz kimliği baytlarda yok", () => {
    const root = fx.store.getRoot();
    const bytes = planFileOf(root, root.blueprints[0]!.id, true)!;
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text).not.toContain(root.meta.playerId);
    expect(text).not.toContain(root.meta.deviceId);
    expect(bytes.length).toBeLessThan(64 * 1024);
  });
});
