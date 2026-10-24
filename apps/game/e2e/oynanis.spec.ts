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
 * Tarayıcı oynanış turu (docs/66 satır 33; docs/49): her madde ayrı test, gerçek arayüz üzerinden
 * (tıklama, sürükleme, panel düğmeleri). Komut göndermek yalnız HAZIRLIK içindir (para, Ada Seviyesi).
 * Seçiciler yapısaldır; her test sonunda konsol hatası 0 ve dış istek 0 denetlenir.
 * Bu dosya 1-5 ve 15. maddelerin bir kısmını kapsar; kalanı `oynanis-*.spec.ts` dosyalarındadır.
 */

const HOUSE = "bld.home.house_01";
const ROCK = "deco.nature.rock_01";
const WORKSHOP = "bld.home.workshop_01";

test.describe("oynanış @oynanis", () => {
  test.setTimeout(420_000);
  test.use({ actionTimeout: 20_000 });

  test("1. yeni profil -> Ev: öğretici atlanmış, HUD açık, Ev kurulur ve görünür", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    // Yeni profil: boş ada, başlangıç parası, HUD tam (alt çubuk + sikke çipi).
    expect(await objectCount(page)).toBe(0);
    expect(await root(page, (r) => r.buildings.length)).toBe(0);
    await expect(page.locator(sel.navButtons).first()).toBeVisible();
    expect(await page.locator(sel.navButtons).count()).toBeGreaterThanOrEqual(2);
    await expect(page.locator(".minik-ui .hud-top .chip[data-currency]").first()).toBeVisible();
    expect(await root(page, (r) => r.player.flags["hud.all"] === true)).toBe(true);

    // Ev'i Kur sayfasından yerleştir.
    const uid = await placeFromKur(page, HOUSE);
    await expect.poll(() => root(page, (r) => r.buildings.length)).toBe(1);
    await deselect(page);
    await expect(page.locator(sel.navButtons).first()).toBeVisible();

    // Görünür: çizilen nesne var ve dokunuş binayı bulur (Bina paneli açılır).
    await expect.poll(() => ev(page, (m) => m.objects.stats().objects as number)).toBeGreaterThan(0);
    await openBuilding(page, uid);
    await expect(page.locator(".minik-ui section.bld")).toBeVisible();
    expectClean(s);
  });

  test("2. dekor: yerleştir, döndür, düzelt (taşı), geri al, topla -> Geri Dönüşüm Kutusu -> geri getir", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);

    // Yerleştir.
    const uid = await placeFromKur(page, ROCK);
    expect(await objectCount(page)).toBe(1);
    await expect(ringButton(page, "rotate")).toBeVisible();
    const tuple = async () => (await objects(page)).find((o) => o[0] === uid)!;
    const yaw0 = (await tuple())[5]!;

    // Döndür (halka).
    await ringButton(page, "rotate").click();
    await expect.poll(async () => (await tuple())[5]).not.toBe(yaw0);

    // Düzelt: sürükleyerek taşı.
    const pos0 = (await tuple()).slice(2, 5).join(",");
    await dragObject(page, uid, 110, 40);
    await expect.poll(async () => (await tuple()).slice(2, 5).join(",")).not.toBe(pos0);
    const posMoved = (await tuple()).slice(2, 5).join(",");

    // Geri al: taşıma geri gelir.
    await page.locator(sel.undo).first().click();
    await expect.poll(async () => (await tuple()).slice(2, 5).join(",")).toBe(pos0);
    expect(pos0).not.toBe(posMoved);

    // Topla: sil (iki dokunuş) -> kutuya girer.
    await expect(ringButton(page, "delete")).toBeVisible();
    await ringButton(page, "delete").click();
    await ringButton(page, "delete").click();
    await expect.poll(() => objectCount(page)).toBe(0);
    await expect.poll(() => root(page, (r) => r.trash.length)).toBe(1);

    // Geri Dönüşüm Kutusu: Ayarlar -> Ebeveyn kapısı -> Kutu -> geri getir.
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

    // Kur: Ev ve Atölye (onay düğmesiyle).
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

    // Yükselt: Ev paneli -> yükselt -> onay -> Ev 2. seviye.
    await openBuilding(page, houseUid);
    await page.locator(".minik-ui section.bld .head .btn.confirm").click({ force: true });
    await expect(page.locator(".minik-ui .up .btn.confirm")).toBeVisible();
    await expect(page.locator(".minik-ui .up .btn.confirm")).not.toHaveAttribute("aria-disabled", "true");
    await page.locator(".minik-ui .up .btn.confirm").click({ force: true });
    await expect.poll(async () => (await levels()).find((b) => b[0] === houseUid)![1]).toBe(2);
    // Yükseltme canlandırması: dokununca geçilir, panel ana ekrana döner.
    await page.locator(".minik-ui button.anim").click();
    await expect(page.locator(".minik-ui section.bld .actions")).toBeVisible();

    // Otur: Ev'in "sundurma" eylemi (2. seviyede açılır) karakteri oturtur.
    const sit = page.locator('.minik-ui section.bld .action[data-action="porch_sit"]');
    await expect(sit).toBeVisible();
    await expect(sit).not.toHaveClass(/locked/);
    await sit.click();
    await expect.poll(() => ev(page, () => ((window as unknown as Record<string, any>)["__minikAvatar"].brain.goal?.seat?.seated ?? false) && (window as unknown as Record<string, any>)["__minikAvatar"].brain.phase === "activity"), { timeout: 150_000 }).toBe(true); // eslint-disable-line @typescript-eslint/no-explicit-any
    // Bitince kalkar (etkinlik süresi dolar).
    await expect.poll(() => ev(page, () => (window as unknown as Record<string, any>)["__minikAvatar"].brain.phase as string), { timeout: 150_000 }).not.toBe("activity"); // eslint-disable-line @typescript-eslint/no-explicit-any

    // Zanaat: Atölye paneli -> tarif seç -> yap; çıktı (malzeme ya da nesne kopyası) artar.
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

    // Plan kaydet (Serbest kademe araç çubuğu: Planlar aracı).
    await page.locator(".minik-ui .tz .tier .tb.sm").nth(1).click();
    await page.locator('.minik-ui .tz .tb[data-tool="plans"]').click();
    await expect(page.locator(".minik-ui .tz .sheet .row .pb").first()).not.toHaveAttribute("aria-disabled", "true");
    await page.locator(".minik-ui .tz .sheet .row .pb").first().click();
    await expect.poll(() => root(page, (r) => r.blueprints.length as number)).toBe(1);

    // Bitir: CP artar, yaratım listede.
    const cp0 = await root(page, (r) => r.islands[0].cp as number);
    await finishCreation(page);
    expect(await root(page, (r) => r.islands[0].cp as number)).toBeGreaterThan(cp0);

    // Bitirince yaratım hayalet olarak adaya gelir: onayla.
    const n00 = await objectCount(page);
    await confirmGhost(page);
    await expect.poll(() => objectCount(page)).toBe(n00 + 1);
    await deselect(page);

    // Plandan yerleştir: Kur -> Planlar rafı -> plan karosu -> onay.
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

    // Kademeler: Serbest ve Usta araç çubuğu (Usta çekmecesi) gerçek düğmelerle.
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

    // Resim Tahtası: Resim aracı -> tahta -> çiz -> Tamam; çizim parçaya basılır.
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

    // Plan kaydet, bitir (hayalet iptal), Dünya > Planlar: dışa al.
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
    // Yanlış yanıt kapıyı geçirmez; doğrusu geçirir.
    await typeGateAnswer(page, GATE_DIALOG, { wrong: true });
    await expect(page.locator("[data-export-code]")).toHaveCount(0);
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    await typeGateAnswer(page, GATE_DIALOG);
    const code = await page.locator("[data-export-code] textarea").inputValue();
    expect(code.length).toBeGreaterThan(20);

    // Aynı kodu içe al: plan yinelenmişse (zaten var) önizleme "yinelenmiş" der; planı silince içe alınır.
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
