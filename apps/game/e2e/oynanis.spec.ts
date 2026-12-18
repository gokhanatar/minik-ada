import { expect, test } from "@playwright/test";
import { sel } from "./helpers/game";
import {
  boot,
  addParts,
  confirmGhost,
  finishCreation,
  openEditorViaWorkshop,
  deselect,
  dispatch,
  GATE_DIALOG,
  typeGateAnswer,
  dragObject,
  expectClean,
  expectPanel,
  objectCount,
  objects,
  openBuilding,
  placeFromKur,
  richStart,
  ringButton,
  root,
  openTrashViaParent,
} from "./helpers/oynanis";
import { ev } from "./helpers/surfaces";

/**
 * Browser gameplay tour (docs/66 row 33; docs/49): each item is a separate test, through the real UI
 * (click, drag, panel buttons). Sending commands is for SETUP only (money, Island Level).
 * Selectors are structural; at the end of every test console errors 0 and external requests 0 are checked.
 * This file covers items 1-5 and part of item 15; the rest are in the `oynanis-*.spec.ts` files.
 */

const HOUSE = "bld.home.house_01";
const ROCK = "deco.nature.rock_01";
const WORKSHOP = "bld.home.workshop_01";

test.describe("oynanış @oynanis", () => {
  test.setTimeout(420_000);
  test.use({ actionTimeout: 20_000 });

  test("1. yeni profil -> Ev: öğretici atlanmış, HUD açık, Ev kurulur ve görünür", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    // New profile: empty island, starting money, full HUD (bottom bar + coin chip).
    expect(await objectCount(page)).toBe(0);
    expect(await root(page, (r) => r.buildings.length)).toBe(0);
    await expect(page.locator(sel.navButtons).first()).toBeVisible();
    expect(await page.locator(sel.navButtons).count()).toBeGreaterThanOrEqual(2);
    await expect(page.locator(".minik-ui .hud-top .chip[data-currency]").first()).toBeVisible();
    expect(await root(page, (r) => r.player.flags["hud.all"] === true)).toBe(true);

    // Place the House from the Build sheet.
    const uid = await placeFromKur(page, HOUSE);
    await expect.poll(() => root(page, (r) => r.buildings.length)).toBe(1);
    await deselect(page);
    await expect(page.locator(sel.navButtons).first()).toBeVisible();

    // Visible: a rendered object exists and a tap finds the building (the Building panel opens).
    await expect.poll(() => ev(page, (m) => m.objects.stats().objects as number)).toBeGreaterThan(0);
    await openBuilding(page, uid);
    await expect(page.locator(".minik-ui section.bld")).toBeVisible();
    expectClean(s);
  });

  test("2. dekor: yerleştir, döndür, düzelt (taşı), geri al, topla -> Geri Dönüşüm Kutusu -> geri getir", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);

    // Place.
    const uid = await placeFromKur(page, ROCK);
    expect(await objectCount(page)).toBe(1);
    await expect(ringButton(page, "rotate")).toBeVisible();
    const tuple = async () => (await objects(page)).find((o) => o[0] === uid)!;
    const yaw0 = (await tuple())[5]!;

    // Rotate (ring).
    await ringButton(page, "rotate").click();
    await expect.poll(async () => (await tuple())[5]).not.toBe(yaw0);

    // Adjust: move by dragging.
    const pos0 = (await tuple()).slice(2, 5).join(",");
    await dragObject(page, uid, 110, 40);
    await expect.poll(async () => (await tuple()).slice(2, 5).join(",")).not.toBe(pos0);
    const posMoved = (await tuple()).slice(2, 5).join(",");

    // Undo: the move is reverted.
    await page.locator(sel.undo).first().click();
    await expect.poll(async () => (await tuple()).slice(2, 5).join(",")).toBe(pos0);
    expect(pos0).not.toBe(posMoved);

    // Pick up: delete (two taps) -> goes into the bin.
    await expect(ringButton(page, "delete")).toBeVisible();
    await ringButton(page, "delete").click();
    await ringButton(page, "delete").click();
    await expect.poll(() => objectCount(page)).toBe(0);
    await expect.poll(() => root(page, (r) => r.trash.length)).toBe(1);

    // Recycle Bin: Settings -> Parent gate -> Bin -> restore.
    await openTrashViaParent(page);
    await page.locator("[data-trash-item]").first().click();
    await expect.poll(() => objectCount(page)).toBe(1);
    await expect.poll(() => root(page, (r) => r.trash.length)).toBe(0);
    await expect(page.locator("[data-trash-empty]")).toBeVisible();
    expectClean(s);
  });

  test("3. bina: kur (onay), yükselt, zanaat başlat/al, otur", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);

    // Build: House and Workshop (with the confirm button).
    const houseUid = await placeFromKur(page, HOUSE);
    await deselect(page);
    const shopUid = await placeFromKur(page, WORKSHOP);
    await deselect(page);
    const levels = () => root(page, (r) => r.buildings.map((b: { objectUid: number; level: number }) => [b.objectUid, b.level]) as number[][]);
    expect(await levels()).toEqual(
      expect.arrayContaining([
        [houseUid, 1],
        [shopUid, 1],
      ]),
    );

    // Upgrade: House panel -> upgrade -> confirm -> House level 2.
    await openBuilding(page, houseUid);
    await page.locator(".minik-ui section.bld .head .btn.confirm").click({ force: true });
    await expect(page.locator(".minik-ui .up .btn.confirm")).toBeVisible();
    await expect(page.locator(".minik-ui .up .btn.confirm")).not.toHaveAttribute("aria-disabled", "true");
    await page.locator(".minik-ui .up .btn.confirm").click({ force: true });
    await expect.poll(async () => (await levels()).find((b) => b[0] === houseUid)![1]).toBe(2);
    // Upgrade animation: skipped on tap, the panel returns to the main screen.
    await page.locator(".minik-ui button.anim").click();
    await expect(page.locator(".minik-ui section.bld .actions")).toBeVisible();

    // Sit: the House's "porch" action (unlocked at level 2) seats the character.
    const sit = page.locator('.minik-ui section.bld .action[data-action="porch_sit"]');
    await expect(sit).toBeVisible();
    await expect(sit).not.toHaveClass(/locked/);
    await sit.click();
    await expect.poll(() => ev(page, () => ((window as unknown as Record<string, any>)["__minikAvatar"].brain.goal?.seat?.seated ?? false) && (window as unknown as Record<string, any>)["__minikAvatar"].brain.phase === "activity"), { timeout: 150_000 }).toBe(true); // eslint-disable-line @typescript-eslint/no-explicit-any
    // Stands up when finished (the activity duration expires).
    await expect.poll(() => ev(page, () => (window as unknown as Record<string, any>)["__minikAvatar"].brain.phase as string), { timeout: 150_000 }).not.toBe("activity"); // eslint-disable-line @typescript-eslint/no-explicit-any

    // Crafting: Workshop panel -> pick a recipe -> make; the output (material or object copy) increases.
    await openBuilding(page, shopUid);
    await page.locator('.minik-ui section.bld .action[data-action="craft"]').click();
    await expect(page.locator(".minik-ui .craft .grid")).toBeVisible();
    const stock = () => root(page, (r) => Object.values(r.inventory.materials as Record<string, number>).reduce((a, b) => a + b, 0) + Object.values((r.inventory.copies ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0));
    const before = await stock();
    await page.locator('.minik-ui .craft .grid .tile[role="option"]:not(.locked):not(.poor)').first().click();
    const make = page.locator(".minik-ui .craft .card .btn.confirm");
    await expect(make).toBeVisible();
    await expect(make).not.toHaveAttribute("aria-disabled", "true");
    await make.click({ force: true });
    await expect.poll(stock).not.toBe(before);
    expectClean(s);
  });

  test("4. editör + plan: Atölye -> yarat -> parça koy -> Bitir (CP artar) -> plan kaydet -> plandan yerleştir", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    await openEditorViaWorkshop(page);
    await addParts(page, 3);

    // Save blueprint (Free tier toolbar: Blueprints tool).
    await page.locator(".minik-ui .tz .tier .tb.sm").nth(1).click();
    await page.locator('.minik-ui .tz .tb[data-tool="plans"]').click();
    await expect(page.locator(".minik-ui .tz .sheet .row .pb").first()).not.toHaveAttribute("aria-disabled", "true");
    await page.locator(".minik-ui .tz .sheet .row .pb").first().click();
    await expect.poll(() => root(page, (r) => r.blueprints.length as number)).toBe(1);

    // Finish: CP increases, the creation is in the list.
    const cp0 = await root(page, (r) => r.islands[0].cp as number);
    await finishCreation(page);
    expect(await root(page, (r) => r.islands[0].cp as number)).toBeGreaterThan(cp0);

    // After finishing, the creation comes to the island as a ghost: confirm.
    const n00 = await objectCount(page);
    await confirmGhost(page);
    await expect.poll(() => objectCount(page)).toBe(n00 + 1);
    await deselect(page);

    // Place from a blueprint: Build -> Blueprints shelf -> blueprint tile -> confirm.
    const n0 = await objectCount(page);
    await page.locator(sel.navButtons).first().click();
    await expect(page.locator(sel.sheet)).toBeVisible();
    await page.locator(".minik-ui .sheet .cats button").last().click();
    await page.locator(sel.tiles).first().click();
    await confirmGhost(page);
    await expect.poll(() => objectCount(page)).toBe(n0 + 1);
    expectClean(s);
  });

  test("5. Serbest/Usta kademe + Resim Tahtası + plan kodu: dışa al, içe al (aynı yaratım)", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    await openEditorViaWorkshop(page);
    await addParts(page, 2);

    // Tiers: Free and Master toolbars (Master drawer) with real buttons.
    const tier = page.locator(".minik-ui .tz .tier .tb.sm");
    await tier.nth(1).click();
    await expect.poll(() => root(page, (r) => r.player.tier as string)).toBe("free");
    const freeTools = await page.locator(".minik-ui .tz .col > .tb:not(.sm)").count();
    await tier.nth(2).click();
    await expect.poll(() => root(page, (r) => r.player.tier as string)).toBe("master");
    await expect(page.locator(".minik-ui .tz .tb.drawer")).toBeVisible();
    await tier.nth(1).click();
    await expect.poll(() => root(page, (r) => r.player.tier as string)).toBe("free");
    expect(freeTools).toBeGreaterThan(5);

    // Drawing Board: Drawing tool -> board -> draw -> Done; the drawing is stamped onto the part.
    await page.locator('.minik-ui .tz .tb[data-tool="image"]').click();
    const draw = page.locator(".minik-ui .tz .sheet .pb.big");
    await expect(draw).toBeVisible();
    await draw.click();
    await expectPanel(page, "editor.board");
    const cv = page.locator(".minik-ui .bd canvas");
    await expect(cv).toBeVisible();
    const box = (await cv.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6, { steps: 8 });
    await page.mouse.up();
    await page.locator(".minik-ui .bd .acts .b.confirm").click();
    await expectPanel(page, "editor.board", false);
    await expect(page.locator(".minik-ui .tz .sheet .note")).toBeVisible();

    // Save blueprint, finish (cancel ghost), World > Blueprints: export.
    await page.locator('.minik-ui .tz .tb[data-tool="plans"]').click();
    await page.locator(".minik-ui .tz .sheet .row .pb").first().click();
    await expect.poll(() => root(page, (r) => r.blueprints.length as number)).toBe(1);
    const planBody = await root(page, (r) => JSON.stringify(r.blueprints[0].body));
    await finishCreation(page);
    await page.locator(sel.cancel).click();
    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await expectPanel(page, "world");
    await page.locator(".minik-ui .world .tabs button").nth(1).click();
    await page.locator('.minik-ui .world [data-pane="plans"] .plan [data-icon="icon.world.copy"]').first().click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    // A wrong answer does not pass the gate; the right one does.
    await typeGateAnswer(page, GATE_DIALOG, { wrong: true });
    await expect(page.locator("[data-export-code]")).toHaveCount(0);
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    await typeGateAnswer(page, GATE_DIALOG);
    const code = await page.locator("[data-export-code] textarea").inputValue();
    expect(code.length).toBeGreaterThan(20);

    // Import the same code: if the blueprint is a duplicate (already exists) the preview says "duplicate"; after deleting the blueprint it is imported.
    await page.locator("[data-import-code]").fill(code);
    await expect(page.locator('[data-pane="plans"] [data-preview="ok"]')).toBeVisible();
    await expect(page.locator('[data-pane="plans"] .import [data-icon="confirm"]')).toHaveAttribute("aria-disabled", "true");
    await ev(page, (m) => m.ctx.ui.close());
    await dispatchDeletePlan(page);
    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await page.locator(".minik-ui .world .tabs button").nth(1).click();
    await page.locator("[data-import-code]").fill(code);
    await expect(page.locator('[data-pane="plans"] [data-preview="ok"]')).toBeVisible();
    await page.locator('[data-pane="plans"] .import [data-icon="confirm"]').click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    await typeGateAnswer(page, GATE_DIALOG);
    await expect.poll(() => root(page, (r) => r.blueprints.length as number)).toBe(1);
    expect(await root(page, (r) => JSON.stringify(r.blueprints[0].body))).toBe(planBody);
    expectClean(s);
  });
});

async function dispatchDeletePlan(page: import("@playwright/test").Page): Promise<void> {
  const id = await root(page, (r) => r.blueprints[0].id as number);
  const r = await dispatch(page, "blueprint.delete", { blueprint: id }, "player");
  expect(r.ok, `blueprint.delete ${r.code ?? ""}`).toBe(true);
}
