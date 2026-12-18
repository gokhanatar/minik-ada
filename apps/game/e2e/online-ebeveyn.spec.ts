import { expect, test, type Page } from "@playwright/test";
import { boot, closePanels, ev, expectPanel, openParent, richStart, root } from "./helpers/oynanis";
import { BACKUPS, befriend, DATA, EMULATOR, expectCleanOnline, grantConsentViaParentArea, myPlayerId, newActor, openWorldFriends, parentEntry, passFreshGate, PARENT_FRIENDS, redeemCode, REPORT, watchFailedResponses } from "./helpers/online";

/**
 * Online layer, parent area (B3): friendship parental consent flow, cloud backup list/restore, report/block, data rights.
 * END TO END: the game in the browser <-> Firebase emulator (Auth, Functions, Firestore, Storage); NO real Firebase. Runs only with the emulator:
 * `pnpm --filter @minik/server test:e2e-online`. "Other side" players live on the local actor server (`e2e-actors.ts`).
 * No external network: outside the game origin, requests go only to local emulator endpoints (`expectCleanOnline`).
 */
test.skip(!EMULATOR, "Firebase emülatörü gerekir: pnpm --filter @minik/server test:e2e-online");
// In Kids mode (Kids Category) there is no age screen and everyone is under 13; these scenarios follow the mixed-audience flow (age screen).
test.skip(process.env["MINIK_E2E_AUDIENCE"] === "kids", "karma kitle akışı");

async function start(page: Page, baseURL: string | undefined) {
  await page.setViewportSize({ width: 820, height: 1180 });
  watchFailedResponses(page);
  const s = await boot(page, baseURL, { lang: "tr" });
  await richStart(page);
  await grantConsentViaParentArea(page);
  return s;
}

test.describe("çevrim içi: ebeveyn alanı (emülatör)", () => {
  test("arkadaşlık: her istek ebeveyn kapısı arkasında tek tek kabul/ret; karşı kart serbest ad göstermez; kaldır/engelle/engeli kaldır", async ({ page, baseURL }) => {
    const s = await start(page, baseURL);
    const adult = await newActor({ ageBand: "adult", nickText: "Deniz Kaptan" });
    const code = (await adult.call("parentCodeCreate")).code as string;
    await redeemCode(page, code);
    // No accept/reject on the child's side: only a "waiting for a grown-up's approval" indicator.
    await expect(page.locator('[data-online="friends"] [data-pending] [data-icon="confirm"]')).toHaveCount(0);

    // The adult approves their own side: the friendship is still not formed (the child's parent has not approved).
    const req = (await adult.call("friendRequestList")).items[0].requestId as string;
    expect(await adult.call("friendResolve", { requestId: req, approve: true })).toEqual({ state: "pending_parent" });
    expect((await adult.call("friendList")).items).toEqual([]);
    await closePanels(page);

    // Parent area: the other card's emblem + nickname; an adult's FREE-TEXT name is never sent to a child viewer.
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

    // Block: the friendship drops and appears in the blocked list; a block is lifted ONLY here.
    await page.locator(`${PARENT_FRIENDS} [data-friend] [data-icon="icon.place.blocked"]`).click();
    await expect(page.locator(`${PARENT_FRIENDS} [data-friend]`)).toHaveCount(0);
    await expect(page.locator(`${PARENT_FRIENDS} [data-blocked-player]`)).toHaveCount(1);
    expect((await adult.call("friendList")).items).toEqual([]);
    await expect.poll(async () => (await adult.tryCall("parentCodeRedeem", { code: (await adult.call("parentCodeCreate")).code })).ok).toBe(false);
    await page.locator(`${PARENT_FRIENDS} [data-blocked-player] [data-icon="icon.act.undo"]`).click();
    await expect(page.locator(`${PARENT_FRIENDS} [data-blocked-player]`)).toHaveCount(0);
    await closePanels(page);

    // Reject: a second request is rejected by the parent; no friendship is formed.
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
    // Three separate save versions: cloud sync after every change (earlier versions become backups on the server).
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
    // A child's tap is not enough: the first tap only opens the confirmation step; nothing is restored.
    const oldest = rows.last();
    await oldest.locator('[data-icon="icon.act.undo"]').click();
    await expect(oldest.locator("[data-ask]")).toBeVisible();
    expect(await sikke()).toBe(values[2]);
    // Confirm -> fresh parent gate (a wrong answer does not restore).
    await oldest.locator('[data-icon="confirm"]').click();
    await expect(page.locator("[data-parent-gate]")).toBeVisible();
    const reload = page.waitForEvent("load", { timeout: 120_000 });
    await passFreshGate(page);
    await reload;
    // On the reloaded page, wait until the game is ready (same condition as the startup flow).
    await page.waitForFunction(() => "__minik" in window, null, { timeout: 120_000 });
    await expect(page.locator(".minik-ui")).toBeVisible();
    // The restored version moved to the top; the current island was saved to a local backup before the restore.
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
    // Report an incoming sticker: pick a category; no note field; the sticker is removed, "tell a grown-up too".
    await page.locator('[data-online="visits"] [data-reaction] [data-icon="icon.place.warning"]').click();
    await expect(page.locator(REPORT)).toBeVisible();
    await expect(page.locator(REPORT)).toHaveAttribute("data-target", "sticker");
    await expect(page.locator(`${REPORT} [data-report-note]`)).toHaveCount(0);
    await page.locator(`${REPORT} [data-icon="icon.place.occupied"]`).click();
    await expect(page.locator(`${REPORT} [data-thanks]`)).toBeVisible();
    await page.locator(`${REPORT} [data-icon="icon.nav.close"]`).click();
    await expect(page.locator('[data-online="visits"] [data-inbox] [data-reaction]')).toHaveCount(0);

    // Tour a friend's island: report button in the HUD; preset categories, no note for under-13s.
    await expect(page.locator('[data-online="visits"] .card')).toHaveCount(1);
    // The visit record is sent in the background: wait for it to reach the server BEFORE blocking (so they do not race).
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

    // Block: leaves the visit (the go-home button disappears), the friendship drops; the list is in the parent area, and so is unblocking.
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

    // Data summary: two reports are counted.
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

    // Export: the server package is downloaded (zip).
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

    // Delete account: number on screen + fresh gate; the permanent deletion day is shown; can be undone within the window.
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
    // While deletion is pending the profile is invisible to others (the friend list empties too): server rule.
    expect((await friend.call("friendList")).items).toHaveLength(1);
    await page.locator(`${DATA} [data-deletion-pending] [data-icon="icon.act.undo"]`).click();
    await expect(page.locator(DATA)).toHaveAttribute("data-deletion", "none");

    // Stop online: consent is withdrawn, cloud backup turns off; the game continues locally.
    await page.locator(`${DATA} [data-icon="icon.act.cancel"]`).first().click();
    await expect(page.locator(`${DATA} [data-stopped]`)).toBeVisible();
    await expect(page.locator(DATA)).toHaveAttribute("data-consent", "revoked");
    await closePanels(page);
    await openParent(page);
    await page.locator(parentEntry("backups")).click();
    await expect(page.locator(`${BACKUPS} [data-disabled]`)).toBeVisible();
    await closePanels(page);
    await expectPanel(page, "parent", false);
    // The local game continues: commands work.
    expect(await ev(page, (m) => m.store.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: 5, reason: "debug" } }, "debug").ok as boolean)).toBe(true);
    expectCleanOnline(s, page);
  });
});
