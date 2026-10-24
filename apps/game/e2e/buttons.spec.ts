import { expect, test, type Page } from "@playwright/test";
import { armProbe, coverOf, settleAnimations, listButtons, reacted, readProbe } from "./helpers/buttons";
import { grantPlenty, openGame, waitFrames, watch } from "./helpers/game";
import { writeReport } from "./helpers/screenshot";
import { buildAll, ev, resetUi, surfaces, type Surface } from "./helpers/surfaces";

/**
 * Düğme tarayıcısı (docs/66 İP-24; "çalışmayan düğme yok"): her yüzeyde (panel, kaplama, mod) görünen
 * HER düğmeye gerçek fare tıklamasıyla basar. Her basış ya görünür bir değişiklik (kayıt, panel,
 * DOM) ya da uykudaki düğmede "olmadı" geri bildirimi (sallanma/ses) üretmelidir. Tepkisiz düğme,
 * başka bir öğenin kapattığı düğme ve konsol hatası testi KIRMIZI yapar.
 * Rapor: `e2e-results/buttons-report.json`.
 *
 * Yalnız bir yüzey için: `BUTTONS_ONLY=ben,defter-quests playwright test e2e/buttons.spec.ts`.
 */
const only = (process.env["BUTTONS_ONLY"] ?? "").split(",").filter(Boolean);

async function stateKey(page: Page): Promise<string> {
  return ev(page, (m) => `${m.ctx.ui.panels.list.map((p: { id: string }) => p.id).join(",")}|${m.ui.model.sheet}|${m.photo?.active ? "foto" : ""}|${m.ui.model.placement?.mode ?? ""}|${m.ui.model.help ? "yardim" : ""}`);
}

test.describe("düğme tarayıcısı", () => {
  test("her yüzeyde her görünür düğme tepki verir; konsol 0 hata", async ({ page, baseURL }) => {
    test.setTimeout(3_000_000);
    const s = watch(page, baseURL);
    await page.setViewportSize({ width: 320, height: 568 });
    await openGame(page, { lang: "tr", params: { tier: "low" } });
    await grantPlenty(page);
    const uids = await buildAll(page);
    // Yenilemeye yol açan yüzey en sona alınır: yenileme sonrası kurulan yeni oyunda uid'ler değişir, sonraki yüzeyler eski uid'lerle açılmasın.
    const RELOAD_OK = new Set(["duraklat"]);
    const list: Surface[] = surfaces(uids)
      .filter((x) => only.length === 0 || only.includes(x.id))
      .sort((a, b) => Number(RELOAD_OK.has(a.id)) - Number(RELOAD_OK.has(b.id)));

    // Sayfayı yenileyen düğme çocuk oyununda hatadır, tek istisna: WebGL bağlamı kaybolunca çıkan "Duraklat" perdesinin
    // "Yeniden dene" düğmesi (health.paused). Bağlam geri gelmediyse çocuğun çıkış yolu sayfayı yenilemektir
    // (kayıt diskte güvende). Başka hiçbir yüzeyde yenileme olamaz: ayrıca hata sayılır.
    const unexpectedReloads: string[] = [];
    // Basış sonrası ana çerçeve gezinirse kaydedilir, oyun yeniden kurulur.
    let navigated = false;
    page.on("framenavigated", (f) => {
      if (f === page.mainFrame()) navigated = true;
    });
    const reloads: string[] = [];
    const reboot = async (): Promise<Surface[]> => {
      await page.waitForLoadState("load").catch(() => undefined);
      await page.waitForFunction(() => "__minik" in window, null, { timeout: 120_000 });
      await waitFrames(page, 10);
      await grantPlenty(page);
      const u = await buildAll(page);
      navigated = false;
      return surfaces(u).filter((x) => only.length === 0 || only.includes(x.id));
    };
    const dead: string[] = [];
    const covered: string[] = [];
    const failures: string[] = [];
    let pressed = 0;
    const perSurface: Record<string, number> = {};

    const openClean = async (surface: Surface) => {
      await resetUi(page);
      await surface.open(page);
      await waitFrames(page, 3);
      await settleAnimations(page);
    };

    for (const s0 of list) {
      let surface = s0;
      try {
        await openClean(surface);
      } catch (e) {
        failures.push(`açılamadı ${surface.id}: ${String(e).split("\n").slice(0, 14).join(" | ").slice(0, 700)}`);
        continue;
      }
      const initial = await listButtons(page);
      const key0 = await stateKey(page);
      perSurface[surface.id] = initial.length;
      if (surface.needsButtons && initial.length === 0) failures.push(`düğme yok ${surface.id}`);
      for (let i = 0; i < initial.length; i++) {
        let cur = await listButtons(page);
        if (cur.length !== initial.length || (await stateKey(page)) !== key0) {
          try {
            await openClean(surface);
          } catch (e) {
            failures.push(`yeniden açılamadı ${surface.id}: ${String(e).split("\n").slice(0, 14).join(" | ").slice(0, 700)}`);
            break;
          }
          cur = await listButtons(page);
        }
        const t = cur[i];
        if (!t) continue;
        const who = `${surface.id} #${i} "${t.label}" ${t.cls}`;
        const cov = await coverOf(page, t.ix);
        if (cov === "gizli") continue;
        if (cov !== "ok") {
          covered.push(`${who} -> üstünde ${cov}`);
          continue;
        }
        // Kaydırma sonrası güncel merkez.
        const now = (await listButtons(page)).find((b) => b.ix === t.ix) ?? t;
        await armProbe(page);
        await page.mouse.click(now.x, now.y);
        pressed++;
        let r;
        try {
          r = await readProbe(page, { x: now.x, y: now.y });
        } catch {
          navigated = true;
        }
        if (navigated || !r) {
          reloads.push(who);
          if (!RELOAD_OK.has(s0.id)) unexpectedReloads.push(`beklenmeyen sayfa yenileme: ${who}`);
          const fresh = await reboot();
          surface = fresh.find((x) => x.id === s0.id) ?? surface;
          await openClean(surface).catch(() => undefined);
          continue;
        }
        // Basış paneli kapattıysa/sayfayı değiştirdiyse ("değişiklik") readProbe zaten olayı saymıştır.
        if (!reacted(r, t.disabled) && !t.active) dead.push(`${who} (${t.disabled ? "uykuda: olmadı geri bildirimi yok" : "tepki yok"})`);
      }
    }

    const file = writeReport("buttons-report", { generatedAt: new Date().toISOString(), surfaces: perSurface, pressed, dead, covered, failures, reloads });
    console.log(`düğme tarayıcısı: ${pressed} basış, ${dead.length} ölü, ${covered.length} kaplanmış, ${failures.length} hata -> ${file}`);
    for (const d of dead) console.log(`  ölü: ${d}`);
    for (const d of covered) console.log(`  kaplanmış: ${d}`);
    for (const d of failures) console.log(`  hata: ${d}`);
    for (const d of reloads) console.log(`  yeniden yükleme${RELOAD_OK.has(d.split(" ")[0]!) ? " (bilinçli: bağlam kaybı kurtarması)" : ""}: ${d}`);
    expect(s.errors, s.errors.join("\n")).toEqual([]);
    expect(failures, failures.join("\n")).toEqual([]);
    expect(covered, covered.join("\n")).toEqual([]);
    expect(dead, dead.join("\n")).toEqual([]);
    expect(unexpectedReloads, unexpectedReloads.join("\n")).toEqual([]);
  });
});
