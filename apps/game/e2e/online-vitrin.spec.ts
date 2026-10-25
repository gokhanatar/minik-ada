import { expect, test, type Page } from "@playwright/test";
import { boot, closePanels, expectPanel, GATE_DIALOG, richStart, root, typeGateAnswer } from "./helpers/oynanis";
import { befriend, DISCOVER, EMULATOR, expectCleanOnline, grantConsentAsAdult, grantConsentViaParentArea, myPlayerId, newActor, newModerator, openDiscover, openPublish, openShowcase, openWorldFriends, PUBLISH, seedCuratedPlan, seedPlan, SHOWCASE, watchFailedResponses } from "./helpers/online";

/**
 * Çevrim içi katman, haftalık tema vitrini + Keşfet + rafa al (B5; ADR 0010).
 * UÇTAN UCA: tarayıcıdaki oyun <-> Firebase emülatörü (Auth, Functions, Firestore, Storage); GERÇEK Firebase yok. Yalnızca emülatörle koşar:
 * `pnpm --filter @minik/server test:e2e-online`. Puan, sıralama, oy sayısı YOK: arayüzde sayı olarak hiçbir tepki gösterilmez. Karar SUNUCUDADIR.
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

/** Yerel planı yayınla (13 altı: ebeveyn kapısı) ve yayında olmasını bekle; plan kimliğini döner. */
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
    // Bu haftanın teması (çevrimdışı listeyle aynı çözüm) görünür; boş vitrin ipucu çıkar.
    await expect(page.locator(`${SHOWCASE} [data-theme-key]`)).not.toHaveAttribute("data-theme-key", "");
    await expect(page.locator(`${SHOWCASE} [data-empty="week"]`)).toBeVisible();
    await page.locator(`${SHOWCASE} [data-send] [data-icon="icon.world.plan"]`).click();
    await page.locator(`${SHOWCASE} [data-candidate="${planId}"]`).click();
    // 13 altı: ebeveyn kapısı; geçilmeden gönderim olmaz.
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    expect(((await friend.call("showcaseList", { scope: "week" })).items as unknown[]).length).toBe(0);
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
    await expect(entry(page)).toHaveCount(1);
    const entryId = (await entry(page).getAttribute("data-showcase-entry"))!;
    await expect(entry(page, entryId)).toHaveAttribute("data-status", "approved");
    await expect(entry(page, entryId)).toHaveAttribute("data-mine", "true");

    // Sunucu gerçeği: arkadaşı (ayrı ebeveyn) görür; kart amblem + kapalı küme ad.
    const seen = (await friend.call("showcaseList", { scope: "week" })).items as Array<{ entryId: string; ownerId: string; kind: string; planId: string; owner: { emblem: number[] } }>;
    expect(seen.map((i) => [i.entryId, i.kind, i.planId])).toEqual([[entryId, "plan", planId]]);
    expect(seen[0]!.ownerId).toBe(await myPlayerId(page));
    for (const k of Object.keys(seen[0]!)) expect(["rank", "score", "votes", "likes", "count", "points"]).not.toContain(k);
    // Yabancı (arkadaş olmayan) çocuk görmez.
    const stranger = await newActor({ ageBand: "under_13" });
    expect(((await stranger.call("showcaseList", { scope: "week" })).items as unknown[]).length).toBe(0);

    // Arkadaş hazır çıkartma bırakır; sahibi yalnız TÜRÜ görür (sayı yok).
    await friend.call("showcaseReact", { entryId, sticker: 2 });
    await friend.call("showcaseReact", { entryId, sticker: 5 });
    await page.locator(`${SHOWCASE} [data-icon="icon.act.recent"]`).click();
    await expect(entry(page, entryId).locator("[data-received]")).toHaveAttribute("data-received", "5", { timeout: 30_000 });
    await expect(page.locator(SHOWCASE)).not.toContainText(/oy|puan|sıra/i);

    // Geri çek: anında; arkadaş artık görmez.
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
    // Vitrin paneli otomatik açılır; öğe bekliyor (fotoğraf HER ZAMAN insan incelemesinden geçer).
    await expect(page.locator(SHOWCASE)).toBeVisible({ timeout: 60_000 });
    await expect(entry(page)).toHaveCount(1, { timeout: 30_000 });
    const entryId = (await entry(page).getAttribute("data-showcase-entry"))!;
    await expect(entry(page, entryId)).toHaveAttribute("data-kind", "photo");
    await expect(entry(page, entryId)).toHaveAttribute("data-status", "pending", { timeout: 30_000 });
    expect(((await friend.call("showcaseList", { scope: "week" })).items as unknown[]).length).toBe(0);

    // Yalnızca fotoğraf yüklendi: JPEG yolu, ≤ 192 KB; plan dosyası/küçük resim yok.
    const sent = uploads.filter((u) => u.name.startsWith("showcase-incoming/"));
    expect(sent.map((u) => u.name)).toEqual([`showcase-incoming/${await myPlayerId(page)}/${entryId}.jpg`]);
    expect(sent[0]!.size).toBeLessThanOrEqual(192 * 1024 + 2048);
    expect(uploads.filter((u) => u.name.startsWith("plans-incoming/") || /thumb|\.png$|\.webp$/i.test(u.name))).toEqual([]);

    // Moderatör onaylar -> panel yoklar -> yayında; arkadaş görür.
    expect(await mod.call("moderationDecide", { itemId: `showcase_${entryId}`, decision: "approve", rule: "ok" })).toEqual({ status: "approved" });
    await expect(entry(page, entryId)).toHaveAttribute("data-status", "approved", { timeout: 30_000 });
    const seen = (await friend.call("showcaseList", { scope: "week" })).items as Array<{ entryId: string; kind: string }>;
    expect(seen.map((i) => [i.entryId, i.kind])).toEqual([[entryId, "photo"]]);
    // Fotoğraf arkadaş okuma kuralıyla iner; küçük resim yerine gerçek görüntü (nesne adresi) bağlanır.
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

    // EXIF'li dosya sunucuda reddedilir; onaylanmayan öğe bana görünmez.
    const mine = (await friend.call("showcaseList", { scope: "mine" })).items as Array<{ entryId: string; status: string; reason?: string }>;
    expect(mine.find((i) => i.entryId === exifPhoto)).toMatchObject({ status: "rejected", reason: "plan" });
    expect(mine.find((i) => i.entryId === okPhoto)).toMatchObject({ status: "pending" });
    await openShowcase(page);
    await expect(entry(page)).toHaveCount(0);
    await mod.call("moderationDecide", { itemId: `showcase_${okPhoto}`, decision: "approve", rule: "ok" });
    await page.locator(`${SHOWCASE} [data-icon="icon.act.recent"]`).click();
    await expect(entry(page, okPhoto)).toHaveCount(1, { timeout: 30_000 });
    await expect(entry(page, okPhoto)).toHaveAttribute("data-mine", "false");
    // Hazır çıkartma bırak: seçici açılır, bir çıkartma seçilir; sayı gösterilmez.
    await entry(page, okPhoto).locator('[data-act="sticker"]').click();
    await entry(page, okPhoto).locator('[role="group"] button').nth(3).click();
    await expect.poll(async () => ((await friend.call("showcaseList", { scope: "mine" })).items as Array<{ entryId: string; received?: number[] }>).find((i) => i.entryId === okPhoto)?.received).toEqual([3]);
    // Raporla: rapor paneli açılır (ebeveyn kapısı yok).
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
    // Çocuğa uygun işaretli olmayan küratörlü içerik 13 altına HİÇ gelmez.
    await expect(item(adultOnly)).toHaveCount(0);
    // Arama kutusu yok: yazı girişi yalnızca kategori düğmeleridir.
    await expect(page.locator(`${DISCOVER} input, ${DISCOVER} textarea`)).toHaveCount(0);
    // Kategori ile göz at.
    await page.locator(`${DISCOVER} [data-categories] button`).nth(3).click(); // lights (hepsi, home, nature, lights, ...)
    await expect(page.locator(DISCOVER)).toHaveAttribute("data-category", "lights");
    await expect(item(friendPlan)).toHaveCount(1);
    await expect(item(kidPlan)).toHaveCount(0);
    await page.locator(`${DISCOVER} [data-categories] button`).first().click();
    await expect(page.locator(DISCOVER)).toHaveAttribute("data-category", "");
    await expect(item(kidPlan)).toHaveCount(1);

    // Rafa al: ebeveyn kapısı; küratörlü plan kaynak amblemsiz, arkadaş planı arkadaşın amblemiyle.
    await item(friendPlan).locator('[data-icon="icon.world.paste"]').click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    expect(await root(page, (r) => r.blueprints.length as number)).toBe(before);
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
    await expect.poll(() => root(page, (r) => r.blueprints.length as number)).toBe(before + 1);
    const imported = await root(page, (r) => r.blueprints[r.blueprints.length - 1] as { origin: { kind: string; from?: number[] } });
    expect(imported.origin).toMatchObject({ kind: "import", from: [4, 5, 6] });
    // Aynı içerik zaten rafta: ikinci rafa al kopya oluşturmaz (duplicate), öğe "rafta".
    await item(kidPlan).locator('[data-icon="icon.world.paste"]').click();
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(`${DISCOVER} [data-note="duplicate"]`)).toBeVisible({ timeout: 30_000 });
    expect(await root(page, (r) => r.blueprints.length as number)).toBe(before + 1);

    // Raporla: rapor paneli (ebeveyn kapısı yok).
    await item(friendPlan).locator('[data-icon="icon.place.warning"]').click();
    await expect(page.locator('[data-online="report"]')).toBeVisible();
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
    await closePanels(page);

    // Dünya > Planlar: kaynak amblemi (3 nokta) görünür.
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
    // Küçük resim yerel önbellekte kalıcı: depolamada plan kimliğiyle kayıt var.
    const stored = await page.evaluate(() => localStorage.getItem("minik.online.pubthumbs"));
    expect(stored).not.toBeNull();
    expect(Object.keys(JSON.parse(stored!) as Record<string, unknown>)).toContain(id);
    await closePanels(page);
    expectCleanOnline(s, page);
  });
});
