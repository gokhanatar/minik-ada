import { describe, expect, it } from "vitest";
import { FontManager, type FontHandle, type FontHost, type FontsManifest } from "./fonts";

function fakeHost(opts: { hang?: string } = {}) {
  const added = new Set<string>();
  const created: string[] = [];
  const host: FontHost = {
    create(family) {
      created.push(family);
      return { family };
    },
    load: (h: FontHandle) => (h.family === opts.hang ? new Promise<void>(() => {}) : Promise.resolve()),
    add: (h) => void added.add(h.family),
    delete: (h) => void added.delete(h.family),
  };
  return { host, added, created };
}

const m = (family: string): FontsManifest => ({ families: [{ family, role: ["body"], file: `${family}.woff2` }] });

describe("FontManager (docs/45 §3.5–3.6)", () => {
  it("yalnızca seçili dilin yazı tipini yükler; CJK dil değişince bırakılır, Latin çekirdek kalır", async () => {
    const { host, added, created } = fakeHost();
    const fm = new FontManager({ host, resolveUrl: (c, f) => `/${c}/${f}` });
    expect(await fm.activate("tr", "latin", m("Nunito"))).toBe("loaded");
    expect([...added]).toEqual(["Nunito"]);
    expect(created).not.toContain("M PLUS Rounded 1c");

    expect(await fm.activate("ja", "jpan", m("M PLUS Rounded 1c"))).toBe("loaded");
    expect([...added].sort()).toEqual(["M PLUS Rounded 1c", "Nunito"]);

    expect(await fm.activate("ko", "kore", m("NanumSquareRound"))).toBe("loaded");
    expect([...added].sort()).toEqual(["NanumSquareRound", "Nunito"]);

    await fm.activate("tr", "latin", m("Nunito"));
    expect([...added]).toEqual(["Nunito"]);
    expect(fm.loadedLocales()).toEqual(["tr"]);
  });

  it("zaman aşımında sistem yazı tipine düşer ve tanılama yazar", async () => {
    const logs: string[] = [];
    const { host, added } = fakeHost({ hang: "Slow" });
    const fm = new FontManager({ host, resolveUrl: () => "/x.woff2", timeoutMs: 20, log: (_s, ev) => logs.push(ev) });
    expect(await fm.activate("zh-Hans", "hans", m("Slow"))).toBe("fallback");
    expect(added.size).toBe(0);
    expect(logs).toContain("font_timeout");
  });

  it("yazı tipi bildirimi yoksa veya ortam desteklemiyorsa sessizce geçer", async () => {
    const fm = new FontManager({ host: null, resolveUrl: () => null });
    expect(await fm.activate("tr", "latin", m("Nunito"))).toBe("none");
  });
});
