import { expect, test, type Page } from "@playwright/test";
import { boot, closePanels, expectPanel, GATE_DIALOG, richStart, typeGateAnswer } from "./helpers/oynanis";
import { befriend, EMULATOR, expectCleanOnline, grantConsentAsAdult, grantConsentViaParentArea, GUESTBOOK, myPlayerId, newActor, newModerator, openPublish, PUBLISH, REPORT, seedPlan, watchFailedResponses } from "./helpers/online";

/**
 * Online layer, blueprint publishing + guestbook + online share (B4).
 * END TO END: the game in the browser <-> Firebase emulator (Auth, Functions, Firestore, Storage); NO real Firebase. Runs only with the emulator:
 * `pnpm --filter @minik/server test:e2e-online`. "Other side" players and the moderator live on the local actor server (`e2e-actors.ts`).
 * The publishing decision is made ON THE SERVER (Storage rule + `planPublish` trigger); this spec only verifies the UI and the server outcome.
 */
test.skip(!EMULATOR, "Firebase emülatörü gerekir: pnpm --filter @minik/server test:e2e-online");
test.skip(process.env["MINIK_E2E_AUDIENCE"] === "kids", "karma kitle akışı");

const PUBLISH_SCOPES = ["cloudSave", "friends", "stickers", "publish"];

/** New player: under 13, all scopes (publishing included) enabled. */
async function startChild(page: Page, baseURL: string | undefined, scopes: readonly string[] = PUBLISH_SCOPES) {
  await page.setViewportSize({ width: 820, height: 1180 });
  watchFailedResponses(page);
  const s = await boot(page, baseURL, { lang: "tr" });
  await richStart(page);
  await grantConsentViaParentArea(page, scopes);
  return s;
}

/** Uploads going to Storage (path names): only save/blueprint files; no images/thumbnails at all. */
function watchUploads(page: Page): string[] {
  const names: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.port !== "9199" || !["POST", "PUT"].includes(r.method())) return;
    names.push(decodeURIComponent(u.searchParams.get("name") ?? u.pathname));
  });
  return names;
}

const row = (page: Page, planId?: string) => page.locator(planId ? `${PUBLISH} [data-published="${planId}"]` : `${PUBLISH} [data-published]`);

test.describe("çevrim içi: plan yayını (emülatör)", () => {
  test("13 altı: ebeveyn izni + ebeveyn kapısı; adsız (yalnız amblem) plan yayında; arkadaşı görür; küçük resim ağa çıkmaz; kaldır", async ({ page, baseURL }) => {
    const s = await startChild(page, baseURL);
    const friend = await newActor({ ageBand: "under_13" });
    await befriend(page, friend);
    const uploads = watchUploads(page);
    const bp = await seedPlan(page);

    await openPublish(page);
    await expect(page.locator(PUBLISH)).toBeVisible();
    await expect(page.locator(PUBLISH)).toHaveAttribute("data-enabled", "true");
    await expect(page.locator(PUBLISH)).toHaveAttribute("data-mode", "closed");
    await page.locator(`${PUBLISH} [data-candidate="${bp}"]`).click();
    // Preview: local thumbnail or fallback image; no name field (under 13: emblem only).
    await expect(page.locator(`${PUBLISH} [data-preview="${bp}"]`)).toBeVisible();
    await expect(page.locator(`${PUBLISH} [data-with-name]`)).toHaveCount(0);
    await expect(page.locator(`${PUBLISH} [data-emblem-only]`)).toHaveCount(1);

    // Publish: under 13 the parent gate appears; nothing is uploaded until it is passed.
    await page.locator(`${PUBLISH} [data-preview] [data-icon="confirm"]`).click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    expect(uploads.filter((n) => n.startsWith("plans-incoming/"))).toEqual([]);
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);

    // Status: pending while uploading, live once the server auto-approves (an unnamed blueprint needs no human review).
    await expect(row(page)).toHaveCount(1);
    const planId = (await row(page).getAttribute("data-published"))!;
    await expect(row(page, planId)).toHaveAttribute("data-status", "approved", { timeout: 30_000 });
    await expect(row(page, planId)).toHaveAttribute("data-uploading", "false");

    // Server truth: the friend (separate parent) sees it, no name; the owner ID is correct.
    const seen = (await friend.call("planList", { scope: "friends" })).items as Array<{ planId: string; ownerId: string; name?: string }>;
    expect(seen.map((i) => i.planId)).toEqual([planId]);
    expect(seen[0]!.ownerId).toBe(await myPlayerId(page));
    expect(seen[0]!.name).toBeUndefined();

    // Only the blueprint file was uploaded (no thumbnail/image went to the server, SHR-C05).
    const planUploads = uploads.filter((n) => n.startsWith("plans-incoming/"));
    expect(planUploads).toEqual([`plans-incoming/${await myPlayerId(page)}/${planId}.minikplan`]);
    expect(uploads.filter((n) => /\.(png|jpe?g|webp)$/i.test(n) || /thumb/i.test(n))).toEqual([]);

    // Remove: immediate; friends no longer see it.
    await row(page, planId).locator('[data-icon="icon.act.delete"]').click();
    await expect(row(page)).toHaveCount(0);
    expect((await friend.call("planList", { scope: "friends" })).items).toEqual([]);
    expect((await friend.call("planList", { scope: "friends" })).items).toHaveLength(0);
    await closePanels(page);
    expectCleanOnline(s, page);
  });

  test("izin kapalıyken (yayın kapsamı yok) panel yalnızca ipucu gösterir; yükleme olmaz; izin paneli ebeveyn kapısı arkasında", async ({ page, baseURL }) => {
    const s = await startChild(page, baseURL, ["cloudSave", "friends", "stickers"]);
    const uploads = watchUploads(page);
    await seedPlan(page);
    await openPublish(page);
    await expect(page.locator(PUBLISH)).toHaveAttribute("data-enabled", "false");
    await expect(page.locator(`${PUBLISH} [data-disabled]`)).toBeVisible();
    await expect(page.locator(`${PUBLISH} [data-candidate]`)).toHaveCount(0);
    await page.locator(`${PUBLISH} [data-disabled] [data-icon="icon.nav.me"]`).click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator('[data-online="consent"]')).toBeVisible();
    await expect(page.locator('[data-online="consent"] [data-scope="publish"]')).toHaveAttribute("aria-pressed", "false");
    expect(uploads.filter((n) => n.startsWith("plans-incoming/"))).toEqual([]);
    await closePanels(page);
    expectCleanOnline(s, page);
  });

  test("yetişkin: serbest ad sunucu süzgecinden geçer ve insan incelemesine düşer: bekliyor -> moderatör onayı -> yayında; reddedilen kategori gösterir; adsız yayın hemen yayında", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    watchFailedResponses(page);
    const s = await boot(page, baseURL, { lang: "tr" });
    await richStart(page);
    await grantConsentAsAdult(page);
    const mod = await newModerator();
    const first = await seedPlan(page, { name: "Mavi Kule" });
    const second = await seedPlan(page, { name: "Kirmizi Ev" });
    const third = await seedPlan(page, { name: "Yesil Bahce" });

    await openPublish(page);
    await expect(page.locator(PUBLISH)).toHaveAttribute("data-mode", "free");
    // 1) Named blueprint: no gate for an adult; pending.
    await page.locator(`${PUBLISH} [data-candidate="${first}"]`).click();
    await expect(page.locator(`${PUBLISH} [data-with-name]`)).toHaveAttribute("data-with-name", "true");
    await page.locator(`${PUBLISH} [data-preview] [data-icon="confirm"]`).click();
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
    await expect(row(page)).toHaveCount(1);
    const id1 = (await row(page).first().getAttribute("data-published"))!;
    await expect(row(page, id1)).toHaveAttribute("data-status", "pending", { timeout: 30_000 });
    await expect(row(page, id1)).toHaveAttribute("data-uploading", "false", { timeout: 30_000 });
    // Moderator approves; no notification, the status is in World (the panel polls the pending blueprint).
    expect(await mod.call("moderationDecide", { itemId: `plan_${id1}`, decision: "approve", rule: "ok" })).toEqual({ status: "approved" });
    await expect(row(page, id1)).toHaveAttribute("data-status", "approved", { timeout: 30_000 });

    // 2) Moderator rejects: rejected + category (human review).
    await page.locator(`${PUBLISH} [data-candidate="${second}"]`).click();
    await page.locator(`${PUBLISH} [data-preview] [data-icon="confirm"]`).click();
    await expect(row(page)).toHaveCount(2);
    const ids = await row(page).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset["published"]!));
    const id2 = ids.find((i) => i !== id1)!;
    await expect(row(page, id2)).toHaveAttribute("data-uploading", "false", { timeout: 30_000 });
    await mod.call("moderationDecide", { itemId: `plan_${id2}`, decision: "reject", rule: "offensive" });
    await expect(row(page, id2)).toHaveAttribute("data-status", "rejected", { timeout: 30_000 });
    await expect(row(page, id2)).toHaveAttribute("data-reason", "review");
    await expect(row(page, id2).locator('[data-reason-kind="review"]')).toBeVisible();

    // 3) If the name is turned off (emblem only), no human review is needed: live immediately.
    await page.locator(`${PUBLISH} [data-candidate="${third}"]`).click();
    await page.locator(`${PUBLISH} [data-with-name]`).click();
    await expect(page.locator(`${PUBLISH} [data-with-name]`)).toHaveAttribute("data-with-name", "false");
    await page.locator(`${PUBLISH} [data-preview] [data-icon="confirm"]`).click();
    await expect(row(page)).toHaveCount(3);
    const id3 = (await row(page).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset["published"]!))).find((i) => i !== id1 && i !== id2)!;
    await expect(row(page, id3)).toHaveAttribute("data-status", "approved", { timeout: 30_000 });

    // Rejected and live ones can be removed.
    await row(page, id2).locator('[data-icon="icon.act.delete"]').click();
    await expect(row(page)).toHaveCount(2);
    await closePanels(page);
    expectCleanOnline(s, page);
  });
});

test.describe("çevrim içi: ziyaretçi defteri ve çevrim içi paylaş (emülatör)", () => {
  test("defter: arkadaşın bıraktığı çıkartmalar amblem + kapalı küme adıyla (yetişkinin serbest adı çocuğa görünmez), tarihli; kaldır; raporla", async ({ page, baseURL }) => {
    const s = await startChild(page, baseURL);
    const adult = await newActor({ ageBand: "adult", nickText: "Deniz Kaptan" });
    await befriend(page, adult);
    const me = await myPlayerId(page);
    await adult.call("stickerLeave", { hostId: me, sticker: 0, cell: 3 });
    await adult.call("stickerLeave", { hostId: me, sticker: 2, cell: 5 });

    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await expectPanel(page, "world");
    await page.locator('.minik-ui [data-online-row="bottom"] [data-icon="icon.world.guestbook"]').click();
    await expect(page.locator(GUESTBOOK)).toBeVisible();
    await expect(page.locator(`${GUESTBOOK} [data-reaction]`)).toHaveCount(2);
    for (const e of await page.locator(`${GUESTBOOK} [data-reaction]`).all()) {
      await expect(e.locator("[data-card]")).toHaveAttribute("data-card", "nick.adj.parlak_01|nick.noun.kedi_01");
      await expect(e.locator("time")).toBeVisible();
    }
    // An adult's free-text name never reaches a child viewer.
    await expect(page.locator(GUESTBOOK)).not.toContainText("Deniz Kaptan");

    // Remove.
    const firstId = (await page.locator(`${GUESTBOOK} [data-reaction]`).first().getAttribute("data-reaction"))!;
    await page.locator(`${GUESTBOOK} [data-reaction="${firstId}"] [data-icon="icon.act.delete"]`).click();
    await expect(page.locator(`${GUESTBOOK} [data-reaction]`)).toHaveCount(1);

    // Report: no gate; after the report the sticker is removed from the notebook.
    await page.locator(`${GUESTBOOK} [data-reaction] [data-icon="icon.place.warning"]`).click();
    await expect(page.locator(REPORT)).toBeVisible();
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
    await page.locator(`${REPORT} .choices button`).first().click();
    await expect(page.locator(`${REPORT} [data-thanks]`)).toBeVisible();
    await page.locator(`${REPORT} [data-icon="icon.nav.close"]`).click();
    await expect(page.locator(`${GUESTBOOK} [data-reaction]`)).toHaveCount(0);
    await expect(page.locator(`${GUESTBOOK} [data-empty]`)).toBeVisible();
    await closePanels(page);
    expectCleanOnline(s, page);
  });

  test("foto incelemesi: 'çevrim içi paylaş' gerçek akışa bağlı (yer tutucu balonu yok); foto modundan çıkıp plan yayını açılır; fotoğraf sunucuya gitmez", async ({ page, baseURL }) => {
    const s = await startChild(page, baseURL);
    const uploads = watchUploads(page);
    await page.locator("[data-photo-entry] button").click();
    await page.locator('[data-photo="shutter"]').click();
    await expect(page.locator('[data-photo="review"]')).toBeVisible({ timeout: 90_000 });
    await expect(page.locator('[data-photo="soon-balloon"]')).toHaveCount(0);
    // System share (behind the parent gate) is in place; online share is a separate real button.
    await expect(page.locator('[data-photo="share"]')).toBeVisible();
    await page.locator('[data-photo="share-online"]').click();
    await expect(page.locator(PUBLISH)).toBeVisible();
    await expect(page.locator(PUBLISH)).toHaveAttribute("data-enabled", "true");
    await expect(page.locator('[data-photo="review"]')).toHaveCount(0);
    expect(uploads).toEqual([]);
    await closePanels(page);
    expectCleanOnline(s, page);
  });
});
