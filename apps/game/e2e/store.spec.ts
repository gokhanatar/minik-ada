import { expect, test, type Page } from "@playwright/test";
import { openGame, watch, type Session } from "./helpers/game";

/**
 * Store flow (docs/66 İP-03; docs/25 §3.7): fake store (FakeIap) via `?iapdev=1`. Parent gate ->
 * buy -> entitlement unlocks; cancel; pending -> approve; refund -> entitlement removed; entitlement
 * persists after reload; restore. Zero external network requests and zero console errors in every test.
 * The gate question is written in words on the panel; the test reads it from the `store.view` event (a x b).
 */

const SEASIDE = "iap.deco.seaside_01";
const ACTION = "store.action";
const VIEW = "store.view";

interface Gate {
  a: number;
  b: number;
}
interface Handle {
  entitlements: { has(id: string): boolean };
  store: { dispatch(cmd: { type: string; payload: unknown }, origin?: string): { ok: boolean } };
  ctx: { ui: { open(id: string): void; emit(name: string, data: Record<string, unknown>): void; onEvent(fn: (e: { type: string; name?: string; data?: unknown }) => void): () => void } };
}
type Dev = Record<string, unknown>;

async function open(page: Page): Promise<void> {
  await openGame(page, { lang: "tr", params: { iapdev: "1" } });
  await page.evaluate(
    ([view]) => {
      const w = window as unknown as { __minik: Handle; __gate: Gate | null };
      w.__gate = null;
      w.__minik.ctx.ui.onEvent((e) => {
        if (e.type === "custom" && e.name === view) w.__gate = ((e.data as { gate?: Gate | null }).gate ?? null);
      });
      w.__minik.ctx.ui.open("store");
    },
    [VIEW],
  );
  await expect(page.locator('.store[data-status="ready"]')).toBeVisible();
  await expect(page.locator(`.store [data-product="${SEASIDE}"]`)).toBeVisible();
}

const card = (page: Page, id = SEASIDE) => page.locator(`.store [data-product="${id}"]`);
const has = (page: Page, id = SEASIDE) => page.evaluate((i) => (window as unknown as { __minik: Handle }).__minik.entitlements.has(i), id);
const dev = (page: Page, d: Dev) => page.evaluate(([n, op]) => (window as unknown as { __minik: Handle }).__minik.ctx.ui.emit(n as string, { kind: "dev", dev: op as Dev }), [ACTION, d] as const);

/** Solves the gate question: types the product with the digit keys and presses the confirm key. */
async function solveGate(page: Page, delta = 0): Promise<void> {
  await expect(page.locator(".store .gate")).toBeVisible();
  const g = await page.evaluate(() => (window as unknown as { __gate: Gate | null }).__gate);
  expect(g).not.toBeNull();
  for (const d of String(g!.a * g!.b + delta)) await page.locator(".store .gate .pad .key", { hasText: new RegExp(`^${d}$`) }).click();
  await page.locator(".store .gate .key.ok").click();
}

const buy = async (page: Page, id = SEASIDE) => card(page, id).locator("button").click();

test.describe("mağaza (sahte mağaza, ?iapdev=1)", () => {
  let s: Session;
  test.beforeEach(({ page, baseURL }) => {
    s = watch(page, baseURL);
  });
  test.afterEach(() => {
    expect(s.external, s.external.join("\n")).toEqual([]);
    expect(s.errors, s.errors.join("\n")).toEqual([]);
  });

  test("ebeveyn kapısı -> satın al -> hak açılır; yanlış yanıt satın aldırmaz", async ({ page }) => {
    await open(page);
    await expect(card(page)).toHaveAttribute("data-state", "buy");
    await buy(page);
    await solveGate(page, 1);
    // Wrong answer: the gate stays open with a new question, no entitlement.
    await expect(page.locator(".store .gate")).toBeVisible();
    expect(await has(page)).toBe(false);
    await solveGate(page);
    await expect(page.locator('.store [data-notice="success"]')).toBeVisible();
    await expect(card(page)).toHaveAttribute("data-state", "owned");
    expect(await has(page)).toBe(true);
  });

  test("iptal: hak yok, hata ekranı yok, kart satın alınabilir kalır", async ({ page }) => {
    await open(page);
    await dev(page, { op: "script", scenario: "cancel" });
    await buy(page);
    await solveGate(page);
    await expect(page.locator(".store .gate")).toHaveCount(0);
    await expect(page.locator(".store [data-notice]")).toHaveCount(0);
    await expect(card(page)).toHaveAttribute("data-state", "buy");
    expect(await has(page)).toBe(false);
  });

  test("bekleyen (Ask to Buy) -> onay gelince hak açılır", async ({ page }) => {
    await open(page);
    await dev(page, { op: "script", scenario: "pending" });
    await buy(page);
    await solveGate(page);
    await expect(page.locator('.store [data-notice="pending"]')).toBeVisible();
    await expect(card(page)).toHaveAttribute("data-state", "pending");
    expect(await has(page)).toBe(false);
    await dev(page, { op: "approve", id: SEASIDE });
    await expect(card(page)).toHaveAttribute("data-state", "owned");
    expect(await has(page)).toBe(true);
  });

  test("iade: hak kalkar, kart yeniden satın alınabilir", async ({ page }) => {
    await open(page);
    await buy(page);
    await solveGate(page);
    await expect(card(page)).toHaveAttribute("data-state", "owned");
    await dev(page, { op: "refund", id: SEASIDE });
    await expect(card(page)).toHaveAttribute("data-state", "buy");
    expect(await has(page)).toBe(false);
  });

  test("yeniden yükleme sonrası hak kalıcı", async ({ page }) => {
    await open(page);
    await buy(page);
    await solveGate(page);
    await expect(card(page)).toHaveAttribute("data-state", "owned");
    await open(page);
    await expect(card(page)).toHaveAttribute("data-state", "owned");
    // Startup reconciliation reads from the store and does not drop the entitlement.
    await page.waitForTimeout(500);
    expect(await has(page)).toBe(true);
  });

  test("geri yükle: yerelde düşmüş hak, mağazada sahiplik varken geri gelir", async ({ page }) => {
    await open(page);
    await buy(page);
    await solveGate(page);
    await expect(card(page)).toHaveAttribute("data-state", "owned");
    // Local cache loss (e.g. new device): the entitlement drops from the save, the store side keeps ownership.
    const r = await page.evaluate((id) => (window as unknown as { __minik: Handle }).__minik.store.dispatch({ type: "wallet.revokeEntitlement", payload: { id, reason: "revoked", at: Date.now() } }, "system"), SEASIDE);
    expect(r.ok).toBe(true);
    await expect(card(page)).toHaveAttribute("data-state", "buy");
    await page.locator(".store .head button").click();
    await solveGate(page);
    await expect(page.locator('.store [data-notice="restored"]')).toBeVisible();
    await expect(card(page)).toHaveAttribute("data-state", "owned");
    expect(await has(page)).toBe(true);
  });
});
