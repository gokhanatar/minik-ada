import { expect, test } from "@playwright/test";
import { openGame, placeAndUndo, sel, watch, type MinikHandle } from "./helpers/game";
import { snap } from "./helpers/screenshot";

/**
 * Metinsiz derleme (docs/66 İP-17 madde 2; docs/45 §3.15 `empty` paketi; K14 "yazı okumadan oynanır"):
 * tüm iletiler boş dizgi. Temel akış düğmeleri yalnız ikonla görünür ve çalışır olmalı.
 */
test.describe("metinsiz derleme", () => {
  test("empty dil paketiyle açılış; görünür metin yok, düğmelerin ikonu var, temel akış çalışır", async ({ page, baseURL }, info) => {
    const s = watch(page, baseURL);
    await openGame(page, { lang: "empty" });
    // Kök `lang` Intl yereli verir (empty -> tr); etkin paket kodu i18n'den okunur.
    expect(await page.evaluate(() => (window as unknown as { __minik: MinikHandle }).__minik.i18n.locale)).toBe("empty");

    // Alt çubuk ve Kur sayfası açıkken denetle.
    await page.locator(sel.navButtons).first().click();
    await expect(page.locator(sel.sheet)).toBeVisible();
    await snap(page, "kur-acik", { group: "metinsiz", info });

    const audit = await page.evaluate(() => {
      const ui = document.querySelector(".minik-ui")!;
      const buttons = Array.from(ui.querySelectorAll<HTMLElement>("button")).filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== "hidden";
      });
      const noIcon: string[] = [];
      for (const b of buttons) {
        // İkon: boyutu olan svg/img ya da renkli karo (küçük resim yokken palet rengi yuvarlak).
        const visuals = Array.from(b.querySelectorAll<HTMLElement | SVGElement>("svg, img, .blob, .grip"));
        const ok = visuals.some((v) => {
          const r = v.getBoundingClientRect();
          return r.width >= 8 && r.height >= 4;
        });
        if (!ok) noIcon.push(b.outerHTML.slice(0, 120));
      }
      // Görünür metin: sayılar (fiyat/bakiye) dışında harf içeren düğüm olmamalı.
      const walker = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT);
      const letters: string[] = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const t = (n.textContent ?? "").trim();
        if (!t || !/\p{L}/u.test(t)) continue;
        const el = n.parentElement;
        if (!el || el.closest(".sr-only")) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) letters.push(t.slice(0, 40));
      }
      return { count: buttons.length, noIcon, letters };
    });
    expect(audit.count).toBeGreaterThan(0);
    expect(audit.noIcon, audit.noIcon.join("\n")).toEqual([]);
    expect(audit.letters, `metinsiz pakette görünür metin: ${audit.letters.join(" | ")}`).toEqual([]);

    // Kur sayfasını kendi Kapat düğmesiyle kapat (açıkken alt çubuk yok); akışı baştan, yalnız yapısal seçicilerle yürüt.
    await page.locator(sel.sheetClose).first().click();
    const flow = await placeAndUndo(page);
    expect(flow.placed).toBe(flow.before + 1);
    expect(flow.after).toBe(flow.before);
    await snap(page, "akis-sonu", { group: "metinsiz", info });
    expect(s.errors, s.errors.join("\n")).toEqual([]);
  });
});
