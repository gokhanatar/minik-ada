import { expect, test } from "@playwright/test";
import { grantPlenty, openGame, sel, setSettings, waitFrames, watch } from "./helpers/game";
import { scanOverflow, type OverflowIssue } from "./helpers/overflow";
import { snap, writeReport } from "./helpers/screenshot";

/**
 * Taşma taraması (docs/66 İP-17 madde 3; docs/45 §3.15; docs/50): tr + 3 sahte dil x
 * (telefon 320x568, tablet 768x1024) x metin ölçeği %85 / %150. Her birleşimde iki durum taranır:
 * alt çubuk (boşta) ve Kur sayfası açık + yerleştirme şeridi. Bulgular test başarısızlığı değil
 * rapordur (`e2e-results/overflow-report.json`); hedef sıfır bulgu, düzeltmeler UI sahibinde.
 */
const LOCALES = ["tr", "pseudo-long", "pseudo-rtl", "pseudo-cjk"] as const;
const VIEWPORTS = [
  { name: "telefon-320x568", width: 320, height: 568 },
  { name: "tablet-768x1024", width: 768, height: 1024 },
] as const;
const SCALES = [85, 150] as const;

interface Row {
  locale: string;
  viewport: string;
  scale: number;
  state: string;
  issues: OverflowIssue[];
}

const rows: Row[] = [];

test.describe("taşma taraması", () => {
  for (const locale of LOCALES) {
    test(`taşma ${locale}`, async ({ page, baseURL }) => {
      test.setTimeout(900_000);
      const s = watch(page, baseURL);
      await page.setViewportSize(VIEWPORTS[0]);
      await openGame(page, { lang: locale });
      await grantPlenty(page);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        for (const scale of SCALES) {
          await setSettings(page, { textScale: scale });
          await waitFrames(page, 4);
          const tag = `${locale}_${vp.name}_${scale}`;
          // Bulgu olan durumun ekran görüntüsü kanıt olarak saklanır (yazılım işleyicide görüntü pahalı).
          const scan = async (state: string) => {
            const issues = await scanOverflow(page);
            rows.push({ locale, viewport: vp.name, scale, state, issues });
            if (issues.length) await snap(page, `${tag}_${state}`, { group: "tasma" });
          };
          // 1) Boşta: HUD + alt çubuk.
          await scan("bosta");
          // 2) Kur sayfası açık.
          await page.locator(sel.navButtons).first().click();
          await expect(page.locator(sel.sheet)).toBeVisible();
          await waitFrames(page, 4);
          await scan("kur");
          // 3) Yerleştirme şeridi (hayalet): onay/iptal + durum.
          await page.locator(`${sel.tiles}:not(.locked):not(.placed)`).first().click();
          await expect(page.locator(sel.confirm)).toBeVisible();
          await waitFrames(page, 4);
          await scan("yerlestirme");
          await page.locator(sel.cancel).click();
          await expect(page.locator(sel.nav)).toBeVisible();
          if (await page.locator(sel.sheet).isVisible()) {
            await page.locator(".minik-ui .sheet .close button").click({ timeout: 30_000 });
            await expect(page.locator(sel.sheet)).toBeHidden();
          }
        }
      }
      expect(s.errors, s.errors.join("\n")).toEqual([]);
    });
  }

  // Dil başına rapor: test yarıda kalsa da o ana kadarki taramalar yazılır.
  test.afterEach(({ browserName: _b }, info) => {
    const locale = info.title.replace("taşma ", "");
    const mine = rows.filter((r) => r.locale === locale);
    const file = writeReport(`overflow-${locale}`, { generatedAt: new Date().toISOString(), locale, totals: totals(mine), rows: mine.map((r) => ({ ...r, count: r.issues.length })) });
    info.annotations.push({ type: "taşma", description: `${locale}: ${mine.reduce((a, r) => a + r.issues.length, 0)} bulgu / ${mine.length} tarama` });
    // Aynı bulgu birçok birleşimde tekrarlanır: tekil satır + hangi birleşimlerde görüldüğü.
    const seen = new Map<string, string[]>();
    for (const r of mine) {
      for (const i of r.issues) {
        const key = `${i.kind} ${i.el}${i.other ? ` x ${i.other}` : ""} "${i.text}"`;
        seen.set(key, [...(seen.get(key) ?? []), `${r.viewport}/%${r.scale}/${r.state}`]);
      }
    }
    console.log(`taşma ${locale}: ${seen.size} tekil bulgu -> ${file}`);
    for (const [k, where] of seen) console.log(`  ${k} [${where.length}x: ${where.slice(0, 3).join(", ")}${where.length > 3 ? ", ..." : ""}]`);
  });
});

function totals(list: Row[]): Record<string, number> {
  const t: Record<string, number> = { clipped: 0, offscreen: 0, overlap: 0 };
  for (const r of list) for (const i of r.issues) t[i.kind] = (t[i.kind] ?? 0) + 1;
  return t;
}
