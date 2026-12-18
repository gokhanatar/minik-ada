import { expect, test, type Page } from "@playwright/test";
import { openGame, waitFrames, watch, type MinikHandle } from "./helpers/game";
import { snap } from "./helpers/screenshot";

/**
 * Error screens and resilience (docs/66 İP-22; plan §7.8): forced startup error, no WebGL2,
 * WebGL context loss/restore, persistent save error icon, memory pressure. A child never sees a stack trace.
 */

type Handle = MinikHandle & {
  engine: { _gl: WebGL2RenderingContext };
  ctx: { loop: { ticks: number }; services: { storage: Record<string, unknown> } };
  save: { snapshot(): Promise<void> };
};

const diagText = (page: Page) => page.evaluate(() => localStorage.getItem("minik.diag.v1") ?? "");

/** Visible text at the root (`.sr-only` and the settings-dependent button label `.mi-label` do not count); must be empty for textlessness. */
const visibleText = (page: Page, root: string) =>
  page.evaluate((r) => {
    const host = document.querySelector<HTMLElement>(r);
    if (!host) return "yok";
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    const out: string[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = (n.textContent ?? "").trim();
      const el = n.parentElement;
      if (!t || !el || el.closest(".sr-only, .mi-label")) continue;
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) out.push(t);
    }
    return out.join("");
  }, root);

test.describe("dayanıklılık @dayaniklilik", () => {
  test("zorlanan açılış hatası: resimli ekran, yığın izi yok, günlüğe yazılır", async ({ page }, info) => {
    await page.addInitScript(() => {
      crypto.randomUUID = () => {
        throw new Error("zorlanan-hata");
      };
    });
    await page.goto("/?engine=webgl&tut=0");
    const screen = page.locator('.mk-fatal[data-health="oops"]');
    await expect(screen).toBeVisible({ timeout: 90_000 });
    await expect(page.locator("pre")).toHaveCount(0);
    expect(await visibleText(page, ".mk-fatal")).toBe("");
    expect(await page.evaluate(() => document.body.innerText.includes("zorlanan-hata"))).toBe(false);
    expect(await diagText(page)).toContain("boot_fatal");
    await snap(page, "acilis-hatasi", { group: "dayaniklilik", info, clean: false });

    // Restore from backup: same as the save recovery screen (flow behind the parent gate).
    await page.locator('[data-health="restore"]').click();
    await expect(page.locator('.mk-boot[data-save="recovery"]')).toBeVisible();

    // Retry reloads the page.
    await page.goto("/?engine=webgl&tut=0");
    await expect(page.locator('.mk-fatal[data-health="oops"]')).toBeVisible({ timeout: 90_000 });
    const reloaded = page.waitForEvent("load");
    await page.locator('[data-health="retry"]').click();
    await reloaded;
  });

  test("WebGL2 yok: desteklenmeyen cihaz ekranı", async ({ page }, info) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        if (/webgl/.test(kind)) return null;
        return (orig as (...a: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof orig;
    });
    await page.goto("/?engine=webgl&tut=0");
    await expect(page.locator('.mk-fatal[data-health="device"]')).toBeVisible({ timeout: 90_000 });
    await expect(page.locator(".mk-fatal button")).toHaveCount(0);
    await expect(page.locator("pre")).toHaveCount(0);
    expect(await visibleText(page, ".mk-fatal")).toBe("");
    await snap(page, "cihaz-desteklenmiyor", { group: "dayaniklilik", info, clean: false });
  });

  test("WebGL bağlam kaybı: oyun duraklar, geri gelince toparlanır", async ({ page, baseURL }, info) => {
    const s = watch(page, baseURL);
    await openGame(page);
    // While lost, getExtension returns null: the extension object is fetched beforehand.
    await page.evaluate(() => {
      const gl = (window as unknown as { __minik: Handle }).__minik.engine._gl;
      (window as unknown as { __lose: unknown }).__lose = gl.getExtension("WEBGL_lose_context");
    });
    const lose = (what: "loseContext" | "restoreContext") =>
      page.evaluate((w) => (window as unknown as { __lose: Record<string, () => void> }).__lose[w]!(), what);
    const ticks = () => page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.ctx.loop.ticks);

    await lose("loseContext");
    const paused = page.locator('[data-health="paused"]');
    await expect(paused).toBeVisible();
    expect(await visibleText(page, '[data-health="paused"]')).toBe("");
    await snap(page, "baglam-kaybi", { group: "dayaniklilik", info });
    const t0 = await ticks();
    await page.waitForTimeout(600);
    expect(await ticks(), "kayıpken oyun saati ilerlemez").toBe(t0);
    expect(await diagText(page)).toContain("context_lost");

    await lose("restoreContext");
    await expect(paused).toBeHidden();
    await expect.poll(ticks, { timeout: 20_000 }).toBeGreaterThan(t0);
    await waitFrames(page, 5);
    const r = await page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.scene.getActiveMeshes().length);
    expect(r).toBeGreaterThan(0);
    expect(s.errors.filter((e) => !/CONTEXT_LOST|context lost/i.test(e)), s.errors.join("\n")).toEqual([]);
  });

  test("kayıt hatası: HUD'da kalıcı ikon, başarılı yazmayla kalkar", async ({ page }, info) => {
    await openGame(page);
    const icon = page.locator('[data-tut="slot.health.persist"]');
    await expect(icon).toHaveCount(0);
    await page.evaluate(() => {
      const st = (window as unknown as { __minik: Handle }).__minik.ctx.services.storage;
      (window as unknown as { __w: unknown }).__w = st["write"];
      st["write"] = async () => ({ ok: false, error: { code: "io" } });
    });
    await page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.save.snapshot());
    await expect(icon).toBeVisible();
    expect(await visibleText(page, '[data-tut="slot.health.persist"]')).toBe("");
    await snap(page, "kayit-hatasi", { group: "dayaniklilik", info });

    // Writing recovers; tapping the icon retries and it disappears.
    await page.evaluate(() => {
      (window as unknown as { __minik: Handle }).__minik.ctx.services.storage["write"] = (window as unknown as { __w: unknown }).__w;
    });
    await icon.click();
    await expect(icon).toHaveCount(0);
  });

  test("bellek baskısı: arka plana geçişte önbellekler boşalır", async ({ page }) => {
    await openGame(page);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect.poll(() => diagText(page)).toContain("memory_trim");
  });
});
