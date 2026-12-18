import { expect, test, type Page } from "@playwright/test";
import { openGame, placeAndUndo, sel, watch, type MinikHandle } from "./helpers/game";
import { snap } from "./helpers/screenshot";

/** Smoke test (docs/66 İP-17 item 1): the game opens, the island renders, 0 console errors, place/undo decor. */

async function renderInfo(page: Page) {
  return page.evaluate(() => {
    const m = (window as unknown as { __minik: MinikHandle }).__minik;
    return { meshes: m.scene.meshes.length, active: m.scene.getActiveMeshes().length, indices: m.scene.getActiveIndices(), webgl: m.engine.webGLVersion ?? 0 };
  });
}

test.describe("duman @duman", () => {
  test("oyun açılır, ada çizilir, dekor yerleştir/geri al, konsolda 0 hata", async ({ page, baseURL }, info) => {
    const s = watch(page, baseURL);
    await openGame(page);
    const r = await renderInfo(page);
    expect(r.webgl, "WebGL arka ucu").toBeGreaterThan(0);
    expect(r.active, "etkin mesh").toBeGreaterThan(0);
    expect(r.indices, "çizilen üçgen").toBeGreaterThan(0);
    await snap(page, "acilis", { group: "duman", info });

    const flow = await placeAndUndo(page);
    expect(flow.placed).toBe(flow.before + 1);
    expect(flow.after).toBe(flow.before);
    await snap(page, "geri-al-sonrasi", { group: "duman", info });

    expect(s.errors, s.errors.join("\n")).toEqual([]);
    expect(s.external, s.external.join("\n")).toEqual([]);
  });

  for (const vp of [
    { width: 375, height: 812 },
    { width: 320, height: 568 },
  ]) {
    test(`mobil görünüm ${vp.width}x${vp.height}`, async ({ browser, baseURL }, info) => {
      const ctx = await browser.newContext({ baseURL: baseURL!, viewport: vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: "block" });
      const page = await ctx.newPage();
      const s = watch(page, baseURL);
      await openGame(page);
      // No horizontal scrolling; the bottom bar is within the viewport; touch targets at least 48 px (docs/19 §3.9).
      const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      expect(m.sw).toBeLessThanOrEqual(m.iw);
      const nav = await page.locator(sel.nav).boundingBox();
      expect(nav).not.toBeNull();
      expect(nav!.y + nav!.height).toBeLessThanOrEqual(vp.height + 1);
      expect(nav!.x).toBeGreaterThanOrEqual(0);
      expect(nav!.x + nav!.width).toBeLessThanOrEqual(vp.width + 1);
      for (const b of await page.locator(sel.navButtons).all()) {
        const bb = await b.boundingBox();
        expect(bb!.width).toBeGreaterThanOrEqual(48);
        expect(bb!.height).toBeGreaterThanOrEqual(48);
      }
      await snap(page, `mobil-${vp.width}x${vp.height}`, { group: "duman", info });
      const flow = await placeAndUndo(page);
      expect(flow.after).toBe(flow.before);
      await snap(page, `mobil-${vp.width}x${vp.height}-akis`, { group: "duman", info });
      expect(s.errors, s.errors.join("\n")).toEqual([]);
      await ctx.close();
    });
  }
});
