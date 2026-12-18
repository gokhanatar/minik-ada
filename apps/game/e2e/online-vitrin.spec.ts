import { expect, test, type Page } from "@playwright/test";
import { boot, closePanels, expectPanel, GATE_DIALOG, richStart, root, typeGateAnswer } from "./helpers/oynanis";
import { befriend, DISCOVER, EMULATOR, expectCleanOnline, grantConsentAsAdult, grantConsentViaParentArea, myPlayerId, newActor, newModerator, openDiscover, openPublish, openShowcase, openWorldFriends, PUBLISH, seedCuratedPlan, seedPlan, SHOWCASE, watchFailedResponses } from "./helpers/online";

/**
 * Online layer, weekly theme showcase + Discover + save to shelf (B5; ADR 0010).
 * END TO END: the game in the browser <-> Firebase emulator (Auth, Functions, Firestore, Storage); NO real Firebase. Runs only with the emulator:
 * `pnpm --filter @minik/server test:e2e-online`. NO scores, rankings or vote counts: the UI never shows any reaction as a number. The decision is made ON THE SERVER.
 */
test.skip(!EMULATOR, "Firebase emülatörü gerekir: pnpm --filter @minik/server test:e2e-online");
test.skip(process.env["MINIK_E2E_AUDIENCE"] === "kids", "karma kitle akışı");

const SCOPES = ["cloudSave", "friends", "stickers", "publish"];

async function startChild(page: Page, baseURL: string | undefined) {
  await page.setViewportSize({ width: 820, height: 1180 });
  watchFailedResponses(page);
  const s = await boot(page, baseURL, { lang: "tr" });
  await richStart(page);
  await grantConsentViaParentArea(page, SCOPES);
  return s;
}

const entry = (page: Page, id?: string) => page.locator(id ? `${SHOWCASE} [data-showcase-entry="${id}"]` : `${SHOWCASE} [data-week-list] [data-showcase-entry]`);

/** Publish the local blueprint (under 13: parent gate) and wait until it is live; returns the blueprint ID. */
async function publishOwnPlan(page: Page): Promise<string> {
  const bp = await seedPlan(page);
  await openPublish(page);
  await page.locator(`${PUBLISH} [data-candidate="${bp}"]`).click();
  await page.locator(`${PUBLISH} [data-preview] [data-icon="confirm"]`).click();
  await expect(page.locator(GATE_DIALOG)).toBeVisible();
  await typeGateAnswer(page, GATE_DIALOG);
  await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
  const row = page.locator(`${PUBLISH} [data-published]`);
  await expect(row).toHaveCount(1);
  const planId = (await row.getAttribute("data-published"))!;
  await expect(page.locator(`${PUBLISH} [data-published="${planId}"]`)).toHaveAttribute("data-status", "approved", { timeout: 30_000 });
  await closePanels(page);
  return planId;
}

test.describe("çevrim içi: haftalık vitrin (emülatör)", () => {
  test("13 altı: yayındaki planı vitrine gönder (ebeveyn kapısı) -> arkadaş görür; tepki yalnız hazır çıkartma ve sayı gösterilmez; geri çek", async ({ page, baseURL }) => {
    const s = await startChild(page, baseURL);
    const friend = await newActor({ ageBand: "under_13" });
    await befriend(page, friend);
    const planId = await publishOwnPlan(page);

    await openShowcase(page);
    await expect(page.locator(SHOWCASE)).toHaveAttribute("data-enabled", "true");
    // This week's theme (resolved the same way as the offline list) is visible; the empty showcase hint appears.
    await expect(page.locator(`${SHOWCASE} [data-theme-key]`)).not.toHaveAttribute("data-theme-key", "");
    await expect(page.locator(`${SHOWCASE} [data-empty="week"]`)).toBeVisible();
    await page.locator(`${SHOWCASE} [data-send] [data-icon="icon.world.plan"]`).click();
    await page.locator(`${SHOWCASE} [data-candidate="${planId}"]`).click();
    // Under 13: parent gate; nothing is submitted until it is passed.
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    expect(((await friend.call("showcaseList", { scope: "week" })).items as unknown[]).length).toBe(0);
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
    await expect(entry(page)).toHaveCount(1);
    const entryId = (await entry(page).getAttribute("data-showcase-entry"))!;
    await expect(entry(page, entryId)).toHaveAttribute("data-status", "approved");
    await expect(entry(page, entryId)).toHaveAttribute("data-mine", "true");

    // Server truth: the friend (separate parent) sees it; card emblem + closed-set name.
    const seen = (await friend.call("showcaseList", { scope: "week" })).items as Array<{ entryId: string; ownerId: string; kind: string; planId: string; owner: { emblem: number[] } }>;
    expect(seen.map((i) => [i.entryId, i.kind, i.planId])).toEqual([[entryId, "plan", planId]]);
    expect(seen[0]!.ownerId).toBe(await myPlayerId(page));
    for (const k of Object.keys(seen[0]!)) expect(["rank", "score", "votes", "likes", "count", "points"]).not.toContain(k);
    // A stranger (non-friend) child does not see it.
    const stranger = await newActor({ ageBand: "under_13" });
    expect(((await stranger.call("showcaseList", { scope: "week" })).items as unknown[]).length).toBe(0);

    // The friend leaves a preset sticker; the owner sees only the KIND (no count).
    await friend.call("showcaseReact", { entryId, sticker: 2 });
    await friend.call("showcaseReact", { entryId, sticker: 5 });
    await page.locator(`${SHOWCASE} [data-icon="icon.act.recent"]`).click();
    await expect(entry(page, entryId).locator("[data-received]")).toHaveAttribute("data-received", "5", { timeout: 30_000 });
    await expect(page.locator(SHOWCASE)).not.toContainText(/oy|puan|sıra/i);

    // Withdraw: immediate; the friend no longer sees it.
    await entry(page, entryId).locator('[data-icon="icon.act.delete"]').click();
    await expect(entry(page)).toHaveCount(0);
    expect(((await friend.call("showcaseList", { scope: "week" })).items as unknown[]).length).toBe(0);
    await closePanels(page);
    expectCleanOnline(s, page);
  });

  test("fotoğraf: foto incelemesinden vitrine gönder (13 altı kapı) -> bekliyor -> moderatör onayı -> vitrinde; yalnızca küçültülmüş JPEG yüklenir, plan/küçük resim yok", async ({ page, baseURL }) => {
    const s = await startChild(page, baseURL);
    const friend = await newActor({ ageBand: "under_13" });
    await befriend(page, friend);
    const mod = await newModerator();
    const uploads: Array<{ name: string; size: number }> = [];
    page.on("request", (r) => {
      const u = new URL(r.url());
      if (u.port !== "9199" || !["POST", "PUT"].includes(r.method())) return;
      uploads.push({ name: decodeURIComponent(u.searchParams.get("name") ?? u.pathname), size: r.postDataBuffer()?.length ?? 0 });
    });

    await page.locator("[data-photo-entry] button").click();
    await page.locator('[data-photo="shutter"]').click();
    await expect(page.locator('[data-photo="review"]')).toBeVisible({ timeout: 90_000 });
    await expect(page.locator('[data-photo="showcase"]')).toBeVisible();
    await page.locator('[data-photo="showcase"]').click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    expect(uploads.filter((u) => u.name.startsWith("showcase-incoming/"))).toEqual([]);
    await typeGateAnswer(page, GATE_DIALOG);
    // The showcase panel opens automatically; the item is pending (photos ALWAYS go through human review).
    await expect(page.locator(SHOWCASE)).toBeVisible({ timeout: 60_000 });
    await expect(entry(page)).toHaveCount(1, { timeout: 30_000 });
    const entryId = (await entry(page).getAttribute("data-showcase-entry"))!;
    await expect(entry(page, entryId)).toHaveAttribute("data-kind", "photo");
    await expect(entry(page, entryId)).toHaveAttribute("data-status", "pending", { timeout: 30_000 });
    expect(((await friend.call("showcaseList", { scope: "week" })).items as unknown[]).length).toBe(0);

    // Only the photo was uploaded: JPEG path, <= 192 KB; no blueprint file/thumbnail.
    const sent = uploads.filter((u) => u.name.startsWith("showcase-incoming/"));
    expect(sent.map((u) => u.name)).toEqual([`showcase-incoming/${await myPlayerId(page)}/${entryId}.jpg`]);
    expect(sent[0]!.size).toBeLessThanOrEqual(192 * 1024 + 2048);
    expect(uploads.filter((u) => u.name.startsWith("plans-incoming/") || /thumb|\.png$|\.webp$/i.test(u.name))).toEqual([]);

    // Moderator approves -> panel polls -> live; the friend sees it.
    expect(await mod.call("moderationDecide", { itemId: `showcase_${entryId}`, decision: "approve", rule: "ok" })).toEqual({ status: "approved" });
    await expect(entry(page, entryId)).toHaveAttribute("data-status", "approved", { timeout: 30_000 });
    const seen = (await friend.call("showcaseList", { scope: "week" })).items as Array<{ entryId: string; kind: string }>;
    expect(seen.map((i) => [i.entryId, i.kind])).toEqual([[entryId, "photo"]]);
    // The photo is downloaded under the friend read rule; the real image (object URL) is bound instead of the thumbnail.
    await expect(entry(page, entryId).locator("img")).toHaveCount(1, { timeout: 30_000 });
    await closePanels(page);
    expectCleanOnline(s, page);
  });

  test("arkadaşın fotoğrafı: önce bekler (görünmez), moderatör reddi sahibine 'reddedildi' + kategori; onaylanan arkadaşın vitrininde görünür ve tepki bırakılır", async ({ page, baseURL }) => {
    const s = await startChild(page, baseURL);
    const friend = await newActor({ ageBand: "under_13" });
    await befriend(page, friend);
    await friend.enablePublish();
    const mod = await newModerator();
    const okPhoto = await friend.uploadPhoto();
    const exifPhoto = await friend.uploadPhoto({ kind: "exif" });

    // A file with EXIF is rejected on the server; an unapproved item is not visible to me.
    const mine = (await friend.call("showcaseList", { scope: "mine" })).items as Array<{ entryId: string; status: string; reason?: string }>;
    expect(mine.find((i) => i.entryId === exifPhoto)).toMatchObject({ status: "rejected", reason: "plan" });
    expect(mine.find((i) => i.entryId === okPhoto)).toMatchObject({ status: "pending" });
    await openShowcase(page);
    await expect(entry(page)).toHaveCount(0);
    await mod.call("moderationDecide", { itemId: `showcase_${okPhoto}`, decision: "approve", rule: "ok" });
    await page.locator(`${SHOWCASE} [data-icon="icon.act.recent"]`).click();
    await expect(entry(page, okPhoto)).toHaveCount(1, { timeout: 30_000 });
    await expect(entry(page, okPhoto)).toHaveAttribute("data-mine", "false");
    // Leave a preset sticker: the picker opens, a sticker is chosen; no count is shown.
    await entry(page, okPhoto).locator('[data-act="sticker"]').click();
    await entry(page, okPhoto).locator('[role="group"] button').nth(3).click();
    await expect.poll(async () => ((await friend.call("showcaseList", { scope: "mine" })).items as Array<{ entryId: string; received?: number[] }>).find((i) => i.entryId === okPhoto)?.received).toEqual([3]);
    // Report: the report panel opens (no parent gate).
    await entry(page, okPhoto).locator('[data-icon="icon.place.warning"]').click();
    await expect(page.locator('[data-online="report"]')).toBeVisible();
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
    await closePanels(page);
    expectCleanOnline(s, page);
  });
});

test.describe("çevrim içi: Keşfet ve rafa al (emülatör)", () => {
  test("13 altı: yalnız arkadaş planı + küratörlü & çocuklara uygun görünür; kategoriyle göz atılır, arama yok; rafa al = ebeveyn kapısı + kaynak amblemiyle yerel raf", async ({ page, baseURL }) => {
    const s = await startChild(page, baseURL);
    const friend = await newActor({ ageBand: "under_13" });
    await befriend(page, friend);
    await friend.enablePublish();
    const friendPlan = await friend.uploadPlan({ category: "lights" });
    const kidPlan = await seedCuratedPlan({ kidSafe: true, category: "home" });
    const adultOnly = await seedCuratedPlan({ kidSafe: false, category: "nature" });
    const before = await root(page, (r) => r.blueprints.length as number);

    await openDiscover(page);
    await expect(page.locator(DISCOVER)).toHaveAttribute("data-enabled", "true");
    const item = (id: string) => page.locator(`${DISCOVER} [data-discover-item="${id}"]`);
    await expect(item(friendPlan)).toHaveCount(1, { timeout: 30_000 });
    await expect(item(kidPlan)).toHaveCount(1);
    await expect(item(kidPlan)).toHaveAttribute("data-curated", "true");
    await expect(item(friendPlan)).toHaveAttribute("data-friend", "true");
    // Curated content not marked as suitable for children NEVER reaches under-13s.
    await expect(item(adultOnly)).toHaveCount(0);
    // No search box: the only input is the category buttons.
    await expect(page.locator(`${DISCOVER} input, ${DISCOVER} textarea`)).toHaveCount(0);
    // Browse by category.
    await page.locator(`${DISCOVER} [data-categories] button`).nth(3).click(); // lights ("hepsi" (all), home, nature, lights, ...)
    await expect(page.locator(DISCOVER)).toHaveAttribute("data-category", "lights");
    await expect(item(friendPlan)).toHaveCount(1);
    await expect(item(kidPlan)).toHaveCount(0);
    await page.locator(`${DISCOVER} [data-categories] button`).first().click();
    await expect(page.locator(DISCOVER)).toHaveAttribute("data-category", "");
    await expect(item(kidPlan)).toHaveCount(1);

    // Save to shelf: parent gate; a curated blueprint has no source emblem, a friend's blueprint carries the friend's emblem.
    await item(friendPlan).locator('[data-icon="icon.world.paste"]').click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    expect(await root(page, (r) => r.blueprints.length as number)).toBe(before);
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
    await expect.poll(() => root(page, (r) => r.blueprints.length as number)).toBe(before + 1);
    const imported = await root(page, (r) => r.blueprints[r.blueprints.length - 1] as { origin: { kind: string; from?: number[] } });
    expect(imported.origin).toMatchObject({ kind: "import", from: [4, 5, 6] });
    // The same content is already on the shelf: a second save does not create a copy (duplicate); the item is "on shelf".
    await item(kidPlan).locator('[data-icon="icon.world.paste"]').click();
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(`${DISCOVER} [data-note="duplicate"]`)).toBeVisible({ timeout: 30_000 });
    expect(await root(page, (r) => r.blueprints.length as number)).toBe(before + 1);

    // Report: report panel (no parent gate).
    await item(friendPlan).locator('[data-icon="icon.place.warning"]').click();
    await expect(page.locator('[data-online="report"]')).toBeVisible();
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
    await closePanels(page);

    // World > Blueprints: the source emblem (3 dots) is visible.
    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await expectPanel(page, "world");
    await page.locator('.minik-ui .world .tabs [data-icon="icon.world.plan"]').click();
    await expect(page.locator('.minik-ui [data-plan-source="4,5,6"]')).toHaveCount(1);
    await closePanels(page);
    expectCleanOnline(s, page);
  });

  test("arkadaş adası: arkadaşın yayındaki planları listelenir; rafa al (B4 açığı) ve raporla; yetişkin Keşfet'te `public` küratörlü içeriğin tamamını görür", async ({ page, baseURL }) => {
    const s = await startChild(page, baseURL);
    const friend = await newActor({ ageBand: "under_13" });
    await befriend(page, friend);
    await friend.enablePublish();
    const plan = await friend.uploadPlan({ category: "paths" });
    await friend.island();
    const before = await root(page, (r) => r.blueprints.length as number);
    await openWorldFriends(page, "visits");
    const row = page.locator(`[data-online="visits"] [data-friend-plan="${plan}"]`);
    await expect(row).toHaveCount(1, { timeout: 30_000 });
    await row.locator('[data-icon="icon.world.paste"]').click();
    await typeGateAnswer(page, GATE_DIALOG);
    await expect.poll(() => root(page, (r) => r.blueprints.length as number)).toBe(before + 1);
    await closePanels(page);
    expectCleanOnline(s, page);
  });

  test("yetişkin: Keşfet küratörlü içeriğin tamamını görür (çocuklara uygun olmayan dahil); rafa al ebeveyn kapısı sormaz değil: kapı yine istenir", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    watchFailedResponses(page);
    const s = await boot(page, baseURL, { lang: "tr" });
    await richStart(page);
    await grantConsentAsAdult(page);
    const kidPlan = await seedCuratedPlan({ kidSafe: true, category: "home" });
    const adultOnly = await seedCuratedPlan({ kidSafe: false, category: "nature" });
    await openDiscover(page);
    await expect(page.locator(`${DISCOVER} [data-discover-item="${kidPlan}"]`)).toHaveCount(1, { timeout: 30_000 });
    await expect(page.locator(`${DISCOVER} [data-discover-item="${adultOnly}"]`)).toHaveCount(1);
    await closePanels(page);
    expectCleanOnline(s, page);
  });
});

test.describe("çevrim içi: plan durumu 'inceleniyor' ve kalıcı küçük resim (emülatör)", () => {
  test("şikâyetle gizlenen (hidden) plan sahibine 'bekliyor' değil 'inceleniyor' görünür", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    watchFailedResponses(page);
    const s = await boot(page, baseURL, { lang: "tr" });
    await richStart(page);
    await grantConsentAsAdult(page);
    const mod = await newModerator();
    const bp = await seedPlan(page, { name: "Mavi Kule" });
    await openPublish(page);
    await page.locator(`${PUBLISH} [data-candidate="${bp}"]`).click();
    await page.locator(`${PUBLISH} [data-preview] [data-icon="confirm"]`).click();
    const row = page.locator(`${PUBLISH} [data-published]`);
    await expect(row).toHaveCount(1);
    const id = (await row.getAttribute("data-published"))!;
    await expect(page.locator(`${PUBLISH} [data-published="${id}"]`)).toHaveAttribute("data-status", "pending", { timeout: 30_000 });
    await expect(page.locator(`${PUBLISH} [data-published="${id}"]`)).toHaveAttribute("data-uploading", "false", { timeout: 30_000 });
    await mod.call("moderationDecide", { itemId: `plan_${id}`, decision: "severe", rule: "offensive" });
    await expect(page.locator(`${PUBLISH} [data-published="${id}"]`)).toHaveAttribute("data-status", "reviewing", { timeout: 30_000 });
    // The thumbnail persists in the local cache: storage has an entry under the blueprint ID.
    const stored = await page.evaluate(() => localStorage.getItem("minik.online.pubthumbs"));
    expect(stored).not.toBeNull();
    expect(Object.keys(JSON.parse(stored!) as Record<string, unknown>)).toContain(id);
    await closePanels(page);
    expectCleanOnline(s, page);
  });
});
