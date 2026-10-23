import { expect, type Page } from "@playwright/test";
import { sel, waitFrames } from "./game";

/**
 * Arayüz yüzeyleri (docs/66 İP-24): her panel, kaplama ve mod için "aç" işlevi. Taşma, alan
 * ve düğme tarayıcıları aynı listeyi kullanır; böylece "tüm paneller" tek yerde tanımlıdır.
 * Açıcılar yapısal yoldan gider (denetleyici, özellik kancaları); açılamayan yüzey testi KIRMIZI yapar.
 */

type H = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Sayfada `fn(window.__minik, arg)` çalıştırır. */
export function ev<A, T>(page: Page, fn: (m: H, a: A) => T, arg?: A): Promise<T> {
  return page.evaluate(
    ([src, a]) => (new Function("m", "a", `return (${src})(m, a)`) as (m: unknown, a: unknown) => T)((window as unknown as H)["__minik"], a),
    [fn.toString(), arg] as [string, unknown],
  );
}

export interface Surface {
  id: string;
  open(page: Page): Promise<void>;
  /** Yüzey açıkken tıklanabilir düğme olması beklenir (boş yüzey = açılış hatası). */
  needsButtons?: boolean;
}

const panelIds = (page: Page) => ev(page, (m) => m.ctx.ui.panels.list.map((p: { id: string }) => p.id) as string[]);

/** Tüm panelleri, sayfayı ve yerleştirmeyi kapatır; HUD boşta durumuna döner. */
export async function resetUi(page: Page): Promise<void> {
  for (let i = 0; i < 4; i++) {
    // Ekonomi balonunun perdesi tıklamayı keser: önce kapat.
    await ev(page, (m) => m.ui.model.closeHelp?.());
    await waitFrames(page, 2);
    // Ebeveyn kapısı penceresi (kabuk dışı, #ui altında sabit katman): açık kalırsa sonraki yüzeyleri örter; "çık" düğmesiyle kapatılır.
    await page.evaluate(() => {
      const gate = Array.from(document.querySelectorAll<HTMLElement>("#ui > div")).find((d) => d.style.zIndex === "30" && d.style.position === "fixed");
      gate?.querySelector<HTMLButtonElement>(":scope > div > button")?.click();
    });
    // Vazgeç basılamazsa (başka bir katman keserse) döngü yeniden dener; sonda hâlâ açıksa hata verir.
    if (await page.locator(sel.cancel).isVisible()) await page.locator(sel.cancel).click({ timeout: 4_000 }).catch(() => undefined);
    await ev(page, (m) => {
      const ui = m.ctx.ui;
      for (let k = 0; k < 12 && ui.panels.list.length > 0; k++) ui.close();
      m.ui.model.closeHelp?.();
      if (m.ui.model.placement?.mode !== "none") m.ctx.ui.cancel?.();
      if (m.photo?.active) m.photo.toggle();
      // Ziyaret kipi (Dünya > Keşfet "ziyaret et" düğmeleri) açık kalırsa editör ve mini oyunlar açılamaz: eve dön.
      if (m.ctx.services?.visit?.active) m.ctx.services.visit.leave();
      if (m.ui.model.sheet !== "closed") m.ui.model.sheet = "closed";
      const w = window as unknown as H;
      w["__minikTerrain"]?.port?.exit?.();
    });
    await waitFrames(page, 3);
    const left = (await panelIds(page)).filter((id) => id !== "hint");
    if (left.length === 0 && !(await page.locator(".minik-ui .veil").isVisible()) && !(await page.locator(sel.sheet).isVisible()) && !(await page.locator(sel.cancel).isVisible())) return;
  }
}

export const open = (id: string, args: Record<string, unknown> = {}) => async (page: Page) => {
  await ev(page, (m, a: { id: string; args: object }) => m.ctx.ui.open(a.id, a.args), { id, args });
  await waitFrames(page, 6);
  const ids = await panelIds(page);
  expect(ids, `${id} açılmadı (yığın: ${ids.join(",")})`).toContain(id);
};

const emit = (name: string, data: Record<string, unknown> = {}) => async (page: Page) => {
  await ev(page, (m, a: { name: string; data: object }) => m.ctx.ui.emit(a.name, a.data), { name, data });
  await waitFrames(page, 6);
};

const BUILDINGS = ["bld.home.house_01", "bld.home.workshop_01", "bld.community.market_01", "bld.knowledge.lab_01", "bld.nature.pier_01", "bld.art.music_studio_01"];

/** Binaları kurar (kayıt kökünde kalır); `{ tanım: uid }` döner. */
export async function buildAll(page: Page): Promise<Record<string, number>> {
  return ev(
    page,
    (m, refs: string[]) => {
      const out: Record<string, number> = {};
      // Uygulama kademesi (AS) en üste: tüm binalar açık (kapı mantığı bu testin konusu değil).
      m.store.dispatch({ type: "progression.markUnique", payload: { defIx: 300_000, cp: 1_000_000 } }, "debug");
      let i = 0;
      for (const id of refs) {
        const x = -96 + (i % 3) * 96;
        const z = -96 + Math.floor(i / 3) * 96;
        i++;
        m.store.dispatch({ type: "building.build", payload: { id, pos: [x, 0, z], yaw: 0 } }, "debug");
        const root = m.store.getRoot();
        const b = root.buildings.find((q: { defIx: number }) => root.idTable[q.defIx] === id);
        if (b) out[id] = b.objectUid;
      }
      return out;
    },
    BUILDINGS,
  );
}

export async function setTier(page: Page, tier: "easy" | "free" | "master"): Promise<void> {
  await ev(page, (m, t: string) => m.store.dispatch({ type: "settings.set", payload: { set: {}, tier: t } }), tier);
  await waitFrames(page, 3);
}

async function openEditor(p: Page, tier: "easy" | "free" | "master"): Promise<void> {
  await setTier(p, tier);
  await ev(p, () => (window as unknown as H)["__minikEditor"].open());
  await waitFrames(p, 8);
  expect(await panelIds(p), `editör açılmadı (${tier})`).toContain("editor");
}

const FREE_TOOL_IDS = ["move", "rotate", "scale", "copy", "mirror", "group", "color", "pattern", "shape", "animate", "image", "plans", "mine"] as const;
const MASTER_TOOL_IDS = ["sym", "cut", "modules"] as const;

/** Rafın ilk parçasını yerleştirir (seçili parça gerektiren araçlar için). */
async function addPart(p: Page): Promise<void> {
  await ev(p, () => {
    const port = (window as unknown as H)["__minikEditor"].port;
    let first: string | undefined;
    const off = port.subscribe((v: { shelf: { key: string }[] }) => (first = v.shelf[0]?.key));
    off?.();
    if (first) port.tapShelf(first);
  });
  await waitFrames(p, 6);
}

/** Araç çubuğunun n. araç düğmesine basar (DOM tıklaması: 3B sahne üstünde engel beklemez). */
async function clickTool(p: Page, ix: number): Promise<void> {
  await p.evaluate((i) => document.querySelectorAll<HTMLElement>(".minik-ui .tz .tb:not(.sm):not(.drawer)")[i]?.click(), ix);
  await waitFrames(p, 4);
}

/** Yüzey listesi. `uids` = buildAll sonucu. */
export function surfaces(uids: Record<string, number>): Surface[] {
  // Kapalı (AS sınırı) binalar için ev uid yedeği: panel yine de açılır.
  const b = (id: string) => uids[id] ?? uids["bld.home.house_01"] ?? -1;
  const bView = (view: string) => (view === "craft" ? "bld.home.workshop_01" : view === "market" ? "bld.community.market_01" : view === "research" ? "bld.knowledge.lab_01" : "bld.home.house_01");
  return [
    { id: "bosta", open: async () => undefined },
    {
      id: "kur",
      open: async (p) => {
        await p.locator(sel.navButtons).first().click({ timeout: 30_000 });
        await expect(p.locator(sel.sheet)).toBeVisible();
        await waitFrames(p, 4);
      },
      needsButtons: true,
    },
    {
      id: "yerlestirme",
      open: async (p) => {
        await p.locator(sel.navButtons).first().click({ timeout: 30_000 });
        await expect(p.locator(sel.sheet)).toBeVisible();
        await p.locator(`${sel.tiles}:not(.locked):not(.placed)`).first().click({ timeout: 30_000 });
        await expect(p.locator(sel.confirm)).toBeVisible();
        await waitFrames(p, 4);
      },
      needsButtons: true,
    },
    {
      id: "ekonomi-balonu",
      open: async (p) => {
        await p.locator(".minik-ui .chip").first().click({ timeout: 30_000 });
        await waitFrames(p, 5);
      },
      needsButtons: true,
    },
    { id: "ben", open: open("me"), needsButtons: true },
    ...(["quests", "collection", "achievements"] as const).map((tab) => ({ id: `defter-${tab}`, open: open("book", { tab }), needsButtons: true })),
    ...(["islands", "plans", "theme", "event", "map", "discover"] as const).map((tab) => ({ id: `dunya-${tab}`, open: open("world", { tab }), needsButtons: true })),
    { id: "dukkan", open: open("shop"), needsButtons: true },
    { id: "seviye", open: open("levelup", { level: 3, unlocks: [] }), needsButtons: true },
    ...(["home", "upgrade", "craft", "research", "market", "skin"] as const).map((view) => ({ id: `bina-${view}`, open: open("building", { uid: b(bView(view)), view }), needsButtons: true })),
    ...(["easy", "free", "master"] as const).map((tier) => ({ id: `editor-${tier}`, open: (p: Page) => openEditor(p, tier), needsButtons: true })),
    {
      id: "editor-parca-cekmecesi",
      open: async (p) => {
        await openEditor(p, "free");
        await p.evaluate(() => document.querySelectorAll<HTMLElement>(".minik-ui button.tool:not(.fold)")[0]?.click());
        await waitFrames(p, 4);
      },
      needsButtons: true,
    },
    {
      id: "editor-boya",
      open: async (p) => {
        await openEditor(p, "free");
        await p.evaluate(() => document.querySelectorAll<HTMLElement>(".minik-ui button.tool:not(.fold)")[1]?.click());
        await waitFrames(p, 4);
      },
      needsButtons: true,
    },
    ...FREE_TOOL_IDS.map((tool, ix) => ({
      id: `editor-arac-${tool}`,
      open: async (p: Page) => {
        await openEditor(p, "free");
        await addPart(p);
        await clickTool(p, ix);
      },
      needsButtons: true,
    })),
    ...MASTER_TOOL_IDS.map((tool, ix) => ({
      id: `editor-arac-${tool}`,
      open: async (p: Page) => {
        await openEditor(p, "master");
        await addPart(p);
        await p.evaluate(() => document.querySelector<HTMLElement>(".minik-ui .tz .tb.drawer")?.click());
        await waitFrames(p, 3);
        await clickTool(p, FREE_TOOL_IDS.length + ix);
      },
      needsButtons: true,
    })),
    {
      id: "resim-tahtasi",
      open: async (p) => {
        await openEditor(p, "free");
        await addPart(p);
        await clickTool(p, FREE_TOOL_IDS.indexOf("image"));
        // Yüklü makinede parça/araç geç hazır olabilir (düğme uykuda kalır): tahta açılana dek düğmeye yeniden basılır.
        await expect
          .poll(
            async () => {
              if ((await panelIds(p)).includes("editor.board")) return true;
              // Tahta düğmesi uykudaysa (seçili tek parça yok) taze bir parça eklenip seçilir; sonra düğmeye basılır.
              // Araç sayfası kapalıysa (önceki basış kapattı ya da açılış onu açıkken yeniden bastı) görsel aracına yeniden basılır.
              if (!(await p.evaluate(() => !!document.querySelector(".minik-ui .tz .sheet .pb.big")))) await clickTool(p, FREE_TOOL_IDS.indexOf("image"));
              const asleep = await p.evaluate(() => document.querySelector<HTMLElement>(".minik-ui .tz .sheet .pb.big")?.getAttribute("aria-disabled") === "true");
              if (asleep) {
                // Taslak dolduysa (önceki basışlar parça ekledi) son parça silinip yenisi eklenir: tahta tek seçili parça ister.
                await p.evaluate(() => {
                  const e = (window as unknown as H)["__minikEditor"];
                  const s = e.session();
                  const t = [...s.creation().parts].reverse().find((x: number[]) => (x[1] ?? -1) >= 0);
                  if (t) {
                    s.select(t[0]);
                    e.port.remove();
                  }
                });
                await addPart(p);
              }
              await p.evaluate(() => document.querySelector<HTMLElement>(".minik-ui .tz .sheet .pb.big")?.click());
              await waitFrames(p, 6);
              return (await panelIds(p)).includes("editor.board");
            },
            { message: "resim tahtası açılmadı", timeout: 30_000 },
          )
          .toBe(true)
          .catch(async (e) => {
            const info = await p.evaluate(() => `sayfa: ${document.querySelector(".minik-ui .tz .sheet")?.outerHTML.slice(0, 500) ?? "yok"} | açık araçlar: ${Array.from(document.querySelectorAll(".minik-ui .tz .tb.on")).map((e) => e.getAttribute("aria-label")).join(",")}`);
            throw new Error(`${String(e).split("\n")[0]} | yığın: ${(await panelIds(p)).join(",")} | ${info}`);
          });
      },
      needsButtons: true,
    },
    {
      id: "foto",
      open: async (p) => {
        await ev(p, (m) => m.photo.toggle());
        await waitFrames(p, 8);
      },
      needsButtons: true,
    },
    {
      id: "arazi",
      open: async (p) => {
        await ev(p, () => (window as unknown as H)["__minikTerrain"].enter());
        await waitFrames(p, 8);
      },
      needsButtons: true,
    },
    {
      id: "parsel",
      open: async (p) => {
        await ev(p, () => {
          const f = (window as unknown as H)["__minikParcels"];
          const fr = f.frontier()[0];
          if (fr) f.select(fr.px, fr.pz);
        });
        await waitFrames(p, 8);
        expect(await panelIds(p), "parsel kartı açılmadı").toContain("parcels");
      },
      needsButtons: true,
    },
    { id: "parsel-odul", open: open("parcels", { reward: { kind: "", items: [] } }), needsButtons: true },
    { id: "gok", open: emit("sky.open"), needsButtons: true },
    { id: "ayarlar", open: open("settings"), needsButtons: true },
    { id: "ebeveyn", open: open("parent"), needsButtons: true },
    { id: "magaza", open: open("store"), needsButtons: true },
    { id: "kayit-yedek", open: open("parent.backup"), needsButtons: true },
    { id: "kayit-sil", open: open("parent.wipe"), needsButtons: true },
    { id: "geri-donusum", open: open("trash"), needsButtons: true },
    { id: "duraklat", open: open("health.paused"), needsButtons: false },
    ...(["fish", "shell", "rhythm", "pads", "studio"] as const).map((game) => ({
      id: `minioyun-${game}`,
      open: async (p: Page) => {
        const uid = game === "fish" || game === "shell" ? b("bld.nature.pier_01") : b("bld.art.music_studio_01");
        await emit("minigame.open", { uid, game })(p);
        expect(await panelIds(p), `mini oyun açılmadı (${game})`).toContain("minigame");
      },
      needsButtons: true,
    })),
  ];
}
