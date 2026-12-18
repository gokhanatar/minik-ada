import { expect, test, type Page } from "@playwright/test";
import { boot, closePanels, expectPanel, GATE_DIALOG, richStart, typeGateAnswer } from "./helpers/oynanis";

/**
 * Online layer (B2): neutral age screen flow. This spec runs only with `playwright.online.config.ts`
 * (`VITE_ONLINE=1` + emulator config + flag override; NO real Firebase, no server calls: the age screen is local).
 * That the age screen NEVER appears in the default build is tested by `yakinda.spec.ts` and `network.spec.ts`.
 * With `MINIK_E2E_AUDIENCE=kids` the same spec tests Kids Category mode (screen skipped, under-13 rules for everyone).
 */
const KIDS = (process.env["MINIK_E2E_AUDIENCE"] ?? "mixed") === "kids";
const KEY = "minik.online.agegate";
const AGE = '[data-online="agegate"]';

/** World -> Friends tab -> Account button (present when the online layer is set up). */
async function openAccount(page: Page): Promise<void> {
  await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
  await expectPanel(page, "world");
  await page.locator('.minik-ui .world .tabs [data-icon="icon.world.friends"]').click();
  await page.locator('.minik-ui [data-pane="friends"] [data-icon="icon.nav.me"]').click();
}

const stored = (page: Page): Promise<string | null> => page.evaluate((k) => localStorage.getItem(k), KEY);

test.describe(KIDS ? "çevrim içi: kids kipi" : "çevrim içi: karma kitle", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
  });

  if (KIDS) {
    test("kids kipinde yaş ekranı hiç çıkmaz; hesap paneli doğrudan açılır; cihazda yaş verisi yok", async ({ page, baseURL }) => {
      await boot(page, baseURL, { lang: "tr" });
    await richStart(page);
      await openAccount(page);
      await expect(page.locator('[data-online="account"]')).toBeVisible();
      await expect(page.locator(AGE)).toHaveCount(0);
      expect(await stored(page)).toBeNull();
      // There is no change-age button either (under-13 rules for everyone).
      await expect(page.locator('[data-online="account"] [data-icon="icon.book.gift"]')).toHaveCount(0);
    });
    return;
  }

  test("ilk çevrim içi açılışta tarafsız yaş ekranı: yönlendirme yok, yalnızca bant saklanır, sonra istenen panel açılır", async ({ page, baseURL }) => {
    await boot(page, baseURL, { lang: "tr" });
    await richStart(page);
    expect(await stored(page)).toBeNull();
    await openAccount(page);

    // The age screen appeared; the account panel not yet.
    await expect(page.locator(AGE)).toBeVisible();
    await expect(page.locator('[data-online="account"]')).toHaveCount(0);

    // No nudging: no preselection, the confirm button is dormant before a choice; the order is fixed ascending 4..99.
    await expect(page.locator(`${AGE} [role="option"][aria-selected="true"]`)).toHaveCount(0);
    await expect(page.locator(`${AGE} [data-icon="confirm"]`)).toHaveAttribute("aria-disabled", "true");
    const ages = await page.locator(`${AGE} [role="option"]`).evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset["age"])));
    expect(ages[0]).toBe(4);
    expect(ages[ages.length - 1]).toBe(99);
    expect([...ages].sort((a, b) => a - b)).toEqual(ages);
    // Icon-based/countable for children 4+: young ages have counting dots.
    expect(await page.locator(`${AGE} [data-age="6"] .dotrow i`).count()).toBe(6);

    // Cannot confirm without choosing (no band is written).
    await page.locator(`${AGE} [data-icon="confirm"]`).click({ force: true });
    expect(await stored(page)).toBeNull();

    // 14 -> 13_15. Only the band (+ coarse country) is written to the device; no age number.
    await page.locator(`${AGE} [data-age="14"]`).click();
    await expect(page.locator(`${AGE} [data-age="14"]`)).toHaveAttribute("aria-selected", "true");
    await page.locator(`${AGE} [data-icon="confirm"]`).click();
    await expect(page.locator('[data-online="account"]')).toBeVisible();
    await expect(page.locator(AGE)).toHaveCount(0);
    const raw = await stored(page);
    expect(JSON.parse(raw!)).toEqual({ v: 1, band: "13_15", country: null });
    expect(raw).not.toContain("14");

    // Not asked again on the second launch.
    await closePanels(page);
    await openAccount(page);
    await expect(page.locator('[data-online="account"]')).toBeVisible();
    await expect(page.locator(AGE)).toHaveCount(0);
  });

  test("yaş değiştirme ebeveyn kapısı arkasında; yeni bant yazılır, ardından ebeveyn onayı paneli (yetişkinde kendi onayı modu)", async ({ page, baseURL }) => {
    await boot(page, baseURL, { lang: "tr" });
    await richStart(page);
    await openAccount(page);
    await page.locator(`${AGE} [data-age="7"]`).click();
    await page.locator(`${AGE} [data-icon="confirm"]`).click();
    await expect(page.locator('[data-online="account"]')).toBeVisible();
    expect(JSON.parse((await stored(page))!)).toMatchObject({ band: "under_13" });
    await expect(page.locator('[data-online="account"] [data-icon="icon.book.gift"]')).toBeVisible();

    // It does not change without the gate; after passing the gate the old band is deleted and the age screen reopens.
    await page.locator('[data-online="account"] [data-icon="icon.book.gift"]').click();
    await expect(page.locator(GATE_DIALOG)).toBeVisible();
    await typeGateAnswer(page, GATE_DIALOG);
    await expect(page.locator(AGE)).toBeVisible();
    expect(await stored(page)).toBeNull();
    await page.locator(`${AGE} [data-age="30"]`).click();
    await page.locator(`${AGE} [data-icon="confirm"]`).click();
    expect(JSON.parse((await stored(page))!)).toMatchObject({ band: "adult" });
    // Adult: the parent area panel opens and they give consent themselves.
    await expect(page.locator('[data-online="consent"]')).toBeVisible();
    await expect(page.locator('[data-online="consent"]')).toHaveAttribute("data-mode", "self");
    await expect(page.locator('[data-online="consent"] [data-contact]')).toHaveCount(0);
  });
});
