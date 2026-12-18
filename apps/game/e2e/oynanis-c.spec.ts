import { expect, test } from "@playwright/test";
import { sel, waitFrames } from "./helpers/game";
import {
  boot,
  closePanels,
  deselect,
  dispatch,
  expectClean,
  expectPanel,
  GATE_PANEL,
  objectCount,
  openBuilding,
  openParent,
  openSettings,
  placeFromKur,
  pressSlot,
  richStart,
  root,
  typeGateAnswer,
} from "./helpers/oynanis";
import { ev } from "./helpers/surfaces";

/**
 * Browser gameplay tour, part three (docs/66 row 33): terrain, animals, settings/accessibility, parent area,
 * all offline. Same rules as `oynanis.spec.ts`.
 */

test.describe("oynanış 3 @oynanis", () => {
  test.setTimeout(420_000);
  test.use({ actionTimeout: 20_000 });

  test("12. hayvan: Hayvan Köşesi, mama kabı, dostluk yolu -> edin; sev", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    await placeFromKur(page, "bld.nature.pet_corner_01");
    await deselect(page);
    // Food bowl (Cat path stage 1: place a box/bowl).
    await placeFromKur(page, "deco.prop.crate_01");
    await deselect(page);

    const owned = () => root(page, (r) => (r.pets as Array<{ owned?: boolean }>).filter((p) => p.owned).length as number);
    const tapPet = async (): Promise<boolean> => {
      const pt = await ev(page, () => {
        const a = (window as unknown as Record<string, any>)["__minikActors"]; // eslint-disable-line @typescript-eslint/no-explicit-any
        const c = document.querySelector("canvas")!;
        const hit = (a.view.hitTargets() as Array<{ kind: string; x: number; y: number; z: number }>).find((t) => t.kind === "pet");
        if (!hit) return null;
        return a.view.project(hit.x, hit.y, hit.z, c.clientWidth, c.clientHeight) as { x: number; y: number } | null;
      });
      if (!pt) return false;
      // An animal tap measures its own press duration: a quick click without waiting for frames.
      await page.mouse.click(pt.x, pt.y, { delay: 40 });
      return true;
    };

    // Friendship path: taps are processed at the action counter interval (counted once every 3 actions).
    for (let i = 0; i < 24 && (await owned()) === 0; i++) {
      for (let k = 0; k < 3; k++) await dispatch(page, "economy.grant", { id: "res.raw.fiber_01", n: 1, reason: "debug" });
      await tapPet();
      await waitFrames(page, 12);
    }
    expect(await owned(), "dostluk yolu tamamlanınca hayvan edinilir").toBe(1);

    // Pet: tapping an adopted animal earns bond points.
    const bond = () => root(page, (r) => (r.pets as Array<{ owned?: boolean; bond: number }>).find((p) => p.owned)!.bond as number);
    const b0 = await bond();
    for (let i = 0; i < 12 && (await bond()) === b0; i++) {
      for (let k = 0; k < 5; k++) await dispatch(page, "economy.grant", { id: "res.raw.fiber_01", n: 1, reason: "debug" });
      await tapPet();
      await waitFrames(page, 12);
    }
    expect(await bond()).toBeGreaterThan(b0);
    expectClean(s);
  });

  test.skip("12b. hayvan besle: kaba armağan bırakma arayüzü", () => {
    // Outside 1.0 scope: in the content, the friendship path's goals are "place a bowl/box" (place) + "pet" (pet_interact) (the test covers 12;
    // bowl = `deco.prop.crate_01`). There is no UI trigger for `pet.interact kind=feed`; docs/21 §3.2 "optional feeding"
    // is not a 1.0 requirement (docs/52 CN04: only a visible friendship path, no mandatory care).
  });

  test("11. arazi aracı: boya ve yükselt, geri al", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    const terrain = () => root(page, (r) => JSON.stringify(r.islands[0].terrain));
    const t0 = await terrain();
    await pressSlot(page, "terrain");
    await expect(page.locator("[data-terrain-mode]")).toBeVisible();

    const stroke = async (from: [number, number], to: [number, number]) => {
      await page.mouse.move(from[0], from[1]);
      await page.mouse.down();
      await page.mouse.move(to[0], to[1], { steps: 10 });
      await page.mouse.up();
      await waitFrames(page, 10);
    };
    const bar = page.locator(".minik-ui .bar");

    // Paint: second color, short stroke in the middle.
    await bar.locator(".swatch").nth(1).click();
    await stroke([560, 420], [700, 460]);
    await expect.poll(terrain).not.toBe(t0);
    const painted = await terrain();
    // Undo (the terrain bar's own button): initial state.
    await bar.locator('[data-icon="undo"]').click();
    await expect.poll(terrain).toBe(t0);
    await bar.locator('[data-icon="redo"]').click();
    await expect.poll(terrain).toBe(painted);
    await bar.locator('[data-icon="undo"]').click();
    await expect.poll(terrain).toBe(t0);

    // Raise (unlocked at AS 14): stroke and undo.
    await bar.locator('[data-icon="icon.edit.height_up"]').click();
    await stroke([560, 420], [700, 460]);
    await expect.poll(terrain).not.toBe(t0);
    await bar.locator('[data-icon="undo"]').click();
    await expect.poll(terrain).toBe(t0);

    // Exit.
    await page.locator("[data-terrain-mode] [data-icon=close]").click();
    await expect(page.locator("[data-terrain-mode]")).toHaveCount(0);
    expectClean(s);
  });

  test("13. ayarlar / erişilebilirlik: metin ölçeği, karşıtlık, hareket, ses düzeyi; yeniden yüklemede kalıcı", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    const settings = () => root(page, (r) => ({ ...(r.player.settings as Record<string, unknown>), volume: { ...(r.player.settings.volume as Record<string, number>) } }) as { textScale: number; highContrast: boolean; reducedMotion: boolean; volume: Record<string, number> });
    const ui = page.locator(".minik-ui");
    await openSettings(page);

    // Text scale: slider via keyboard arrows (3 steps = +15); the shell multiplier follows.
    const scale = page.locator('.minik-ui [data-setting="textScale"]');
    await scale.focus();
    for (let i = 0; i < 3; i++) await scale.press("ArrowRight");
    await expect.poll(async () => (await settings()).textScale).toBe(115);
    await expect.poll(() => ui.evaluate((el) => (el as HTMLElement).style.getPropertyValue("--ts"))).toBe("1.15");

    // High contrast and reduced motion toggles.
    await page.locator('.minik-ui [data-setting="highContrast"]').click();
    await expect(ui).toHaveClass(/\bhc\b/);
    await page.locator('.minik-ui [data-setting="reducedMotion"]').click();
    await expect(ui).toHaveClass(/\brm\b/);

    // Volume: music slider 70 -> 55.
    const music = page.locator('.minik-ui [data-setting="volume.music"]');
    await music.focus();
    for (let i = 0; i < 3; i++) await music.press("ArrowLeft");
    await expect.poll(async () => (await settings()).volume["music"]).toBe(55);

    // The save is written to disk; settings persist after a reload.
    await ev(page, (m) => m.save.flush());
    await page.reload();
    await page.waitForFunction(() => "__minik" in window, null, { timeout: 90_000 });
    await expect(ui).toBeVisible();
    await expect.poll(async () => JSON.stringify(await settings().then((a) => [a.textScale, a.highContrast, a.reducedMotion, a.volume["music"]])), { timeout: 20_000 }).toBe(JSON.stringify([115, true, true, 55]));
    await expect(ui).toHaveClass(/\bhc\b/);
    await expect(ui).toHaveClass(/\brm\b/);
    // Color blindness: there is no separate setting (docs/44 §3.4: state is always shape + color; colorblind-safe icons are fixed).
    expectClean(s);
  });

  test("14. ebeveyn alanı: kapı (yanlış yanıt reddedilir) -> alan açılır -> harcama sınırı ve gevşetme kaydedilir", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await openSettings(page);
    await page.locator('.minik-ui [data-setting="parent"]').click();
    await expectPanel(page, "parent");
    await expect(page.locator('.minik-ui [data-gate="question"]')).toBeVisible();
    // Wrong answer: the area does not open, a new question appears.
    await typeGateAnswer(page, GATE_PANEL, { wrong: true });
    await expect(page.locator('.minik-ui [data-gate="open"]')).toHaveCount(0);
    await expect(page.locator('.minik-ui [data-gate="question"]')).toBeVisible();
    await typeGateAnswer(page, GATE_PANEL);
    await expect(page.locator('.minik-ui [data-gate="open"]')).toBeVisible();

    // Spending limit (monthly): 100; relaxation: sharing page.
    await page.locator('.minik-ui [data-setting="spend.100"]').click();
    await page.locator('.minik-ui [data-setting="relax.shareSheet"]').click();
    const saved = () => root(page, (r) => ({ spend: r.player.settings.monthlySpendLimit as number, relax: r.player.settings.relaxations as string[] }));
    await expect.poll(saved).toEqual({ spend: 100, relax: ["shareSheet"] });
    // The support code is visible (while the gate is open).
    await expect(page.locator("[data-support-code]")).toBeVisible();

    // Leaving the area closes the gate: reopening requires a new question; the settings persist.
    await closePanels(page);
    await openParent(page);
    await expect(page.locator('.minik-ui [data-setting="spend.100"]')).toHaveAttribute("aria-checked", "true");
    expectClean(s);
  });

  test("15. tümü çevrimdışı: ağ kapalıyken kısa tur (Ev, dekor yerleştir/geri al, bina paneli, ayarlar, foto, örnek ada) hatasız", async ({ page, baseURL, context }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    // The network is cut after the game opens (the service worker is off in tests; the offline startup run is in `network.spec`/store tests).
    await context.setOffline(true);
    expect(await page.evaluate(() => navigator.onLine)).toBe(false);

    // 1-3: Build a house, building panel, place decor + rotate + undo.
    const house = await placeFromKur(page, "bld.home.house_01");
    await deselect(page);
    await openBuilding(page, house);
    await expect(page.locator(".minik-ui section.bld")).toBeVisible();
    await closePanels(page);
    const n0 = await objectCount(page);
    await placeFromKur(page, "deco.nature.rock_01");
    await expect.poll(() => objectCount(page)).toBe(n0 + 1);
    await deselect(page);
    await page.locator(sel.undo).first().click();
    await expect.poll(() => objectCount(page)).toBe(n0);

    // 13: a setting changes and is saved (local save).
    await openSettings(page);
    await page.locator('.minik-ui [data-setting="highContrast"]').click();
    await expect(page.locator(".minik-ui")).toHaveClass(/\bhc\b/);
    await closePanels(page);

    // 6: photo mode opens, settings are chosen, exit. (The post-capture review icons are lazy-loaded from the dev server;
    // in production they are part of the bundle. The capture + review + share test runs online in 6.)
    await page.locator("[data-photo-entry] button").click();
    await expect(page.locator("[data-photo-root]")).toBeVisible();
    await page.locator('[data-photo="shutter"]').waitFor();
    await page.locator("[data-photo-root] button").first().click();
    await expect(page.locator("[data-photo-root]")).toBeHidden();

    // 9: sample island visit and return (local sample; no network).
    const visiting = () => ev(page, (m) => !!m.ctx.services.visit.active);
    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await expectPanel(page, "world");
    await page.locator('.minik-ui .world [data-pane="islands"] .card').first().click();
    await expect.poll(visiting).toBe(true);
    await page.locator('.minik-ui [data-tut="slot.visit.home"]').click();
    await expect.poll(visiting).toBe(false);

    await context.setOffline(false);
    expectClean(s);
  });
});
