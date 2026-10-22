import { test } from "@playwright/test";
import { hideDebugPanel, openGame, sel, waitFrames } from "./helpers/game";
import { snap } from "./helpers/screenshot";

/**
 * Mağaza ekran görüntüleri (docs/64 A-20, G-20; docs/66 İP-25). Türkçe arayüz, gömülü örnek adalar,
 * geliştirici paneli gizli. Her aygıt mağazanın istediği piksel boyutunu verir: CSS görünümü x ölçek.
 * Çıktı: `apps/game/e2e-results/screens/store-shots/<aygıt>/<sıra>-<ad>.png` (gitignore'da).
 * Çalıştırma: `pnpm --filter @minik/game exec playwright test store-shots`.
 * Not: oyun sahnesi en çok 2x çözünürlükte çizilir (`bootstrap`); 3x aygıtlarda 3D katman yükseltilmiş olur.
 */

interface Device {
  name: string;
  /** CSS px. */
  width: number;
  height: number;
  scale: number;
  /** Mağazanın beklediği piksel boyutu (belgeleme; doğrulama için). */
  store: string;
  touch: boolean;
}

const DEVICES: Device[] = [
  { name: "iphone-6.7", width: 430, height: 932, scale: 3, store: "1290x2796", touch: true },
  { name: "iphone-6.5", width: 414, height: 896, scale: 3, store: "1242x2688", touch: true },
  { name: "iphone-5.5", width: 414, height: 736, scale: 3, store: "1242x2208", touch: true },
  { name: "ipad-12.9", width: 1024, height: 1366, scale: 2, store: "2048x2732", touch: true },
  { name: "android-telefon", width: 360, height: 720, scale: 3, store: "1080x2160", touch: true },
  { name: "android-tablet", width: 800, height: 1280, scale: 2, store: "1600x2560", touch: true },
];

/** Vitrinde en güzel görünen örnek adalar (packages/content/islands). */
const ISLANDS = ["sample.island.cozy_01", "sample.island.garden_01", "sample.island.harbor_01", "sample.island.castle_01"];

interface Handle {
  rig: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number }; desired: Pose; current: Pose; dMax(): number; viewport: { width: number; height: number } };
  ctx: { services: { visit: { enterSample(id: string): boolean; leave(): void; readonly samples: readonly string[] } } };
}

interface Pose {
  tx: number;
  ty: number;
  tz: number;
  yaw: number;
  tilt: number;
  dist: number;
}

/** Kamerayı adanın tamamını gösterecek şekilde hemen yerleştirir (uçuş beklemeden). */
async function frameIsland(page: import("@playwright/test").Page, dist: number): Promise<void> {
  await page.evaluate((k) => {
    const rig = (window as unknown as { __minik: Handle }).__minik.rig;
    const b = rig.bounds;
    const pose = { tx: (b.minX + b.maxX) / 2, ty: 0, tz: (b.minZ + b.maxZ) / 2, yaw: 45, tilt: 48, dist: rig.dMax() * k };
    Object.assign(rig.desired, pose);
    Object.assign(rig.current, pose);
  }, dist);
}

for (const d of DEVICES) {
  test(`mağaza görüntüleri ${d.name} (${d.store}) @magaza`, async ({ browser, baseURL }, info) => {
    const ctx = await browser.newContext({
      baseURL: baseURL!,
      viewport: { width: d.width, height: d.height },
      deviceScaleFactor: d.scale,
      isMobile: d.touch,
      hasTouch: d.touch,
      serviceWorkers: "block",
      locale: "tr-TR",
    });
    const page = await ctx.newPage();
    await openGame(page, { lang: "tr" });

    const group = `store-shots/${d.name}`;
    let n = 0;
    const shot = async (name: string) => {
      await hideDebugPanel(page);
      await waitFrames(page, 60);
      await snap(page, `${String(++n).padStart(2, "0")}-${name}`, { group, info });
    };

    for (const id of ISLANDS) {
      const ok = await page.evaluate((sid) => (window as unknown as { __minik: Handle }).__minik.ctx.services.visit.enterSample(sid), id);
      if (!ok) throw new Error(`örnek ada açılmadı: ${id}`);
      await frameIsland(page, 0.5);
      await waitFrames(page, 30);
      await shot(id.replace("sample.island.", ""));
    }
    await page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.ctx.services.visit.leave());

    // Kurma çekmecesi açık: bir örnek ada üstünde araç arayüzü.
    await page.evaluate((sid) => (window as unknown as { __minik: Handle }).__minik.ctx.services.visit.enterSample(sid), ISLANDS[0]!);
    await waitFrames(page, 30);
    await page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.ctx.services.visit.leave());
    await page.locator(sel.navButtons).first().click();
    await page.locator(sel.sheet).waitFor({ state: "visible" });
    await shot("kur");
    await ctx.close();
  });
}
