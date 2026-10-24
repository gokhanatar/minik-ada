import { expect, test } from "@playwright/test";
import { hideDebugPanel, sel, waitFrames } from "./helpers/game";
import {
  boot,
  deselect,
  dispatch,
  expectClean,
  expectPanel,
  GATE_DIALOG,
  moveNearShore,
  objects,
  openBuilding,
  panelIds,
  placeFromKur,
  pressSlot,
  richStart,
  root,
  tapAt,
  tapBubble,
  typeGateAnswer,
  visitorAsk,
} from "./helpers/oynanis";
import { ev } from "./helpers/surfaces";

/**
 * Tarayıcı oynanış turu, ikinci bölüm (docs/66 satır 33): foto + ebeveyn kapısı, parsel, Kafe ziyaretçi + Defter,
 * Kütüphane/Pazar/örnek ada, gece + mevsim etkinliği. Kurallar `oynanis.spec.ts` ile aynı.
 */

const HOUSE = "bld.home.house_01";
const CAFE = "bld.community.cafe_01";

test.describe("oynanış 2 @oynanis", () => {
  test.setTimeout(420_000);
  test.use({ actionTimeout: 20_000 });

  test("6. foto + ebeveyn kapısı: foto modu -> çek -> kaydet; paylaşmak kapı ister (yanlış yanıt reddedilir)", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    // Kadrajda konu olsun: bir Ev (etiketli nesne) kurulur.
    await placeFromKur(page, HOUSE);
    await deselect(page);
    const cp0 = await root(page, (r) => r.islands[0].cp as number);
    // Foto kaydı yükünü yakala (konu etiketleri + yenilik anahtarı); komut yine olduğu gibi çalışır.
    await ev(page, (m) => {
      const w = window as unknown as Record<string, unknown>;
      w["__photoRec"] = [];
      const orig = m.store.dispatch.bind(m.store);
      m.store.dispatch = (c: { type: string; payload: unknown }, ...rest: unknown[]) => {
        if (c.type === "photo.record") (w["__photoRec"] as unknown[]).push(JSON.parse(JSON.stringify(c.payload)));
        return orig(c, ...rest);
      };
    });
    await page.locator("[data-photo-entry] button").click();
    await expect(page.locator("[data-photo-root]")).toBeVisible();
    await page.locator('[data-photo="shutter"]').click();
    await expect(page.locator('[data-photo="review"]')).toBeVisible({ timeout: 90_000 });
    // Yük: kadrajdaki nesnelerin etiketleri (geçerli biçim, en çok 32) ve etkin haftalık temanın anahtarı (>= 65536).
    const rec = (await ev(page, () => (window as unknown as Record<string, unknown>)["__photoRec"])) as Array<{ kind: string; ratio: string; subjects: string[]; taskKey?: number }>;
    expect(rec).toHaveLength(1);
    expect(rec[0]!.kind).toBe("island");
    expect(rec[0]!.subjects.length).toBeGreaterThan(0);
    expect(rec[0]!.subjects.length).toBeLessThanOrEqual(32);
    for (const t of rec[0]!.subjects) expect(t).toMatch(/^[a-z][a-z0-9_]{0,31}$/);
    expect(rec[0]!.taskKey).toBeGreaterThanOrEqual(65536);
    // Kaydedildi: kayıt değeri (CP ve sayaç) artar.
    await expect.poll(() => root(page, (r) => r.islands[0].cp as number)).toBeGreaterThan(cp0);

    // Paylaş: kapı penceresi; yanlış yanıt reddedilir (pencere sürer), doğrusu geçirir.
    await page.locator('[data-photo="share"]').click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    await typeGateAnswer(page, GATE_DIALOG, { wrong: true });
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);

    // Tekrar çek penceresini kapat, fotoğraf modundan çık.
    await page.locator('[data-photo="retake"]').click();
    await expect(page.locator('[data-photo="review"]')).toHaveCount(0);
    await page.locator("[data-photo-root] button").first().click();
    await expect(page.locator("[data-photo-root]")).toBeHidden();
    expectClean(s);
  });

  test("7. parsel: genişlet (bedel öde) -> yeni parsel açılır", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    const parcels = () => root(page, (r) => r.islands[0].parcels.length as number);
    const n0 = await parcels();
    const sikke0 = await root(page, (r) => r.wallet.currencies as Record<string, number>);
    // Sisli komşu parselleri sırayla dene: kartı açan, onayı açık olanı genişlet (bazıları kilometre taşı ister).
    await pressSlot(page, "overview");
    await expect.poll(() => ev(page, (m) => m.ctx.rig.mode as string)).toBe("overview");
    await waitFrames(page, 60);
    const frontier = await ev(page, () => (window as unknown as Record<string, any>)["__minikParcels"].frontier() as Array<{ px: number; pz: number }>); // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(frontier.length).toBeGreaterThan(0);
    let opened = false;
    for (const f of frontier) {
      const pt = await ev(
        page,
        (m, a: { px: number; pz: number }) => {
          m.placement.syncProjector?.();
          return m.placement.proj.project((a.px + 0.5) * 8, 0.3, (a.pz + 0.5) * 8) as { x: number; y: number };
        },
        f,
      );
      if (pt.x < 8 || pt.y < 8 || pt.x > 1272 || pt.y > 792) continue;
      await tapAt(page, pt.x, pt.y);
      const card = page.locator("[data-parcel-card]");
      if (!(await card.isVisible().catch(() => false))) continue;
      const ok = card.locator(".actions .mi-btn-confirm");
      if ((await ok.getAttribute("aria-disabled")) === "true") {
        await card.locator(".actions .mi-btn-cancel").click();
        continue;
      }
      await ok.click({ force: true });
      opened = true;
      break;
    }
    expect(opened, "açılabilir bir komşu parsel bulunmalı").toBe(true);
    await expect.poll(parcels).toBe(n0 + 1);
    await expectPanel(page, "parcels", false);
    // Bedel ödendi: Sikke ya da malzeme azaldı.
    const after = await root(page, (r) => r.wallet.currencies as Record<string, number>);
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(sikke0));
    expectClean(s);
  });

  test("8. Kafe ziyaretçi + Defter: ziyaretçi gelir, istek tamamlanır, Defter işaretlenir", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    await placeFromKur(page, HOUSE);
    await deselect(page);
    await placeFromKur(page, CAFE);
    await deselect(page);

    // Ziyaretçi kendiliğinden gelir (sim tiki) ve istek sunar.
    await expect.poll(() => visitorAsk(page), { timeout: 90_000 }).not.toBeNull();
    const ask = (await visitorAsk(page))!;

    // İsteği karşıla: istenen nesneleri Kur'dan yerleştir (malzeme isteği zaten stokta); sonra balona dokun.
    for (const o of ask.objectives) {
      for (let i = 0; i < o.count; i++) {
        const ref = o.id ?? ask.picture;
        const uid = await placeFromKur(page, ref);
        await deselect(page);
        if (ask.near) await moveNearShore(page, uid);
      }
    }
    const foundBefore = await root(page, (r) => (r.collections.found as number[]).length);
    await expect
      .poll(
        async () => {
          if ((await visitorAsk(page)) === null) return true;
          await tapBubble(page, ask.key);
          await waitFrames(page, 10);
          return (await visitorAsk(page)) === null;
        },
        { timeout: 90_000, intervals: [500] },
      )
      .toBe(true);
    expect(foundBefore).toBeGreaterThan(0);
    expect(await root(page, (r) => r.npcs.some((n: { requestsDone: number }) => n.requestsDone > 0))).toBe(true);

    // Defter: görev balonu hazır görevi toplar; görev bitince balon Defter'i açar (HUD'da Defter düğmesi öğretici adımıyla gelir).
    for (let i = 0; i < 6 && !(await panelIds(page)).includes("book"); i++) {
      await page.locator("[data-quest-bubble]").first().click();
      await waitFrames(page, 10);
    }
    await expectPanel(page, "book");
    // Kafe görevi (hazırdı) toplandı: etkin listeden çıkar, biten sayısı artar.
    await expect.poll(() => root(page, (r) => (r.quests.active as Array<{ id: string; status: string }>).some((q) => q.id === "qst.build.cafe_01" && q.status === "claimable"))).toBe(false);
    expect(await root(page, (r) => (r.quests.done as number[]).length)).toBeGreaterThan(0);
    // Koleksiyon sayfası: yerleştirilen nesneler işaretli; sekme gerçek düğmeyle açılır.
    await page.locator('[data-book] .tabs [data-icon="icon.book.sticker"]').click();
    await expect(page.locator('[data-book] [data-pane="collection"]')).toBeVisible();
    expect(await root(page, (r) => (r.collections.found as number[]).length)).toBeGreaterThan(0);
    expectClean(s);
  });

  test("9. Kütüphane / Pazar / örnek ada: aç, gez, dön (ağ isteği 0)", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    const lib = await placeFromKur(page, "bld.knowledge.library_01");
    await deselect(page);
    const market = await placeFromKur(page, "bld.community.market_01");
    await deselect(page);

    // Kütüphane: araştırma ekranı açılır, geri dönülür.
    await openBuilding(page, lib);
    await page.locator('.minik-ui section.bld .action[data-action="research"]').click();
    await expect(page.locator(".minik-ui section.bld .research")).toBeVisible();
    await page.locator(".minik-ui section.bld .research .top [data-icon=undo]").click();
    await expect(page.locator(".minik-ui section.bld .actions")).toBeVisible();

    // Pazar: alım/satım ekranı.
    await openBuilding(page, market);
    await page.locator('.minik-ui section.bld .action[data-action="sell_surplus"]').click();
    await expect(page.locator(".minik-ui section.bld .market")).toBeVisible();
    await expect(page.locator(".minik-ui section.bld .market .tab").first()).toBeVisible();
    await page.locator(".minik-ui section.bld .market .top [data-icon=undo]").click();
    await expect(page.locator(".minik-ui section.bld .actions")).toBeVisible();
    await ev(page, (m) => m.ctx.ui.close());

    // Örnek ada: Dünya > Adalar > ilk kart -> ziyaret kipi -> eve dön.
    const visiting = () => ev(page, (m) => !!m.ctx.services.visit.active);
    expect(await visiting()).toBe(false);
    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await expectPanel(page, "world");
    await page.locator('.minik-ui .world [data-pane="islands"] .card').first().click();
    await expect.poll(visiting).toBe(true);
    await waitFrames(page, 30);
    await page.locator('.minik-ui [data-tut="slot.visit.home"]').click();
    await expect.poll(visiting).toBe(false);
    expectClean(s);
  });

  test("10. gece + mevsim etkinliği: ?date= ile hasat etkinliği açılır/kapanır; gece fenerleri yanar", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL, { params: { date: "2027-10-24" } });
    await richStart(page);
    const active = () => root(page, (r) => ((r.events.instances ?? []) as Array<{ state: string }>).filter((i) => i.state === "active").length as number);
    const leafPiles = () => root(page, (r) => (r.islands[0].objects as number[][]).filter((o) => String(r.idTable[o[1]!]).startsWith("deco.event.")).length as number);
    // Takvim etkinliği açılış/ön plan dönüşünde işlenir: AS yetince yeniden değerlendirilir.
    await ev(page, () => (window as unknown as Record<string, any>)["__minikSky"].events()); // eslint-disable-line @typescript-eslint/no-explicit-any
    await expect.poll(active).toBeGreaterThan(0);
    expect(await leafPiles()).toBeGreaterThan(0);
    // Dünya > Etkinlik sekmesi etkinliği gösterir.
    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await expectPanel(page, "world");
    await page.locator(".minik-ui .world .tabs button").nth(3).click();
    await expect(page.locator('.minik-ui .world [data-pane="event"]')).toBeVisible();
    expect(await page.locator('.minik-ui .world [data-pane="event"] *').count()).toBeGreaterThan(1);
    await ev(page, (m) => m.ctx.ui.close());

    // Kış (etkinlik penceresi dışı): etkinlik kapanır, geçici süsler kalkar. Cihaz tarihi geliştirmede `?date=` ile verilir.
    await page.goto("/?engine=webgl&tut=0&lang=tr&date=2028-01-15");
    await page.waitForFunction(() => "__minik" in window, null, { timeout: 90_000 });
    await expect(page.locator(".minik-ui")).toBeVisible();
    await page.waitForFunction(() => Array.from(document.querySelectorAll("#ui > div")).some((el) => /fps/.test(el.textContent ?? "")), null, { timeout: 10_000 }).catch(() => undefined);
    await hideDebugPanel(page);
    await expect.poll(active, { timeout: 30_000 }).toBe(0);
    expect(await leafPiles()).toBe(0);

    // Gece: Gözlemevi kur, Gök Kadranı'ndan gece seç; fener (ışıklı nesne) gece yanar.
    await richStart(page);
    const obs = await placeFromKur(page, "bld.knowledge.observatory_01");
    await deselect(page);
    const lampRef = await ev(page, (m) => (m.ctx.content.withPrefix("deco") as string[]).find((id) => ((m.ctx.content.get(id).tags as string[] | undefined) ?? []).includes("light") && m.ctx.content.get(id).recipe === undefined) as string | undefined);
    const lamp = await placeFromKur(page, lampRef ?? "deco.light.street_lamp_01");
    await deselect(page);
    expect(obs).toBeGreaterThan(0);
    expect(lamp).toBeGreaterThan(0);
    await pressSlot(page, "sky");
    await expectPanel(page, "sky");
    await page.locator('.minik-ui [data-sky-dial] [data-icon="icon.sky.night"]').click();
    const sky = () => ev(page, () => {
      const k = (window as unknown as Record<string, any>)["__minikSky"]; // eslint-disable-line @typescript-eslint/no-explicit-any
      return { phase: k.state().phase as string, lamps: k.sky.lampPts.length as number, level: (k.sky.cur?.lamps ?? 0) as number };
    });
    await expect.poll(async () => (await sky()).phase).toBe("night");
    await expect.poll(async () => (await sky()).lamps).toBeGreaterThan(0);
    await expect.poll(async () => (await sky()).level, { timeout: 30_000 }).toBeGreaterThan(0.5);
    // Gündüze dönünce fenerler söner.
    await page.locator('.minik-ui [data-sky-dial] [data-icon="icon.sky.day"]').click();
    await expect.poll(async () => (await sky()).level, { timeout: 30_000 }).toBeLessThan(0.2);
    expectClean(s);
  });
});

void dispatch;
void sel;
void objects;
void openBuilding;