import { expect, test, type Page } from "@playwright/test";
import { boot, closePanels, expectClean, expectPanel, openParent, openSettings, richStart } from "./helpers/oynanis";
import type { Session } from "./helpers/game";

/**
 * "Yakında" yer tutucuları (sunucu gerektiren özellikler görünür, basınca "Yakında" der; docs/64).
 * Her yer tutucu görünür, basınca balon açar, hiçbir ağ isteği üretmez, konsol temiz kalır.
 * Ayar kapatma (`VITE_SOON_FEATURES=0`) ve gerçek katman (`VITE_ONLINE=1`) saf mantık testindedir
 * (packages/ui/src/soon.test.ts): dev sunucusu derleme değişkeniyle ayrıca başlatılmaz.
 */

const WORLD_ONLINE = ["friends", "visits", "guestbook", "challenge", "discover"];

/** Sıradaki yer tutucuya basar: balon çıkar, "Yakında" yazar, ağ isteği olmaz, panel yığını değişmez. */
async function pressSoon(page: Page, s: Session, id: string, panels: () => Promise<string[]>): Promise<void> {
  const host = page.locator(`.minik-ui [data-soon="${id}"]`);
  await expect(host, id).toBeVisible();
  // Yazıdan bağımsız olarak yeni ikon (filiz rozeti) var.
  await expect(host.locator('[data-icon="icon.world.soon"], .badge svg, .badge .mi-icon').first()).toBeAttached();
  const before = { requests: s.requests, panels: await panels() };
  await host.locator("button").first().click();
  const balloon = host.locator("[data-soon-balloon]");
  await expect(balloon, id).toBeVisible();
  await expect(balloon).toContainText("Yakında");
  expect(s.requests, `${id}: ağ isteği`).toBe(before.requests);
  expect(await panels(), `${id}: panel yığını`).toEqual(before.panels);
  // Yeniden basış balonu kapatır.
  await host.locator("button").first().click();
  await expect(balloon).toHaveCount(0);
}

test.describe("yakında yer tutucuları", () => {
  test("Dünya: çevrim içi düğmeleri ve plan yayınla görünür, basınca balon; ağ 0, konsol 0", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    const panels = () => page.evaluate(() => (window as unknown as { __minik: { ctx: { ui: { panels: { list: Array<{ id: string }> } } } } }).__minik.ctx.ui.panels.list.map((p) => p.id));
    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await expectPanel(page, "world");
    for (const id of WORLD_ONLINE) await pressSoon(page, s, id, panels);
    // Plan sekmesi: planı yayınla.
    await page.locator('.minik-ui .world .tabs button').nth(1).click();
    await pressSoon(page, s, "publish", panels);
    await closePanels(page);
    expectClean(s);
  });

  test("Ebeveyn alanı: hesap ve bulut yedek yer tutucuları", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    const panels = () => page.evaluate(() => (window as unknown as { __minik: { ctx: { ui: { panels: { list: Array<{ id: string }> } } } } }).__minik.ctx.ui.panels.list.map((p) => p.id));
    await openParent(page);
    for (const id of ["account", "sync"]) await pressSoon(page, s, id, panels);
    await closePanels(page);
    expectClean(s);
  });

  test("Foto incelemesi: çevrim içi paylaş yer tutucusu", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await page.locator("[data-photo-entry] button").click();
    await page.locator('[data-photo="shutter"]').click();
    await expect(page.locator('[data-photo="review"]')).toBeVisible({ timeout: 90_000 });
    const before = s.requests;
    const b = page.locator('[data-photo="share-online"]');
    await expect(b).toBeVisible();
    await b.click();
    await expect(page.locator('[data-photo="soon-balloon"]')).toBeVisible();
    await expect(page.locator('[data-photo="soon-balloon"]')).toContainText("Yakında");
    expect(s.requests).toBe(before);
    await page.locator('[data-photo="retake"]').click();
    await page.locator("[data-photo-root] button").first().click();
    expectClean(s);
  });

  test("ayarlar paneli açılır (yer tutucu eklemesi başka yüzeyi bozmaz)", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await openSettings(page);
    await closePanels(page);
    expectClean(s);
  });
});
