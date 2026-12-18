import { expect, test } from "@playwright/test";
import { grantPlenty, openGame, setSettings, waitFrames, watch } from "./helpers/game";
import { scanOverflow, type OverflowIssue } from "./helpers/overflow";
import { snap, writeReport } from "./helpers/screenshot";
import { buildAll, resetUi, surfaces } from "./helpers/surfaces";

/**
 * UI gate: overflow scan (docs/66 İP-24; docs/45 §3.15; docs/50). 5 locales (tr, pseudo-long,
 * pseudo-rtl, pseudo-cjk, empty) x (phone 320x568, tablet 768x1024) x text scale 85% / 150% x
 * all panels and overlays (`helpers/surfaces.ts`) + tutorial hints. A single finding turns the test
 * RED; report `e2e-results/overflow-<locale>.json`. If a surface fails to open, the test is red too.
 *
 * To run a single locale: `playwright test e2e/overflow.spec.ts -g "taşma tr"`.
 */
const LOCALES = ["tr", "pseudo-long", "pseudo-rtl", "pseudo-cjk", "empty"] as const;
const VIEWPORTS = [
  { name: "telefon-320x568", width: 320, height: 568 },
  { name: "tablet-768x1024", width: 768, height: 1024 },
] as const;
const SCALES = [85, 150] as const;
// Narrowing for iteration: OVERFLOW_VP=telefon, OVERFLOW_ONLY=ben,defter-quests (default: all).
const VP_FILTER = process.env["OVERFLOW_VP"] ?? "";
const ONLY = (process.env["OVERFLOW_ONLY"] ?? "").split(",").filter(Boolean);

interface Row {
  locale: string;
  viewport: string;
  scale: number;
  state: string;
  issues: OverflowIssue[];
}

function summarize(rows: Row[]): Map<string, string[]> {
  // The same finding repeats across many combinations: one unique row + the combinations where it was seen.
  const seen = new Map<string, string[]>();
  for (const r of rows) {
    for (const i of r.issues) {
      const key = `${i.kind} ${i.el}${i.other ? ` x ${i.other}` : ""} "${i.text}"`;
      seen.set(key, [...(seen.get(key) ?? []), `${r.state}/${r.viewport}/%${r.scale}`]);
    }
  }
  return seen;
}

function finish(locale: string, rows: Row[], extra: string[]): void {
  const totals: Record<string, number> = { clipped: 0, offscreen: 0, overlap: 0 };
  for (const r of rows) for (const i of r.issues) totals[i.kind] = (totals[i.kind] ?? 0) + 1;
  const file = writeReport(`overflow-${locale}`, { generatedAt: new Date().toISOString(), locale, totals, scans: rows.length, rows: rows.filter((r) => r.issues.length).map((r) => ({ ...r, count: r.issues.length })), failures: extra });
  const seen = summarize(rows);
  console.log(`taşma ${locale}: ${seen.size} tekil bulgu, ${rows.reduce((a, r) => a + r.issues.length, 0)} toplam / ${rows.length} tarama -> ${file}`);
  for (const [k, where] of seen) console.log(`  ${k} [${where.length}x: ${where.slice(0, 3).join(", ")}${where.length > 3 ? ", ..." : ""}]`);
  const lines = [...seen].map(([k, where]) => `${k} [${where.slice(0, 3).join(", ")}]`);
  expect([...extra, ...lines], `taşma bulguları (${locale})`).toEqual([]);
}

test.describe("taşma taraması", () => {
  for (const locale of LOCALES) {
    test(`taşma ${locale}`, async ({ page, baseURL }) => {
      test.setTimeout(2_400_000);
      const s = watch(page, baseURL);
      const rows: Row[] = [];
      const failures: string[] = [];
      await page.setViewportSize(VIEWPORTS[0]);
      await openGame(page, { lang: locale, params: { tier: "low" } });
      await grantPlenty(page);
      const uids = await buildAll(page);
      const list = surfaces(uids);
      try {
        for (const vp of VIEWPORTS.filter((v) => v.name.startsWith(VP_FILTER))) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await waitFrames(page, 3);
          for (const surface of list.filter((x) => ONLY.length === 0 || ONLY.includes(x.id))) {
            await resetUi(page);
            try {
              await setSettings(page, { textScale: 100 });
              await surface.open(page);
            } catch (e) {
              failures.push(`açılamadı ${surface.id} (${vp.name}): ${String(e).split("\n")[0]}`);
              continue;
            }
            for (const scale of SCALES) {
              await setSettings(page, { textScale: scale });
              await waitFrames(page, 4);
              const issues = await scanOverflow(page);
              rows.push({ locale, viewport: vp.name, scale, state: surface.id, issues });
              // A screenshot of the state with a finding is kept as evidence (screenshots are expensive on a software renderer).
              if (issues.length) await snap(page, `${locale}_${vp.name}_${scale}_${surface.id}`, { group: "tasma" });
            }
            console.log(`  ${locale} ${vp.name} ${surface.id}: ${rows.filter((r) => r.state === surface.id && r.viewport === vp.name).reduce((a, r) => a + r.issues.length, 0)} bulgu`);
          }
        }
      } finally {
        await setSettings(page, { textScale: 100 }).catch(() => undefined);
      }
      expect(s.errors, s.errors.join("\n")).toEqual([]);
      finish(locale, rows, failures);
    });

    // Tutorial hints (finger ghost, ring, skip button): game with the tutorial on.
    test(`taşma ${locale} öğretici`, async ({ page, baseURL }) => {
      test.setTimeout(900_000);
      const s = watch(page, baseURL);
      const rows: Row[] = [];
      await page.setViewportSize(VIEWPORTS[0]);
      await openGame(page, { lang: locale, params: { tut: "1", tier: "low" } });
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        for (const scale of SCALES) {
          await setSettings(page, { textScale: scale });
          await waitFrames(page, 8);
          const issues = await scanOverflow(page);
          rows.push({ locale, viewport: vp.name, scale, state: "ogretici-ipucu", issues });
          if (issues.length) await snap(page, `${locale}_${vp.name}_${scale}_ogretici`, { group: "tasma" });
        }
      }
      expect(s.errors, s.errors.join("\n")).toEqual([]);
      finish(`${locale}-ogretici`, rows, []);
    });
  }
});
