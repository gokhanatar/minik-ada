import { describe, expect, it } from "vitest";
import { outputSize } from "../photo/ratio";
import { cardLayout, fitText, frameDef, insideRect, nameVisible, overlaps, PHOTO_FRAMES, safeArea, type CardInput, type NameInfo } from "./layout";
import { CARD_TEMPLATES, cardKeys, cardTemplate } from "./templates";

const island: NameInfo = { text: "Deniz Kabuğu", status: "local_ok", emblem: [1, 2, 3] };
const creation: NameInfo = { text: "Kule", status: "approved", emblem: [4, 5, 6] };

function input(tid: string | null, ratio: CardInput["ratio"], o: Partial<CardInput> = {}): CardInput {
  return {
    template: tid ? cardTemplate(tid)! : null,
    ratio,
    size: outputSize(ratio),
    names: { islandName: island, creationName: creation },
    childMode: false,
    watermark: true,
    frame: null,
    emblem: [7, 8, 9],
    ...o,
  };
}

describe("kart şablonları (docs/30 §3.3)", () => {
  it("kimlik biçimi, oranlar ve yalnızca anahtar metinler", () => {
    for (const t of CARD_TEMPLATES) {
      expect(t.id).toMatch(/^share\.card\.[a-z_]+_\d{2}$/);
      expect(t.ratios.length).toBeGreaterThan(0);
    }
    expect(cardKeys()).toContain("share.watermark.name");
    expect(cardKeys().every((k) => /^share\.[a-z0-9_.]+$/.test(k))).toBe(true);
  });

  it("her şablon x oran: önemli öğeler güvenli alanda, yazı filigranla çakışmaz", () => {
    for (const t of CARD_TEMPLATES) {
      for (const r of t.ratios) {
        const L = cardLayout(input(t.id, r));
        const wm = L.layers.find((l) => l.type === "watermark");
        expect(wm, `${t.id} ${r}`).toBeDefined();
        for (const l of L.layers) {
          if (l.type === "photo" || l.type === "frame") continue;
          expect(insideRect(l.rect, L.safe), `${t.id} ${r} ${l.type}`).toBe(true);
          if (wm && l.type !== "watermark" && l.type !== "band") expect(overlaps(l.rect, wm.rect), `${t.id} ${r} ${l.type}`).toBe(false);
        }
      }
    }
  });

  it("güvenli alan: %6 kenar; 9:16'da üst %12, alt %18", () => {
    expect(safeArea({ w: 1080, h: 1920 }, "9:16")).toEqual({ x: 65, y: 230, w: 950, h: 1920 - 230 - 346 });
    expect(safeArea({ w: 1080, h: 1080 }, "1:1")).toEqual({ x: 65, y: 65, w: 950, h: 950 });
  });

  it("filigran: kısa kenarın %9'u, %85 opaklık, sağ alt; kapatılınca yok", () => {
    const L = cardLayout(input("share.card.zone_01", "16:9"));
    const wm = L.layers.find((l) => l.type === "watermark")!;
    expect(wm.rect.w).toBe(Math.round(0.09 * 1080));
    expect(wm.type === "watermark" && wm.opacity).toBe(0.85);
    expect(wm.rect.x + wm.rect.w).toBe(L.safe.x + L.safe.w);
    expect(cardLayout(input("share.card.zone_01", "16:9", { watermark: false })).layers.some((l) => l.type === "watermark")).toBe(false);
  });

  it("ad: uygun durumda yazı (ICU kalıbı), Çocuk Modu ya da uygunsuz durumda amblem", () => {
    const text = cardLayout(input("share.card.island_welcome_01", "9:16"));
    const name = text.layers.find((l) => l.type === "text" && l.key === "share.card.name");
    expect(name && name.type === "text" && name.vars).toEqual({ name: "Deniz Kabuğu" });
    const child = cardLayout(input("share.card.island_welcome_01", "9:16", { childMode: true }));
    expect(child.layers.some((l) => l.type === "text" && l.key === "share.card.name")).toBe(false);
    expect(child.layers.some((l) => l.type === "emblem")).toBe(true);
    for (const status of ["local_blocked", "pending", "rejected", "hidden"] as const) expect(nameVisible({ ...island, status }, false)).toBe(false);
    expect(nameVisible({ ...island, text: "x".repeat(25) }, false)).toBe(false);
    expect(nameVisible(island, false)).toBe(true);
    expect(nameVisible(undefined, false)).toBe(false);
  });

  it("Çocuk Modunda hiçbir kartta serbest metin yok (katman ağacından)", () => {
    for (const t of CARD_TEMPLATES) {
      for (const r of t.ratios) {
        const L = cardLayout(input(t.id, r, { childMode: true }));
        expect(L.layers.filter((l) => l.type === "text" && l.vars).length, `${t.id} ${r}`).toBe(0);
      }
    }
  });

  it("yazısız şablon: amblem var, metin yok; yalın foto: yalnız foto + filigran", () => {
    const e = cardLayout(input("share.card.emblem_only_01", "1:1"));
    expect(e.layers.map((l) => l.type)).toEqual(["photo", "emblem", "watermark"]);
    const p = cardLayout(input(null, "4:5"));
    expect(p.layers.map((l) => l.type)).toEqual(["photo", "watermark"]);
  });

  it("çerçeve kadrajı küçültür; foto çerçevenin iç dikdörtgeninde", () => {
    expect(PHOTO_FRAMES).toHaveLength(3);
    const L = cardLayout(input(null, "1:1", { frame: frameDef("photo.frame.instant_01") }));
    const f = L.layers[0]!;
    const ph = L.layers[1]!;
    expect(f.type).toBe("frame");
    expect(ph.type).toBe("photo");
    if (f.type === "frame") {
      expect(ph.rect).toEqual(f.inner);
      expect(f.inner.h).toBeLessThan(1080);
      expect(f.inner.y + f.inner.h).toBe(1080 - Math.round(0.2 * 1080));
    }
    expect(frameDef(null)).toBeNull();
  });
});

describe("yazı sığdırma (docs/30 §3.3 kural 5)", () => {
  const mono = (s: string, px: number) => s.length * px * 0.6;

  it("sığan yazı tek satır, özgün boyut", () => {
    expect(fitText(mono, "Ben yaptım", 1000, 100, 2, 60, 36)).toEqual({ lines: ["Ben yaptım"], px: 60, overflow: false });
  });

  it("uzun yazı en çok 2 satıra kayar ve küçülür; hâlâ sığmazsa taşma bildirilir", () => {
    const f = fitText(mono, "bir iki üç dört beş altı yedi", 300, 200, 2, 60, 30);
    expect(f.lines.length).toBeLessThanOrEqual(2);
    expect(f.px).toBeLessThan(60);
    expect(f.overflow).toBe(false);
    for (const ln of f.lines) expect(mono(ln, f.px)).toBeLessThanOrEqual(300);
    const g = fitText(mono, "uzunuzunuzunuzunuzunuzunuzun", 100, 200, 2, 60, 30);
    expect(g.overflow).toBe(true);
    expect(g.px).toBe(30);
  });
});
