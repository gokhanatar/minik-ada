import { expect, test, type Page } from "@playwright/test";
import { grantPlenty, openGame, sel, waitFrames, watch } from "./helpers/game";
import { writeReport } from "./helpers/screenshot";
import { resetUi, setTier, surfaces } from "./helpers/surfaces";

/**
 * HUD alan bütçesi ve dokunma hedefleri (docs/66 İP-24; "düğmeler alanı kaplamaz"):
 *  - boşta 320x568 (yeni açılmış oyun): HUD düğme kutularının (etiket satırı dahil) birleşik alanı <= %15;
 *    opak gövde alanı rapora ayrıca yazılır,
 *  - dokunma hedefi >= 48 dp (çekirdek alt çubuk ve onay düğmeleri >= 64 dp),
 *  - komşu hedefler arası boşluk >= 8 dp.
 * Hedef/aralık denetimi boşta ve yerleştirme şeridinde (çocukların her oturumda kullandığı iki durum)
 * zorunludur; Kur sayfası ve Kolay editör için bulgular raporda "bilgi" olarak yazılır, testi bozmaz.
 * Rapor: `e2e-results/footprint-report.json`.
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
  /** Opak gövde (etiket ve noktalar hariç). */
  pl: number;
  pt: number;
  pr: number;
  pb: number;
  core: boolean;
}

interface Measure {
  boxes: Box[];
  /** Opak gövdelerin birleşik alanı / ekran. */
  area: number;
  /** Düğme kutularının (etiket dahil) birleşik alanı / ekran. */
  boxArea: number;
}

async function measure(page: Page): Promise<Measure> {
  // Sonlu animasyonlar (sikke çipinin sıçraması, düğme basış ölçeği) bitmeden ölçülmez: ölçek kutuyu geçici büyütür ve ölçüm oynar.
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
      // Opak gövde: tabaka (.mi-plate), görev balonu yüzü (.face) ya da düğmenin kendisi.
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
      // İç içe (kap ve çocuk) çiftler komşu sayılmaz.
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

    // Yeni açılmış oyun: HUD'un ilk hali (grantPlenty'den önce).
    const idle = await measure(page);
    report["bosta-ilk"] = { alan: idle.area, kutuAlani: idle.boxArea, ogeler: idle.boxes.map((b) => `${b.label} ${Math.round(b.l)},${Math.round(b.t)} ${Math.round(b.r - b.l)}x${Math.round(b.b - b.t)}`) };
    console.log(`HUD alanı (boşta 320x568): opak gövde %${(idle.area * 100).toFixed(1)}, kutular %${(idle.boxArea * 100).toFixed(1)} / bütçe %${BUDGET * 100} (${idle.boxes.length} öğe)`);
    // Asıl ölçü düğme kutusu (etiketli): çocuk düğmeyi etiketiyle görür. Opak gövde bilgi amaçlı.
    if (idle.boxArea > BUDGET) problems.push(`boşta HUD alanı (etiketli düğme kutuları) %${(idle.boxArea * 100).toFixed(1)} > %${BUDGET * 100}`);

    // Serbest kademe: Geri al yanında Yinele de hep görünür (Kolay Yapı'da yalnız geri alınca); bilgi olarak raporlanır.
    await setTier(page, "free");
    const freeIdle = await measure(page);
    report["bosta-free"] = { alan: freeIdle.area, kutuAlani: freeIdle.boxArea, dugme: freeIdle.boxes.length };
    console.log(`HUD alanı (boşta, serbest kademe): kutular %${(freeIdle.boxArea * 100).toFixed(1)}`);
    if (freeIdle.boxArea > BUDGET) info.push(`boşta (serbest kademe) HUD alanı %${(freeIdle.boxArea * 100).toFixed(1)} > %${BUDGET * 100}`);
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
