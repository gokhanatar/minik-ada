import { expect, test, type Page } from "@playwright/test";
import { armProbe, coverOf, settleAnimations, listButtons, reacted, readProbe } from "./helpers/buttons";
import { grantPlenty, openGame, waitFrames, watch } from "./helpers/game";
import { writeReport } from "./helpers/screenshot";
import { buildAll, ev, resetUi, surfaces, type Surface } from "./helpers/surfaces";

/**
 * Button crawler (docs/66 İP-24; "no dead buttons"): on every surface (panel, overlay, mode) it presses
 * EVERY visible button with a real mouse click. Each press must produce either a visible change (save, panel,
 * DOM) or, for a dormant button, "didn't work" feedback (shake/sound). An unresponsive button,
 * a button covered by another element, or a console error turns the test RED.
 * Report: `e2e-results/buttons-report.json`.
 *
 * For a single surface: `BUTTONS_ONLY=ben,defter-quests playwright test e2e/buttons.spec.ts`.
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
    // The surface that causes a reload goes last: after the reload the freshly set up game has new uids, so later surfaces must not open with stale uids.
    const RELOAD_OK = new Set(["duraklat"]);
    const list: Surface[] = surfaces(uids)
      .filter((x) => only.length === 0 || only.includes(x.id))
      .sort((a, b) => Number(RELOAD_OK.has(a.id)) - Number(RELOAD_OK.has(b.id)));

    // A button that reloads the page is a bug in a kids' game, with one exception: the "Retry" button on the "Pause" screen
    // shown when the WebGL context is lost (health.paused). If the context did not come back, reloading the page is the child's way out
    // (the save is safe on disk). A reload on any other surface is also counted as a failure.
    const unexpectedReloads: string[] = [];
    // If the main frame navigates after a press, it is recorded and the game is set up again.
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
        // Current center after scrolling.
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
        // If the press closed the panel or changed the page ("change"), readProbe has already counted the event.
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
