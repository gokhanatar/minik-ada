import { expect, test, type Page } from "@playwright/test";
import { grantPlenty, hideDebugPanel, objectCount, openGame, sel, waitFrames, watch, type MinikHandle } from "./helpers/game";

/**
 * Locked decor variant (intermediate unlock, docs/24 §3.12): faded + lock on the strip; pressing it opens an "almost there" bubble
 * (no placement attempt, no dead button); unlocks once points are granted, a "new" dot appears, it is placed, the dot fades.
 */

const strip = ".minik-ui .sheet .strip";

/** Opens the Build sheet, finds the first family with a locked option in the Decor category and leaves its strip open. */
async function openFamilyWithLocked(page: Page): Promise<string> {
  await page.locator(sel.navButtons).first().click();
  await expect(page.locator(sel.sheet)).toBeVisible();
  await page.locator(".minik-ui .sheet .cats button").nth(1).click();
  const fams = page.locator(".minik-ui .sheet .tile[aria-expanded]");
  const n = await fams.count();
  for (let i = 0; i < n; i++) {
    await fams.nth(i).click();
    if ((await page.locator(`${strip} .tile[data-earn]`).count()) > 0) return (await fams.nth(i).getAttribute("data-ref"))!;
  }
  throw new Error("kilitli seçeneği olan aile bulunamadı");
}

test("kilitli varyant soluk, basınca balon; puan verilince açılır, yeni noktası, yerleştirilir", async ({ page, baseURL }) => {
  test.setTimeout(240_000);
  const s = watch(page, baseURL);
  await page.setViewportSize({ width: 360, height: 640 });
  await openGame(page, { lang: "tr" });
  await grantPlenty(page);
  const head = await openFamilyWithLocked(page);

  // The locked option is visible but faded; a press opens the bubble and does not attempt placement.
  const locked = page.locator(`${strip} .tile[data-earn]`).first();
  const ref = (await locked.getAttribute("data-ref"))!;
  expect(Number(await locked.evaluate((el) => getComputedStyle(el.querySelector(".thumb > :is(.blob, img)")!).opacity))).toBeLessThan(0.8);
  const before = await objectCount(page);
  await locked.click();
  const balloon = page.locator(".minik-ui > [data-earn-balloon]");
  await expect(balloon).toBeVisible();
  await expect(balloon.locator(".bar .fill")).toBeAttached();
  const r = await balloon.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return { l: b.left, t: b.top, r: b.right, b: b.bottom, vw: document.documentElement.clientWidth, vh: document.documentElement.clientHeight };
  });
  expect(r.l).toBeGreaterThanOrEqual(7.5);
  expect(r.t).toBeGreaterThanOrEqual(7.5);
  expect(r.r).toBeLessThanOrEqual(r.vw - 7.5);
  expect(r.b).toBeLessThanOrEqual(r.vh - 7.5);
  await expect(page.locator(sel.confirm)).toHaveCount(0);
  expect(await objectCount(page)).toBe(before);
  // Tapping outside the bubble closes it.
  await page.mouse.click(180, 30);
  await expect(balloon).toHaveCount(0);

  // Grant points (developer origin): the lock opens.
  await page.evaluate(() => {
    const m = (window as unknown as { __minik: MinikHandle }).__minik;
    for (let i = 0; i < 21; i++) m.store.dispatch({ type: "gather.effort", payload: { n: 1000, cat: "place", island: 0 } }, "system");
  });
  await waitFrames(page, 5);
  const opened = page.locator(`${strip} .tile[data-ref="${ref}"]`);
  await expect(opened).not.toHaveAttribute("data-earn", /.*/);
  await expect(opened).toHaveAttribute("data-new", "");
  // The family tile has a dot too.
  await expect(page.locator(`.minik-ui .sheet .tile[aria-expanded][data-ref="${head}"]`)).toHaveAttribute("data-new", "");

  // Place.
  await opened.click();
  const confirm = page.locator(sel.confirm);
  await expect(confirm).toBeVisible();
  for (let i = 0; i < 3 && (await confirm.getAttribute("aria-disabled")) === "true"; i++) {
    const fix = page.locator(".minik-ui .place .status button").first();
    if ((await fix.count()) === 0) break;
    await fix.click();
    await waitFrames(page, 5);
  }
  await expect(confirm).not.toHaveAttribute("aria-disabled", "true");
  await confirm.click();
  await expect.poll(() => objectCount(page)).toBe(before + 1);

  // Seen: when the sheet is reopened there is no dot on the family tile.
  await hideDebugPanel(page);
  // The placed object stays selected (context ring); "Done" releases the selection and the bottom bar returns.
  await page.locator(".minik-ui .mi-btn-confirm").first().click();
  if (!(await page.locator(sel.sheet).isVisible())) await page.locator(sel.navButtons).first().click();
  await page.locator(".minik-ui .sheet .cats button").nth(1).click();
  await expect(page.locator(`.minik-ui .sheet .tile[aria-expanded][data-ref="${head}"]`)).not.toHaveAttribute("data-new", /.*/);
  expect(s.errors, s.errors.join("\n")).toEqual([]);
});
