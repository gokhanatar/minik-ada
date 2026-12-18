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
 * Browser gameplay tour, part two (docs/66 row 33): photo + parent gate, parcel, Cafe visitor + Notebook,
 * Library/Market/sample island, night + seasonal event. Same rules as `oynanis.spec.ts`.
 */

const HOUSE = "bld.home.house_01";
const CAFE = "bld.community.cafe_01";

test.describe("oynanış 2 @oynanis", () => {
  test.setTimeout(420_000);
  test.use({ actionTimeout: 20_000 });

  test("6. foto + ebeveyn kapısı: foto modu -> çek -> kaydet; paylaşmak kapı ister (yanlış yanıt reddedilir)", async ({ page, baseURL }) => {
    const s = await boot(page, baseURL);
    await richStart(page);
    // Put a subject in the frame: a House (tagged object) is built.
    await placeFromKur(page, HOUSE);
    await deselect(page);
    const cp0 = await root(page, (r) => r.islands[0].cp as number);
    // Capture the photo save payload (subject tags + novelty key); the command still runs as is.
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
    // Payload: tags of the objects in frame (valid format, at most 32) and the active weekly theme key (>= 65536).
    const rec = (await ev(page, () => (window as unknown as Record<string, unknown>)["__photoRec"])) as Array<{ kind: string; ratio: string; subjects: string[]; taskKey?: number }>;
    expect(rec).toHaveLength(1);
    expect(rec[0]!.kind).toBe("island");
    expect(rec[0]!.subjects.length).toBeGreaterThan(0);
    expect(rec[0]!.subjects.length).toBeLessThanOrEqual(32);
    for (const t of rec[0]!.subjects) expect(t).toMatch(/^[a-z][a-z0-9_]{0,31}$/);
    expect(rec[0]!.taskKey).toBeGreaterThanOrEqual(65536);
    // Saved: the save values (CP and counter) increase.
    await expect.poll(() => root(page, (r) => r.islands[0].cp as number)).toBeGreaterThan(cp0);

    // Share: gate window; a wrong answer is rejected (the window stays), the right one passes.
    await page.locator('[data-photo="share"]').click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    await typeGateAnswer(page, GATE_DIALOG, { wrong: true });
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(GATE_DIALOG)).toHaveCount(0);

    // Close the retake window and exit photo mode.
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
    // Try the fogged neighboring parcels in turn: expand the one that opens a card with confirm enabled (some need a milestone).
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
    // Cost paid: Coins or materials decreased.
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

    // The visitor arrives on its own (sim tick) and makes a request.
    await expect.poll(() => visitorAsk(page), { timeout: 90_000 }).not.toBeNull();
    const ask = (await visitorAsk(page))!;

    // Fulfill the request: place the requested objects from Build (the material request is already in stock); then tap the bubble.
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

    // Notebook: the quest bubble collects the ready quest; when the quest ends the bubble opens the Notebook (the HUD Notebook button arrives with a tutorial step).
    for (let i = 0; i < 6 && !(await panelIds(page)).includes("book"); i++) {
      await page.locator("[data-quest-bubble]").first().click();
      await waitFrames(page, 10);
    }
    await expectPanel(page, "book");
    // The Cafe quest (it was ready) was collected: it leaves the active list and the finished count goes up.
    await expect.poll(() => root(page, (r) => (r.quests.active as Array<{ id: string; status: string }>).some((q) => q.id === "qst.build.cafe_01" && q.status === "claimable"))).toBe(false);
    expect(await root(page, (r) => (r.quests.done as number[]).length)).toBeGreaterThan(0);
    // Collection page: placed objects are checked; the tab is opened with a real button.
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

    // Library: the research screen opens and we go back.
    await openBuilding(page, lib);
    await page.locator('.minik-ui section.bld .action[data-action="research"]').click();
    await expect(page.locator(".minik-ui section.bld .research")).toBeVisible();
    await page.locator(".minik-ui section.bld .research .top [data-icon=undo]").click();
    await expect(page.locator(".minik-ui section.bld .actions")).toBeVisible();

    // Market: buy/sell screen.
    await openBuilding(page, market);
    await page.locator('.minik-ui section.bld .action[data-action="sell_surplus"]').click();
    await expect(page.locator(".minik-ui section.bld .market")).toBeVisible();
    await expect(page.locator(".minik-ui section.bld .market .tab").first()).toBeVisible();
    await page.locator(".minik-ui section.bld .market .top [data-icon=undo]").click();
    await expect(page.locator(".minik-ui section.bld .actions")).toBeVisible();
    await ev(page, (m) => m.ctx.ui.close());

    // Sample island: World > Islands > first card -> visit mode -> go home.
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
    // The calendar event is processed on startup/return to foreground: re-evaluated once AS is high enough.
    await ev(page, () => (window as unknown as Record<string, any>)["__minikSky"].events()); // eslint-disable-line @typescript-eslint/no-explicit-any
    await expect.poll(active).toBeGreaterThan(0);
    expect(await leafPiles()).toBeGreaterThan(0);
    // World > Event tab shows the event.
    await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
    await expectPanel(page, "world");
    await page.locator(".minik-ui .world .tabs button").nth(3).click();
    await expect(page.locator('.minik-ui .world [data-pane="event"]')).toBeVisible();
    expect(await page.locator('.minik-ui .world [data-pane="event"] *').count()).toBeGreaterThan(1);
    await ev(page, (m) => m.ctx.ui.close());

    // Winter (outside the event window): the event closes and temporary decorations are removed. In development the device date is given via `?date=`.
    await page.goto("/?engine=webgl&tut=0&lang=tr&date=2028-01-15");
    await page.waitForFunction(() => "__minik" in window, null, { timeout: 90_000 });
    await expect(page.locator(".minik-ui")).toBeVisible();
    await page.waitForFunction(() => Array.from(document.querySelectorAll("#ui > div")).some((el) => /fps/.test(el.textContent ?? "")), null, { timeout: 10_000 }).catch(() => undefined);
    await hideDebugPanel(page);
    await expect.poll(active, { timeout: 30_000 }).toBe(0);
    expect(await leafPiles()).toBe(0);

    // Night: build the Observatory, pick night on the Sky Dial; the lantern (lit object) glows at night.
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
    // When it turns back to day the lanterns go out.
    await page.locator('.minik-ui [data-sky-dial] [data-icon="icon.sky.day"]').click();
    await expect.poll(async () => (await sky()).level, { timeout: 30_000 }).toBeLessThan(0.2);
    expectClean(s);
  });
});

void dispatch;
void sel;
void objects;
void openBuilding;