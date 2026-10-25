import { expect, test, type Page } from "@playwright/test";
import { boot, closePanels, ev, expectPanel, openParent, richStart, root } from "./helpers/oynanis";
import { BACKUPS, DATA, EMULATOR, expectCleanOnline, grantConsentViaParentArea, newActor, openWorldFriends, parentEntry, passFreshGate, PARENT_FRIENDS, redeemCode, REPORT, watchFailedResponses, type Actor } from "./helpers/online";

/**
 * Çevrim içi katman, ebeveyn alanı (B3): arkadaşlık ebeveyn onay akışı, bulut yedeği listele/geri yükle, raporla/engelle, veri hakları.
 * UÇTAN UCA: tarayıcıdaki oyun <-> Firebase emülatörü (Auth, Functions, Firestore, Storage); GERÇEK Firebase yok. Yalnızca emülatörle koşar:
 * `pnpm --filter @minik/server test:e2e-online`. "Öbür taraf" oyuncular yerel aktör sunucusundadır (`e2e-actors.ts`).
 * Dış ağ yok: oyun kökeni dışına yalnızca yerel emülatör uçlarına istek gider (`expectCleanOnline`).
 */
test.skip(!EMULATOR, "Firebase emülatörü gerekir: pnpm --filter @minik/server test:e2e-online");
// Kids kipinde (Kids Category) yaş ekranı yoktur ve herkes 13 altıdır; bu senaryolar karma kitle akışını (yaş ekranı) izler.
test.skip(process.env["MINIK_E2E_AUDIENCE"] === "kids", "karma kitle akışı");

/** Oyuncunun sunucudaki profil kimliği (ebeveyn alanından bağımsız, yalnızca doğrulama için). */
const myPlayerId = (page: Page) => root(page, (r) => r.meta.playerId as string);

async function start(page: Page, baseURL: string | undefined) {
  await page.setViewportSize({ width: 820, height: 1180 });
  watchFailedResponses(page);
  const s = await boot(page, baseURL, { lang: "tr" });
  await richStart(page);
  await grantConsentViaParentArea(page);
  return s;
}

/** Bekleyen isteğin ebeveyn kapısı arkasında ebeveyn alanından kabulü: arkadaşlık `active`. */
async function approveInParentArea(page: Page): Promise<void> {
  await openParent(page);
  await page.locator(parentEntry("friends")).click();
  await expect(page.locator(PARENT_FRIENDS)).toBeVisible();
  await expect(page.locator(`${PARENT_FRIENDS} [data-request]`)).toHaveCount(1);
  await page.locator(`${PARENT_FRIENDS} [data-request] [data-icon="confirm"]`).click();
  await expect(page.locator(`${PARENT_FRIENDS} [data-friend]`)).toHaveCount(1);
  await closePanels(page);
}

/** A (sayfa, 13 altı) ile B (aktör) arasında arkadaşlık kurar: B kodu üretir, A girer, iki ebeveyn de onaylar. */
async function befriend(page: Page, b: Actor): Promise<void> {
  const code = (await b.call("parentCodeCreate")).code as string;
  await redeemCode(page, code);
  const req = (await b.call("friendRequestList")).items[0].requestId as string;
  expect(await b.call("friendResolve", { requestId: req, approve: true })).toEqual({ state: "pending_parent" });
  await closePanels(page);
  await approveInParentArea(page);
  expect((await b.call("friendList")).items.map((f: { friendId: string }) => f.friendId)).toEqual([await myPlayerId(page)]);
}

test.describe("çevrim içi: ebeveyn alanı (emülatör)", () => {
  test("arkadaşlık: her istek ebeveyn kapısı arkasında tek tek kabul/ret; karşı kart serbest ad göstermez; kaldır/engelle/engeli kaldır", async ({ page, baseURL }) => {
    const s = await start(page, baseURL);
    const adult = await newActor({ ageBand: "adult", nickText: "Deniz Kaptan" });
    const code = (await adult.call("parentCodeCreate")).code as string;
    await redeemCode(page, code);
    // Çocuk tarafında kabul/ret yok: yalnızca "büyüğün onayı bekleniyor" göstergesi.
    await expect(page.locator('[data-online="friends"] [data-pending] [data-icon="confirm"]')).toHaveCount(0);

    // Yetişkin kendi tarafını onaylar: arkadaşlık yine kurulmaz (çocuğun ebeveyni onaylamadı).
    const req = (await adult.call("friendRequestList")).items[0].requestId as string;
    expect(await adult.call("friendResolve", { requestId: req, approve: true })).toEqual({ state: "pending_parent" });
    expect((await adult.call("friendList")).items).toEqual([]);
    await closePanels(page);

    // Ebeveyn alanı: karşı kartın amblemi + takma adı; yetişkinin SERBEST adı çocuk izleyiciye gönderilmez.
    await openParent(page);
    await page.locator(parentEntry("friends")).click();
    const row = page.locator(`${PARENT_FRIENDS} [data-request="${req}"]`);
    await expect(row).toHaveAttribute("data-mine", "false");
    await expect(row).toHaveAttribute("data-theirs", "true");
    await expect(row).toHaveAttribute("data-needs-parent", "true");
    await expect(row.locator("[data-card]")).toHaveAttribute("data-card", "nick.adj.parlak_01|nick.noun.kedi_01");
    await expect(page.locator(PARENT_FRIENDS)).not.toContainText("Deniz Kaptan");
    await row.locator('[data-icon="confirm"]').click();
    await expect(page.locator(`${PARENT_FRIENDS} [data-friend]`)).toHaveCount(1);
    await expect(page.locator(`${PARENT_FRIENDS} [data-request]`)).toHaveCount(0);
    expect((await adult.call("friendList")).items).toHaveLength(1);

    // Engelle: arkadaşlık düşer, engellenenler listesinde görünür; engel YALNIZCA burada kaldırılır.
    await page.locator(`${PARENT_FRIENDS} [data-friend] [data-icon="icon.place.blocked"]`).click();
    await expect(page.locator(`${PARENT_FRIENDS} [data-friend]`)).toHaveCount(0);
    await expect(page.locator(`${PARENT_FRIENDS} [data-blocked-player]`)).toHaveCount(1);
    expect((await adult.call("friendList")).items).toEqual([]);
    await expect.poll(async () => (await adult.tryCall("parentCodeRedeem", { code: (await adult.call("parentCodeCreate")).code })).ok).toBe(false);
    await page.locator(`${PARENT_FRIENDS} [data-blocked-player] [data-icon="icon.act.undo"]`).click();
    await expect(page.locator(`${PARENT_FRIENDS} [data-blocked-player]`)).toHaveCount(0);
    await closePanels(page);

    // Ret: ikinci bir istek ebeveyn tarafından reddedilir; hiçbir arkadaşlık kurulmaz.
    const other = await newActor();
    await redeemCode(page, (await other.call("parentCodeCreate")).code as string);
    await closePanels(page);
    await openParent(page);
    await page.locator(parentEntry("friends")).click();
    await expect(page.locator(`${PARENT_FRIENDS} [data-request]`)).toHaveCount(1);
    await page.locator(`${PARENT_FRIENDS} [data-request] [data-icon="icon.act.cancel"]`).click();
    await expect(page.locator(`${PARENT_FRIENDS} [data-request]`)).toHaveCount(0);
    await expect(page.locator(`${PARENT_FRIENDS} [data-friend]`)).toHaveCount(0);
    expect((await other.call("friendList")).items).toEqual([]);
    expectCleanOnline(s, page);
  });

  test("bulut yedekleri: listele (cihaz, Ada Seviyesi, gün) ve geri yükle: onay + taze ebeveyn kapısı; şimdiki ada önce yerel yedeğe; sayfa yenilenir", async ({ page, baseURL }) => {
    const s = await start(page, baseURL);
    const sikke = () => root(page, (r) => Object.values(r.wallet.currencies as Record<string, number>)[0] as number);
    // Üç ayrı kayıt sürümü: her değişiklikten sonra bulut senkronu (önceki sürümler sunucuda yedek olur).
    const values: number[] = [];
    for (let i = 0; i < 3; i++) {
      await ev(page, (m) => m.store.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: 1111, reason: "debug" } }, "debug"));
      await ev(page, (m) => m.ctx.services.save.flush());
      values.push(await sikke());
      const r = await page.evaluate(async () => (await (window as unknown as { __minikServices: { sync: { syncNow(r: string): Promise<{ ok: boolean }> } } }).__minikServices.sync.syncNow("manual")).ok);
      expect(r).toBe(true);
    }
    expect(new Set(values).size).toBe(3);

    await openParent(page);
    await page.locator(parentEntry("backups")).click();
    await expect(page.locator(BACKUPS)).toBeVisible();
    const rows = page.locator(`${BACKUPS} [data-backups] [data-backup]`);
    await expect.poll(() => rows.count()).toBeGreaterThanOrEqual(1);
    await expect(rows.first().locator("[data-day]")).not.toBeEmpty();
    await expect(rows.first()).toHaveAttribute("data-device", "this");
    // Çocuk dokunuşu yetmez: ilk dokunuş yalnızca onay adımını açar, hiçbir şey geri yüklenmez.
    const oldest = rows.last();
    await oldest.locator('[data-icon="icon.act.undo"]').click();
    await expect(oldest.locator("[data-ask]")).toBeVisible();
    expect(await sikke()).toBe(values[2]);
    // Onay -> taze ebeveyn kapısı (yanlış cevap geri yüklemez).
    await oldest.locator('[data-icon="confirm"]').click();
    await expect(page.locator("[data-parent-gate]")).toBeVisible();
    const reload = page.waitForEvent("load", { timeout: 120_000 });
    await passFreshGate(page);
    await reload;
    // Yenilenen sayfada oyun hazır olana kadar bekle (açılış akışıyla aynı koşul).
    await page.waitForFunction(() => "__minik" in window, null, { timeout: 120_000 });
    await expect(page.locator(".minik-ui")).toBeVisible();
    // Geri yüklenen sürüm başa geçti; şimdiki ada geri yükleme öncesi yerel yedeğe alındı.
    await expect.poll(sikke, { timeout: 60_000 }).toBeLessThan(values[2]!);
    const named = await ev(page, async (m) => (await m.ctx.services.storage.list("slot0/named")).value as string[]);
    expect(named.some((n: string) => /^pre-import-\d{12}\.mks$/.test(n))).toBe(true);
    expectCleanOnline(s, page);
  });

  test("raporla ve engelle: ziyaret edilen adada ve gelen çıkartmada, ebeveyn kapısı olmadan; 13 altında not alanı yok; rapor sayısı veri özetinde", async ({ page, baseURL }) => {
    const s = await start(page, baseURL);
    const friend = await newActor();
    await befriend(page, friend);
    await friend.island();
    const me = await myPlayerId(page);
    await friend.call("stickerLeave", { hostId: me, sticker: 2, cell: 1 });

    await openWorldFriends(page, "visits");
    await expect(page.locator('[data-online="visits"] [data-inbox] [data-reaction]')).toHaveCount(1);
    // Gelen çıkartmayı raporla: kategori seç; not alanı yok; çıkartma kalkar, "büyüğüne de söyle".
    await page.locator('[data-online="visits"] [data-reaction] [data-icon="icon.place.warning"]').click();
    await expect(page.locator(REPORT)).toBeVisible();
    await expect(page.locator(REPORT)).toHaveAttribute("data-target", "sticker");
    await expect(page.locator(`${REPORT} [data-report-note]`)).toHaveCount(0);
    await page.locator(`${REPORT} [data-icon="icon.place.occupied"]`).click();
    await expect(page.locator(`${REPORT} [data-thanks]`)).toBeVisible();
    await page.locator(`${REPORT} [data-icon="icon.nav.close"]`).click();
    await expect(page.locator('[data-online="visits"] [data-inbox] [data-reaction]')).toHaveCount(0);

    // Arkadaşın adasını gez: HUD'da raporla düğmesi; hazır kategori, 13 altında not yok.
    await expect(page.locator('[data-online="visits"] .card')).toHaveCount(1);
    // Ziyaret kaydı arka planda gider: engellemeden ÖNCE sunucuya ulaşmasını bekle (yarışmasın).
    const recorded = page.waitForResponse((r) => r.url().includes("/visitRecord") && r.request().method() === "POST");
    await page.locator('[data-online="visits"] .card').click();
    expect((await recorded).status()).toBe(200);
    const slot = page.locator('.minik-ui [data-tut="slot.visit.report"]');
    await expect(slot).toBeVisible();
    await slot.click();
    await expect(page.locator(REPORT)).toHaveAttribute("data-target", "island");
    await expect(page.locator(`${REPORT} [data-report-note]`)).toHaveCount(0);
    await page.locator(`${REPORT} [data-icon="icon.place.warning"]`).click();
    await expect(page.locator(`${REPORT} [data-thanks]`)).toBeVisible();
    await page.locator(`${REPORT} [data-icon="icon.nav.close"]`).click();

    // Engelle: ziyaretten çıkar (eve dön düğmesi kalkar), arkadaşlık düşer; liste ebeveyn alanında, kaldırma da orada.
    await slot.click();
    await page.locator(`${REPORT} [data-icon="icon.place.blocked"]`).click();
    await expect(page.locator(`${REPORT} [data-thanks]`)).toBeVisible();
    await expect.poll(() => ev(page, (m) => m.ctx.services.visit.active as boolean)).toBe(false);
    await expect(slot).toHaveCount(0);
    expect((await friend.call("friendList")).items).toEqual([]);
    await closePanels(page);
    await openParent(page);
    await page.locator(parentEntry("friends")).click();
    await expect(page.locator(`${PARENT_FRIENDS} [data-blocked-player]`)).toHaveCount(1);
    await expect(page.locator(`${PARENT_FRIENDS} [data-friend]`)).toHaveCount(0);
    await page.locator(`${PARENT_FRIENDS} [data-blocked-player] [data-icon="icon.act.undo"]`).click();
    await expect(page.locator(`${PARENT_FRIENDS} [data-blocked-player]`)).toHaveCount(0);
    await closePanels(page);

    // Veri özeti: iki rapor sayılır.
    await openParent(page);
    await page.locator(parentEntry("data")).click();
    await expect(page.locator(`${DATA} [data-count="reportsFiled"] b`)).toHaveText("2");
    expectCleanOnline(s, page);
  });

  test("veri hakları: incele, dışa aktar (zip indirilir), çevrim içini durdur (oyun yerelde sürer), hesabı sil (sayı + taze kapı) ve pencere içinde geri al", async ({ page, baseURL }) => {
    const s = await start(page, baseURL);
    const friend = await newActor();
    await befriend(page, friend);
    await openParent(page);
    await page.locator(parentEntry("data")).click();
    await expect(page.locator(DATA)).toBeVisible();
    await expect(page.locator(`${DATA} [data-count="friends"] b`)).toHaveText("1");
    await expect(page.locator(`${DATA} [data-count="blocked"] b`)).toHaveText("0");

    // Dışa aktar: sunucu paketi indirilir (zip).
    const download = page.waitForEvent("download");
    await page.locator(`${DATA} [data-icon="icon.act.stash"]`).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^exp-.+\.zip$/);
    const stream = await file.createReadStream();
    const head: Buffer[] = [];
    for await (const c of stream) head.push(c as Buffer);
    const bytes = Buffer.concat(head);
    expect(bytes.length).toBeGreaterThan(20);
    expect(bytes.subarray(0, 2).toString("latin1")).toBe("PK");

    // Hesabı sil: ekrandaki sayı + taze kapı; kalıcı silme günü gösterilir; pencere içinde geri alınır.
    await page.locator(`${DATA} [data-icon="icon.act.delete"]`).last().click();
    const code = (await page.locator(`${DATA} [data-code]`).textContent())!.trim();
    expect(code).toMatch(/^[1-9]\d{3}$/);
    await page.locator(`${DATA} [data-confirm-input]`).fill(code === "1234" ? "4321" : "1234");
    await page.locator(`${DATA} [data-confirm] [data-icon="confirm"]`).click();
    await expect(page.locator(`${DATA} [data-note="wrong_code"]`)).toBeVisible();
    await expect(page.locator("[data-parent-gate]")).toHaveCount(0);
    await page.locator(`${DATA} [data-confirm-input]`).fill(code);
    await page.locator(`${DATA} [data-confirm] [data-icon="confirm"]`).click();
    await passFreshGate(page);
    await expect(page.locator(`${DATA} [data-deletion-pending]`)).toBeVisible();
    await expect(page.locator(DATA)).toHaveAttribute("data-deletion", "requested");
    // Bekleyen silmede profil başkalarına görünmez (arkadaş listesi de boşalır): sunucu kuralı.
    expect((await friend.call("friendList")).items).toHaveLength(1);
    await page.locator(`${DATA} [data-deletion-pending] [data-icon="icon.act.undo"]`).click();
    await expect(page.locator(DATA)).toHaveAttribute("data-deletion", "none");

    // Çevrim içini durdur: onay geri çekilir, bulut yedek kapanır; oyun yerelde sürer.
    await page.locator(`${DATA} [data-icon="icon.act.cancel"]`).first().click();
    await expect(page.locator(`${DATA} [data-stopped]`)).toBeVisible();
    await expect(page.locator(DATA)).toHaveAttribute("data-consent", "revoked");
    await closePanels(page);
    await openParent(page);
    await page.locator(parentEntry("backups")).click();
    await expect(page.locator(`${BACKUPS} [data-disabled]`)).toBeVisible();
    await closePanels(page);
    await expectPanel(page, "parent", false);
    // Yerel oyun sürer: komut çalışır.
    expect(await ev(page, (m) => m.store.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: 5, reason: "debug" } }, "debug").ok as boolean)).toBe(true);
    expectCleanOnline(s, page);
  });
});
