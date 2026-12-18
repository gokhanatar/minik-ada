import { expect, test } from "@playwright/test";
import { openGame, placeAndUndo, sel, watch, type MinikHandle } from "./helpers/game";
import { snap } from "./helpers/screenshot";

/**
 * Textless build (docs/66 İP-17 item 2; docs/45 §3.15 `empty` pack; K14 "playable without reading"):
 * all messages are empty strings. Basic flow buttons must be visible and work with icons only.
 */
test.describe("metinsiz derleme", () => {
  test("empty dil paketiyle açılış; görünür metin yok, düğmelerin ikonu var, temel akış çalışır", async ({ page, baseURL }, info) => {
    const s = watch(page, baseURL);
    await openGame(page, { lang: "empty" });
    // The root `lang` gives the Intl locale (empty -> tr); the active pack code is read from i18n.
    expect(await page.evaluate(() => (window as unknown as { __minik: MinikHandle }).__minik.i18n.locale)).toBe("empty");

    // Check while the bottom bar and Build sheet are open.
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
        // Icon: an svg/img with a size, or a colored tile (a round palette color when there is no thumbnail).
        const visuals = Array.from(b.querySelectorAll<HTMLElement | SVGElement>("svg, img, .blob, .grip"));
        const ok = visuals.some((v) => {
          const r = v.getBoundingClientRect();
          return r.width >= 8 && r.height >= 4;
        });
        if (!ok) noIcon.push(b.outerHTML.slice(0, 120));
      }
      // Visible text: no node may contain letters apart from numbers (price/balance).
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

    // Close the Build sheet with its own Close button (no bottom bar while it is open); run the flow from the start, with structural selectors only.
    await page.locator(sel.sheetClose).first().click();
    const flow = await placeAndUndo(page);
    expect(flow.placed).toBe(flow.before + 1);
    expect(flow.after).toBe(flow.before);
    await snap(page, "akis-sonu", { group: "metinsiz", info });
    expect(s.errors, s.errors.join("\n")).toEqual([]);
  });
});
