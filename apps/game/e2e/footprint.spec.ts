import { expect, test, type Page } from "@playwright/test";
import { grantPlenty, openGame, sel, waitFrames, watch } from "./helpers/game";
import { writeReport } from "./helpers/screenshot";
import { resetUi, setTier, surfaces } from "./helpers/surfaces";

/**
 * HUD area budget and touch targets (docs/66 İP-24; "buttons do not take over the screen"):
 *  - idle at 320x568 (freshly opened game): combined area of HUD button boxes (label row included) <= 15%;
 *    opaque body area is written to the report separately,
 *  - touch target >= 48 dp (core bottom bar and confirm buttons >= 64 dp),
 *  - gap between neighboring targets >= 8 dp.
 * Target/spacing checks are mandatory when idle and on the placement strip (the two states children use every session);
 * findings for the Build sheet and the Easy editor are written to the report as "info" and do not fail the test.
 * Report: `e2e-results/footprint-report.json`.
 */
const BUDGET = 0.15;
const MIN_TARGET = 48;
const CORE_TARGET = 64;
const MIN_GAP = 8;
const ENFORCED = ["bosta", "yerlestirme"];
const INFO = ["kur", "editor-easy"];

interface Box {
  label: string;
  kind: "btn" | "ring";
  l: number;
  t: number;
  r: number;
  b: number;
  /** Opaque body (labels and dots excluded). */
  pl: number;
  pt: number;
  pr: number;
  pb: number;
  core: boolean;
}

interface Measure {
  boxes: Box[];
  /** Combined area of opaque bodies / screen. */
  area: number;
  /** Combined area of button boxes (label included) / screen. */
  boxArea: number;
}

async function measure(page: Page): Promise<Measure> {
  // Do not measure before finite animations (coin chip bounce, button press scale) end: scaling temporarily enlarges the box and skews the measurement.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const host = document.querySelector("#ui")!;
    const vis = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width >= 1 && r.height >= 1 && cs.visibility !== "hidden" && cs.display !== "none" && !el.closest(".sr-only");
    };
    const out: Box[] = [];
    for (const el of Array.from(host.querySelectorAll<HTMLElement>("button, .level"))) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      // Opaque body: the plate (.mi-plate), the quest bubble face (.face) or the button itself.
      const body = el.querySelector<HTMLElement>(".mi-plate, .face");
      const pr = (body && vis(body) ? body : el).getBoundingClientRect();
      const core = !!el.closest(".bottom-nav") || el.classList.contains("mi-btn-confirm");
      out.push({ label: el.getAttribute("aria-label") ?? el.className, kind: el.tagName.toLowerCase() === "button" ? "btn" : "ring", l: r.left, t: r.top, r: r.right, b: r.bottom, pl: pr.left, pt: pr.top, pr: pr.right, pb: pr.bottom, core });
    }
    const union = (pick: (b: Box) => [number, number, number, number]) => {
      const grid = new Uint8Array(vw * vh);
      for (const b of out) {
        const [l, t, r, bt] = pick(b);
        for (let y = Math.max(0, Math.floor(t)); y < Math.min(vh, Math.ceil(bt)); y++) for (let x = Math.max(0, Math.floor(l)); x < Math.min(vw, Math.ceil(r)); x++) grid[y * vw + x] = 1;
      }
      let n = 0;
      for (let i = 0; i < grid.length; i++) n += grid[i]!;
      return n / (vw * vh);
    };
    return { boxes: out, area: union((b) => [b.pl, b.pt, b.pr, b.pb]), boxArea: union((b) => [b.l, b.t, b.r, b.b]) };
  });
}

function check(state: string, bx: Box[]): string[] {
  const bad: string[] = [];
  const btns = bx.filter((b) => b.kind === "btn");
  for (const b of btns) {
    const w = b.r - b.l;
    const h = b.b - b.t;
    const min = b.core ? CORE_TARGET : MIN_TARGET;
    if (Math.min(w, h) < min - 0.5) bad.push(`${state}: hedef küçük "${b.label}" ${Math.round(w)}x${Math.round(h)} < ${min}`);
  }
  for (let i = 0; i < btns.length; i++) {
    for (let j = i + 1; j < btns.length; j++) {
      const a = btns[i]!;
      const c = btns[j]!;
      const dx = Math.max(a.l - c.r, c.l - a.r);
      const dy = Math.max(a.t - c.b, c.t - a.b);
      // Nested (container and child) pairs do not count as neighbors.
      const contains = (p: Box, q: Box) => p.l <= q.l && p.t <= q.t && p.r >= q.r && p.b >= q.b;
      if (contains(a, c) || contains(c, a)) continue;
      const gap = dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
      if (gap < MIN_GAP - 0.5) bad.push(`${state}: aralık ${Math.round(gap)} < ${MIN_GAP} "${a.label}" / "${c.label}"`);
    }
  }
  return bad;
}

test.describe("HUD alan bütçesi", () => {
  test("boşta 320x568 HUD <= %15; hedefler >= 48 dp (çekirdek 64), aralık >= 8 dp", async ({ page, baseURL }) => {
    test.setTimeout(900_000);
    const s = watch(page, baseURL);
    await page.setViewportSize({ width: 320, height: 568 });
    await openGame(page, { lang: "tr", params: { tier: "low" } });
    await waitFrames(page, 8);

    const problems: string[] = [];
    const info: string[] = [];
    const report: Record<string, unknown> = {};

    // Freshly opened game: the HUD's initial state (before grantPlenty).
    const idle = await measure(page);
    report["bosta-ilk"] = { alan: idle.area, kutuAlani: idle.boxArea, ogeler: idle.boxes.map((b) => `${b.label} ${Math.round(b.l)},${Math.round(b.t)} ${Math.round(b.r - b.l)}x${Math.round(b.b - b.t)}`) };
    console.log(`HUD alanı (boşta 320x568): opak gövde %${(idle.area * 100).toFixed(1)}, kutular %${(idle.boxArea * 100).toFixed(1)} / bütçe %${BUDGET * 100} (${idle.boxes.length} öğe)`);
    // The real measure is the button box (with label): the child sees the button with its label. Opaque body is informational.
    if (idle.boxArea > BUDGET) problems.push(`boşta HUD alanı (etiketli düğme kutuları) %${(idle.boxArea * 100).toFixed(1)} > %${BUDGET * 100}`);

    // Free tier: Redo appears in every tier only after an undo (docs/14 §3.3); the budget applies unchanged.
    await setTier(page, "free");
    const freeIdle = await measure(page);
    report["bosta-free"] = { alan: freeIdle.area, kutuAlani: freeIdle.boxArea, dugme: freeIdle.boxes.length };
    console.log(`HUD alanı (boşta, serbest kademe): kutular %${(freeIdle.boxArea * 100).toFixed(1)}`);
    if (freeIdle.boxArea > BUDGET) problems.push(`boşta (serbest kademe) HUD alanı %${(freeIdle.boxArea * 100).toFixed(1)} > %${BUDGET * 100}`);
    await setTier(page, "easy");

    await grantPlenty(page);
    await waitFrames(page, 6);
    const list = surfaces({});
    for (const id of [...ENFORCED, ...INFO]) {
      const surface = list.find((x) => x.id === id)!;
      await resetUi(page);
      await surface.open(page);
      await waitFrames(page, 4);
      const m = await measure(page);
      report[id] = { alan: m.area, kutuAlani: m.boxArea, dugme: m.boxes.length };
      const found = check(id, m.boxes);
      if (ENFORCED.includes(id)) problems.push(...found);
      else info.push(...found);
    }
    await resetUi(page);
    await expect(page.locator(sel.nav)).toBeVisible();
    writeReport("footprint-report", { generatedAt: new Date().toISOString(), budget: BUDGET, report, problems, bilgi: info });
    for (const p of problems) console.log(`  ${p}`);
    console.log(`  bilgi (zorunlu değil): ${info.length} bulgu`);
    expect(s.errors, s.errors.join("\n")).toEqual([]);
    expect(problems, problems.join("\n")).toEqual([]);
  });
});
