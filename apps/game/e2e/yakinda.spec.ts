import { expect, test, type Locator, type Page } from "@playwright/test";
import { boot, closePanels, expectClean, expectPanel, openParent, openSettings, richStart } from "./helpers/oynanis";
import type { Session } from "./helpers/game";

/**
 * "Coming soon" placeholders (features that need a server are visible and say "Yakında" when pressed; docs/64).
 * Every placeholder is visible, opens a bubble when pressed, makes no network requests, and the console stays clean.
 * The setting toggle (`VITE_SOON_FEATURES=0`) and the real layer (`VITE_ONLINE=1`) are covered by the pure logic test
 * (packages/ui/src/soon.test.ts): the dev server is not started again with a build variable.
 */

/** Expected bubble text (tr); in a pseudo-locale it is only checked to be non-empty. */
let soonText: string | null = "Yakında";

const WORLD_ONLINE = ["friends", "visits", "guestbook", "challenge", "discover"];

/** The bubble box is in the visible area and fully inside with an 8 px margin; it has no clipping ancestor. */
async function expectInView(page: Page, balloon: Locator, id: string): Promise<void> {
  const r = await balloon.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const clip = (n: Element | null): boolean => {
      for (let a = n; a; a = a.parentElement) {
        const o = getComputedStyle(a).overflow;
        if (a !== document.documentElement && a !== document.body && o !== "visible") return true;
      }
      return false;
    };
    return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, vw: document.documentElement.clientWidth, vh: document.documentElement.clientHeight, clipped: clip(el.parentElement) };
  });
  expect(r.w, `${id}: boş balon`).toBeGreaterThan(8);
  expect(r.l, `${id}: sol`).toBeGreaterThanOrEqual(7.5);
  expect(r.t, `${id}: üst`).toBeGreaterThanOrEqual(7.5);
  expect(r.r, `${id}: sağ`).toBeLessThanOrEqual(r.vw - 7.5);
  expect(r.b, `${id}: alt`).toBeLessThanOrEqual(r.vh - 7.5);
  expect(r.clipped, `${id}: kırpan ata`).toBe(false);
  void page;
}

/** Presses the next placeholder: a bubble appears, says "Yakında", no network request, the panel stack does not change. */
async function pressSoon(page: Page, s: Session, id: string, panels: () => Promise<string[]>): Promise<void> {
  const host = page.locator(`.minik-ui [data-soon="${id}"]`);
  await expect(host, id).toBeVisible();
  // Independent of text, the new icon (sprout badge) is present.
  await expect(host.locator('[data-icon="icon.world.soon"], .badge svg, .badge .mi-icon').first()).toBeAttached();
  const before = { requests: s.requests, urls: s.urls.length, panels: await panels() };
  await host.locator("button").first().click();
  // The bubble is drawn outside the panel, at the shell root (a clipping panel cannot cut it).
  const balloon = page.locator(`.minik-ui > [data-soon-balloon]#soon-b-${id}`);
  await expect(balloon, id).toBeVisible();
  if (soonText) await expect(balloon).toContainText(soonText);
  else await expect(balloon).not.toHaveText("");
  await expectInView(page, balloon, id);
  expect(s.requests, `${id}: ağ isteği (${s.urls.slice(before.urls).join(" ")})`).toBe(before.requests);
  expect(await panels(), `${id}: panel yığını`).toEqual(before.panels);
  // Pressing again closes the bubble.
  await host.locator("button").first().click();
  await expect(balloon).toHaveCount(0);
}

const MATRIX = [
  { name: "320x568 tr", w: 320, h: 568, lang: "tr" },
  { name: "320x568 pseudo-long", w: 320, h: 568, lang: "pseudo-long" },
  { name: "tablet tr", w: 820, h: 1180, lang: "tr" },
  { name: "tablet pseudo-long", w: 820, h: 1180, lang: "pseudo-long" },
] as const;

for (const c of MATRIX) {
test.describe(`yakında yer tutucuları ${c.name}`, () => {
  test.beforeEach(async ({ page }) => {
    soonText = c.lang === "tr" ? "Yakında" : null;
    await page.setViewportSize({ width: c.w, height: c.h });
  });
  test("Dünya: çevrim içi düğmeleri ve plan yayınla görünür, basınca balon; ağ 0, konsol 0", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL, { lang: c.lang });
    await richStart(page);
    const panels = () => page.evaluate(() => (window as unknown as { __minik: { ctx: { ui: { panels: { list: Array<{ id: string }> } } } } }).__minik.ctx.ui.panels.list.map((p) => p.id));
    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await expectPanel(page, "world");
    for (const id of WORLD_ONLINE) await pressSoon(page, s, id, panels);
    // In the default build the neutral age screen NEVER appears (ADR 0010: only in the real `VITE_ONLINE=1` flow) and there is no age data on the device.
    await expect(page.locator('.minik-ui [data-online]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("minik.online.agegate"))).toBeNull();
    // Blueprint tab: publish the blueprint.
    await page.locator('.minik-ui .world .tabs button').nth(1).click();
    await pressSoon(page, s, "publish", panels);
    await closePanels(page);
    expectClean(s);
  });

  test("Ebeveyn alanı: hesap ve bulut yedek yer tutucuları", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL, { lang: c.lang });
    const panels = () => page.evaluate(() => (window as unknown as { __minik: { ctx: { ui: { panels: { list: Array<{ id: string }> } } } } }).__minik.ctx.ui.panels.list.map((p) => p.id));
    await openParent(page);
    for (const id of ["account", "sync"]) await pressSoon(page, s, id, panels);
    await closePanels(page);
    expectClean(s);
  });

  test("Foto incelemesi: çevrim içi paylaş yer tutucusu", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL, { lang: c.lang });
    await page.locator("[data-photo-entry] button").click();
    await page.locator('[data-photo="shutter"]').click();
    await expect(page.locator('[data-photo="review"]')).toBeVisible({ timeout: 90_000 });
    const before = s.requests;
    const b = page.locator('[data-photo="share-online"]');
    await expect(b).toBeVisible();
    await b.click();
    await expect(page.locator('[data-photo="soon-balloon"]')).toBeVisible();
    if (soonText) await expect(page.locator('[data-photo="soon-balloon"]')).toContainText(soonText);
    else await expect(page.locator('[data-photo="soon-balloon"]')).not.toHaveText("");
    const pb = await page.locator('[data-photo="soon-balloon"]').boundingBox();
    expect(pb && pb.x >= 8 && pb.y >= 8 && pb.x + pb.width <= c.w - 8 && pb.y + pb.height <= c.h - 8, "foto balonu görünür alanda").toBe(true);
    expect(s.requests).toBe(before);
    await page.locator('[data-photo="retake"]').click();
    await page.locator("[data-photo-root] button").first().click();
    expectClean(s);
  });

  test("ayarlar paneli açılır (yer tutucu eklemesi başka yüzeyi bozmaz)", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL, { lang: c.lang });
    await openSettings(page);
    await closePanels(page);
    expectClean(s);
  });
});
}
