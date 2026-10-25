import { expect, test } from "@playwright/test";
import { openGame, setSettings, waitFrames, watch } from "./helpers/game";

/**
 * HUD etiketleri kelimenin ortasından bölünmez (docs/66 İP-24): her görünür düğme etiketinde en uzun sözcük kutudan taşmamalı.
 * Ölçüm: etiketin bir kopyası `nowrap` ile ölçülür; en uzun sözcüğün genişliği etiket genişliğini aşıyorsa sözcük kırılıyordur.
 * Karo (alt çubuk) etiketleri 64 dp'lik SABİT kutudadır (HUD alan bütçesi): tr'de sözcükler sığar, pseudo-long'da kutu büyütülmez (taşma kapısı). tr + pseudo-long, 320 / 390 px, öğretici açık (sesli yönlendirme düğmesi yalnız çekirdek öğreticide vardır) ve boşta.
 */
const LOCALES = ["tr", "pseudo-long"] as const;
const WIDTHS = [320, 390] as const;

async function brokenWords(page: import("@playwright/test").Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("#ui .mi-btn:not(.tile) .mi-label"))) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || !(el.textContent ?? "").trim()) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden") continue;
      const probe = document.createElement("span");
      probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;overflow-wrap:normal;font-family:${cs.fontFamily};font-size:${cs.fontSize};font-weight:${cs.fontWeight};font-style:${cs.fontStyle};letter-spacing:${cs.letterSpacing};`;
      document.body.appendChild(probe);
      let widest = 0;
      let word = "";
      for (const w of (el.textContent ?? "").trim().split(/\s+/)) {
        probe.textContent = w;
        const pw = probe.getBoundingClientRect().width;
        if (pw > widest) {
          widest = pw;
          word = w;
        }
      }
      probe.remove();
      if (widest > el.clientWidth + 0.5) out.push(`"${word}" ${widest.toFixed(1)} > ${el.clientWidth}`);
    }
    return out;
  });
}

test.describe("HUD etiketleri", () => {
  for (const locale of LOCALES) {
    for (const width of WIDTHS) {
      for (const tut of ["0", "1"]) {
        test(`sözcük bölünmez ${locale} ${width}px öğretici=${tut}`, async ({ page, baseURL }) => {
          const s = watch(page, baseURL);
          await page.setViewportSize({ width, height: 800 });
          await openGame(page, { lang: locale, params: { tier: "low", tut } });
          await setSettings(page, { labels: true });
          await waitFrames(page, 20);
          expect(await brokenWords(page)).toEqual([]);
          expect(s.errors, s.errors.join("\n")).toEqual([]);
        });
      }
    }
  }
});
