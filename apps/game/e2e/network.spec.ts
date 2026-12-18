import { expect, test } from "@playwright/test";
import { openGame, placeAndUndo, sel, waitFrames, watch, type MinikHandle } from "./helpers/game";
import { writeReport } from "./helpers/screenshot";

/**
 * Network counter (docs/66 İP-17 item 5; K12; docs/64 O-07 pre-check): zero requests outside the game's origin
 * during the session. Session: startup, Build sheet, category browsing, place/undo, overview,
 * small benchmark scene, locale switch (including the font loading path for pseudo-locales).
 */
test("oturum boyunca dış istek 0", async ({ page, baseURL }) => {
  const s = watch(page, baseURL);
  await openGame(page);
  await page.locator(sel.navButtons).first().click();
  await expect(page.locator(sel.sheet)).toBeVisible();
  for (const cat of await page.locator(".minik-ui .sheet .cats button").all()) {
    await cat.click();
    await waitFrames(page, 2);
  }
  await page.locator(sel.sheetClose).first().click();
  await placeAndUndo(page);
  await page.evaluate(() => {
    const m = (window as unknown as { __minik: MinikHandle & { rig: { toggleOverview(): void } } }).__minik;
    m.rig.toggleOverview();
    m.setBench(500);
  });
  await waitFrames(page, 30);
  await page.evaluate(() => (window as unknown as { __minik: MinikHandle }).__minik.setBench(null));
  for (const lang of ["pseudo-cjk", "pseudo-rtl", "tr"]) {
    await openGame(page, { lang });
    await waitFrames(page, 10);
  }
  writeReport("network-report", { requests: s.requests, external: s.external, errors: s.errors });
  console.log(`ağ sayacı: toplam ${s.requests} istek (yerel), dış ${s.external.length}`);
  expect(s.requests).toBeGreaterThan(0);
  expect(s.external, s.external.join("\n")).toEqual([]);
  expect(s.errors, s.errors.join("\n")).toEqual([]);
});
