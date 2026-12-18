import { expect, test, type Page } from "@playwright/test";
import { grantPlenty, openGame, sel, waitFrames, watch } from "./helpers/game";

/**
 * First-session bot (docs/61 §0, docs/66 İP-23): the short core tutorial is played from start to finish
 * in the tr and empty locales; "skip all", "skip every step" and "process kill" (the reward is not granted twice)
 * scenarios; network requests 0. Selectors are structural (independent of text).
 */

type Tut = { screen(key: string): { x: number; y: number } | null; active: { id: string } | null; run(): void };
type Root = {
  islands: { objects: number[][]; cp: number }[];
  idTable: string[];
  player: { flags: Record<string, boolean> };
  buildings: { defIx: number; level: number }[];
};
type Handle = {
  store: { getRoot(): Root; dispatch(cmd: { type: string; payload: unknown }, origin?: string): { ok: boolean; code?: string } };
  ctx: { ui: { close(id: string): void } };
};

const CORE = ["tut.arrive.bottle_01", "tut.self.outfit_05", "tut.build.house_box_06", "tut.build.garden_07", "tut.place.decor_08", "tut.place.rotate_09", "tut.place.undo_11", "tut.gather.wood_stone_12"] as const;
const BOTTLE = "bottle:shore_a:";

const flags = (page: Page) => page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.store.getRoot().player.flags);
const flagOf = (page: Page, key: string) => flags(page).then((f) => f[key] === true);
const cp = (page: Page) => page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.store.getRoot().islands[0]!.cp);
const waitFlag = (page: Page, key: string) => expect.poll(() => flagOf(page, key), { message: key, timeout: 30_000 }).toBe(true);
const waitStep = (page: Page, id: string) => waitFlag(page, `${id}.done`);
const objects = (page: Page) => page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.store.getRoot().islands[0]!.objects);

async function propPoint(page: Page, key: string): Promise<{ x: number; y: number }> {
  await expect.poll(() => page.evaluate((k) => (window as unknown as { __minikTut: Tut }).__minikTut.screen(k) !== null, key), { message: `prop ${key}` }).toBe(true);
  const p = await page.evaluate((k) => (window as unknown as { __minikTut: Tut }).__minikTut.screen(k), key);
  return p!;
}

/** Real tap: frames + time must pass between touch-down and lift-off (the gesture machine ignores very short contact). */
async function tapAt(page: Page, x: number, y: number): Promise<void> {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await waitFrames(page, 3);
  await page.waitForTimeout(120);
  await page.mouse.up();
}

async function tapProp(page: Page, key: string): Promise<void> {
  const p = await propPoint(page, key);
  await tapAt(page, p.x, p.y);
}

/** Taps the bottle; if the first tap is missed under load, retries a few times. */
async function tapBottle(page: Page): Promise<void> {
  for (let i = 0; i < 5 && !(await flagOf(page, "tut.arrive.bottle_01.done")); i++) {
    await tapProp(page, BOTTLE);
    await waitFrames(page, 20);
    await page.waitForTimeout(1500);
  }
}

/** Confirms the ghost placement (if invalid, nudges it to the nearest valid spot). */
async function confirmGhost(page: Page): Promise<void> {
  const confirm = page.locator(sel.confirm);
  await expect(confirm).toBeVisible();
  for (let i = 0; i < 3 && (await confirm.getAttribute("aria-disabled")) === "true"; i++) {
    const fix = page.locator(".minik-ui .place .status button").first();
    if ((await fix.count()) === 0) break;
    await fix.click();
    await waitFrames(page, 5);
  }
  await expect(confirm).not.toHaveAttribute("aria-disabled", "true", { timeout: 3000 });
  await confirm.click();
}

async function placeBox(page: Page, key: string, building: string): Promise<void> {
  await tapProp(page, key);
  await confirmGhost(page);
  await expect
    .poll(() => page.evaluate((b) => {
      const r = (window as unknown as { __minik: Handle }).__minik.store.getRoot();
      const ix = r.idTable.indexOf(b);
      return ix >= 0 && r.buildings.some((x) => x.defIx === ix);
    }, building), { message: building })
    .toBe(true);
}

/** Closes the celebration window and releases the selected object (the bottom bar returns). */
async function clearUi(page: Page): Promise<void> {
  await page.evaluate(() => {
    const ui = (window as unknown as { __minik: Handle }).__minik.ctx.ui;
    for (const id of ["me", "book"]) ui.close(id);
  });
  for (let i = 0; i < 6; i++) {
    const dlg = page.locator(".minik-ui [data-levelup] .veil").last();
    if ((await dlg.count()) > 0) {
      await dlg.click();
      await waitFrames(page, 5);
      continue;
    }
    if ((await page.locator(sel.navButtons).count()) > 0) return;
    const ok = page.locator(sel.confirm);
    if ((await ok.count()) === 0) return;
    await ok.click();
    await waitFrames(page, 5);
  }
}

async function placeDecor(page: Page): Promise<void> {
  await clearUi(page);
  const before = (await objects(page)).length;
  if (!(await page.locator(sel.sheet).isVisible())) await page.locator('[data-tut="hud.build"]').click();
  await expect(page.locator(sel.sheet)).toBeVisible();
  // Third category: decorations (the first category is buildings; an already placed building's tile is disabled).
  await page.locator(".minik-ui .sheet [role=group] button").nth(2).click();
  await page.locator(sel.tiles + ":not([aria-expanded]):not([aria-disabled=true])").first().click();
  await confirmGhost(page);
  await expect.poll(async () => (await objects(page)).length).toBe(before + 1);
}

/** Plays the core tutorial with real input (a few actions that need knowledge are done via commands). */
async function playCore(page: Page): Promise<void> {
  // No photo button on the first frame; the island starts with 2 trees + 1 rock.
  await expect(page.locator("[data-photo-entry]")).toBeHidden();
  const start = await page.evaluate(() => {
    const r = (window as unknown as { __minik: Handle }).__minik.store.getRoot();
    return r.islands[0]!.objects.map((o) => r.idTable[o[1]!]);
  });
  expect(start.filter((x) => x?.startsWith("deco.plant.")).length).toBe(2);
  expect(start.filter((x) => x?.startsWith("deco.nature.rock")).length).toBe(1);

  // 1) bottle
  await tapBottle(page);
  await waitStep(page, CORE[0]);
  expect(await cp(page)).toBe(50);

  // 2) First outfit in the Me panel (color choice)
  await page.locator('[data-tut="hud.me"]').click();
  await expect(page.locator(".me .swatch").nth(1)).toBeVisible();
  await page.locator(".me .swatch").nth(1).click();
  await waitStep(page, CORE[1]);
  await page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.ctx.ui.close("me"));

  // 3) house box, 4) garden box
  await grantPlenty(page);
  await placeBox(page, "gift_box:shore_c:bld.home.house_01", "bld.home.house_01");
  await waitStep(page, CORE[2]);
  await placeBox(page, "gift_box:shore_d:bld.nature.garden_01", "bld.nature.garden_01");
  await waitStep(page, CORE[3]);

  // 5) 3 decor
  for (let i = 0; i < 3; i++) await placeDecor(page);
  await waitStep(page, CORE[4]);

  // 6) rotate
  await page.evaluate(() => {
    const m = (window as unknown as { __minik: Handle }).__minik;
    const o = m.store.getRoot().islands[0]!.objects.at(-1)!;
    m.store.dispatch({ type: "island.moveObjects", payload: { moves: [[o[0], o[2], o[3], o[4], ((o[5] ?? 0) + 90) % 360]], island: 0 } });
  });
  await waitStep(page, CORE[5]);

  // 7) undo
  await expect(page.locator(sel.undo).first()).toBeVisible();
  await page.locator(sel.undo).first().click();
  await waitStep(page, CORE[6]);

  // 8) gather wood/stone. grantPlenty fills storage to the cap (storage_full, product rule correct);
  // empty the debug stock for the gather step.
  await page.evaluate(() => {
    const m = (window as unknown as { __minik: Handle }).__minik;
    const r0 = m.store.getRoot() as unknown as Root & { inventory: { materials: Record<string, number> } };
    for (const id of ["res.raw.wood_01", "res.raw.stone_01"]) {
      const n = r0.inventory.materials[String(r0.idTable.indexOf(id))] ?? 0;
      if (n > 0) m.store.dispatch({ type: "economy.spend", payload: { id, n, reason: "debug" } }, "debug");
    }
    const r = m.store.getRoot();
    const tree = r.islands[0]!.objects.find((o) => r.idTable[o[1]!]?.startsWith("deco.plant."))!;
    m.store.dispatch({ type: "gather.collect", payload: { uid: tree[0], island: 0 } });
  });
  await waitStep(page, CORE[7]);
}

async function expectCoreDone(page: Page): Promise<void> {
  await waitFlag(page, "tut.core_done");
  await waitFlag(page, "hud.all");
  // While an object is selected, the placement bar replaces the bottom bar (by design); confirm the selection and close.
  const done = page.locator(sel.confirm);
  if (await done.isVisible()) await done.click();
  // Basic HUD open: Build and Me in the bottom bar (the Notebook opens with a contextual hint); photo button visible.
  await expect.poll(() => page.locator(sel.navButtons).count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator("[data-photo-entry]")).toBeVisible();
}

for (const lang of ["tr", "empty"]) {
  test.describe(`ilk oturum botu (${lang}) @ilkoturum`, () => {
    test("çekirdek öğretici baştan sona oynanır; ödüller bir kez; dış istek 0", async ({ page, baseURL }) => {
      test.setTimeout(1_200_000);
      const s = watch(page, baseURL);
      await openGame(page, { lang, params: { tut: "1" } });
      await playCore(page);
      await expectCoreDone(page);
      const f = await flags(page);
      for (const id of CORE) expect(f[`${id}.done`] || f[`${id}.skip`], id).toBe(true);
      // Bottle reward (50) once; the step reward was not granted twice from another source (Coins have a single source).
      expect(f["tut.arrive.bottle_01.paid"]).toBe(true);
      expect(s.external, s.external.join("\n")).toEqual([]);
      expect(s.errors, s.errors.join("\n")).toEqual([]);
    });
  });
}

test.describe("ilk oturum: atlama ve dayanıklılık @ilkoturum", () => {
  test("her adımı atla: çekirdek biter, HUD açılır, ödül verilmez", async ({ page, baseURL }) => {
    const s = watch(page, baseURL);
    await openGame(page, { params: { tut: "1" } });
    for (let i = 0; i < 14 && !(await flagOf(page, "tut.core_done")); i++) {
      const skip = page.locator("button.skip");
      await expect(skip).toBeVisible();
      await skip.click();
      await waitFrames(page, 6);
    }
    await expectCoreDone(page);
    expect(await cp(page)).toBe(0);
    expect(s.external).toEqual([]);
    expect(s.errors, s.errors.join("\n")).toEqual([]);
  });

  test("tümünü atla (1 sn basılı tut): öğretici kapanır, HUD ve foto düğmesi açık", async ({ page, baseURL }) => {
    const s = watch(page, baseURL);
    await openGame(page, { params: { tut: "1" } });
    const skip = page.locator("button.skip");
    await expect(skip).toBeVisible();
    const box = (await skip.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1300);
    await page.mouse.up();
    await waitFlag(page, "tut.off");
    await expectCoreDone(page);
    // Skip = finish: the Notebook button opens too (Build, Me, Notebook in the bottom bar).
    await waitFlag(page, "hud.book");
    await expect(page.locator(sel.navButtons)).toHaveCount(3);
    await expect(page.locator('.minik-ui [data-tut="hud.book"]')).toBeVisible();
    await expect(page.locator("button.skip")).toHaveCount(0);
    expect(s.external).toEqual([]);
    expect(s.errors, s.errors.join("\n")).toEqual([]);
  });

  test("süreç öldürme: yeniden yüklenince ilerleme kalır, ödül iki kez verilmez", async ({ page, baseURL }) => {
    const s = watch(page, baseURL);
    await openGame(page, { params: { tut: "1" } });
    await tapBottle(page);
    await waitStep(page, CORE[0]);
    expect(await cp(page)).toBe(50);
    const seeded = (await objects(page)).length;

    await page.reload();
    await page.waitForFunction(() => "__minik" in window, null, { timeout: 90_000 });
    await expect(page.locator(".minik-ui")).toBeVisible();
    await waitFrames(page, 10);
    expect(await flagOf(page, "tut.arrive.bottle_01.done")).toBe(true);
    expect(await cp(page)).toBe(50);
    // Starter objects are not added again.
    expect((await objects(page)).length).toBe(seeded);
    // Even if the same step is finished again, the reward is not granted a second time.
    for (let i = 0; i < 2; i++) {
      await page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.store.dispatch({ type: "tutorial.finish", payload: { id: "tut.arrive.bottle_01", state: "done", cp: 50 } }, "system"));
    }
    expect(await cp(page)).toBe(50);
    expect(s.external).toEqual([]);
  });
});
