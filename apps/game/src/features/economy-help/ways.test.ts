import { describe, expect, it } from "vitest";
import { loadRepoContent } from "@minik/testkit";
import { waysFor, type WaysEnv } from "./ways";

const content = loadRepoContent();
const env = (built: string[] = []): WaysEnv => ({ content, has: (id) => built.includes(id) });

describe("waysFor: gerçek içerik", () => {
  it("ham malzeme: toplama noktası olan tanımlar", () => {
    const w = waysFor(env(["deco.nature.rock_01"]), "res.raw.stone_01");
    expect(w.length).toBeGreaterThan(0);
    expect(w.every((x) => x.kind === "gather" && !!x.ref)).toBe(true);
    // Those present on the island come first.
    expect(w[0]?.here).toBe(true);
    expect(w.length).toBeLessThanOrEqual(3);
  });

  it("işlenmiş malzeme: tarifin istasyonu ve girdileri", () => {
    const w = waysFor(env(), "res.proc.plank_01");
    const craft = w.find((x) => x.kind === "craft");
    expect(craft?.ref).toBe("bld.home.workshop_01");
    expect(craft?.inputs).toEqual(["res.raw.wood_01"]);
    expect(craft?.here).toBe(false);
  });

  it("Sikke: NPC, Pazar ve görev yolları", () => {
    const kinds = waysFor(env(), "cur.soft.sikke_01").map((x) => x.kind);
    expect(kinds).toContain("npc");
    expect(kinds).toContain("market");
    expect(kinds).toContain("daily");
  });

  it("İlham: etkinlik ve günlük görev", () => {
    const kinds = waysFor(env(), "cur.unlock.ilham_01").map((x) => x.kind);
    expect(kinds).toContain("activity");
    expect(kinds).toContain("daily");
  });

  it("bilinmeyen kimlik boş döner", () => {
    expect(waysFor(env(), "deco.prop.crate_01")).toEqual([]);
    expect(waysFor(env(), "cur.premium.inci_01")).toEqual([]);
  });
});
