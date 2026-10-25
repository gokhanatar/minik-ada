import { expect, type Page, type Request } from "@playwright/test";

/**
 * Oyunu açan ve gözleyen ortak yardımcılar. Seçiciler metne değil yapıya dayanır: aynı
 * senaryo `empty` dil paketinde (metinsiz derleme) de çalışmalıdır.
 */

export interface Session {
  /** Konsol `error` iletileri ve yakalanmamış sayfa hataları. */
  errors: string[];
  /** Sayfa kökeni dışına giden istekler (data:/blob: hariç). */
  external: string[];
  /** Tüm istek sayısı (yerel dahil). */
  requests: number;
  /** Görülen tüm isteklerin adresleri (hata ayıklama: sayaç farkı hangi kaynaktan geldi). */
  urls: string[];
}

export interface OpenOptions {
  lang?: string;
  /** Ek sorgu parametreleri. */
  params?: Record<string, string>;
  /** Varsayılan `baseURL` dışında bir sunucu (ör. deneme dil klasörü için ayrı geliştirme sunucusu). */
  origin?: string;
  /** `window.__minik` bekleme süresi (ms); soğuk sunucuda ilk dönüştürme uzun sürer. */
  readyTimeout?: number;
}

/**
 * Konsol/istek dinleyicilerini sayfa açılmadan önce bağlar. Bağlam düzeyinde dinlenir: işçi ve
 * iframe istekleri de sayılır. Dış istek = oyunun kökeninden (geliştirme sunucusu) farklı köken.
 */
export function watch(page: Page, baseURL: string | undefined): Session {
  const s: Session = { errors: [], external: [], requests: 0, urls: [] };
  const origin = new URL(baseURL ?? "http://127.0.0.1/").origin;
  page.on("console", (m) => {
    // Başsız Chromium'da ses aygıtı yoktur; WebAudio çıktı aygıtı hatası oyun hatası değildir.
    if (m.type() === "error" && !/AudioContext encountered an error from the audio device/.test(m.text())) s.errors.push(m.text());
  });
  page.on("pageerror", (e) => s.errors.push(`pageerror: ${e.message}`));
  page.context().on("request", (r: Request) => {
    s.requests++;
    const url = r.url();
    s.urls.push(url);
    if (url.startsWith("data:") || url.startsWith("blob:")) return;
    if (new URL(url).origin !== origin) s.external.push(url);
  });
  return s;
}

/** Oyunu açar, ilk kareler ve UI kabuğu hazır olana kadar bekler. */
export async function openGame(page: Page, o: OpenOptions = {}): Promise<void> {
  const q = new URLSearchParams({ engine: "webgl", tut: "0", ...(o.lang ? { lang: o.lang } : {}), ...o.params });
  await page.goto(`${o.origin ?? ""}/?${q.toString()}`);
  await page.waitForFunction(() => "__minik" in window, null, { timeout: o.readyTimeout ?? 90_000 });
  await expect(page.locator(".minik-ui")).toBeVisible();
  // Geliştirici paneli oyuncu arayüzünün parçası değil; tıklamaları ve taramayı bozmasın.
  // Panel kabuktan sonra kurulur: önce belirmesini bekle.
  await page.waitForFunction(() => Array.from(document.querySelectorAll("#ui > div")).some((el) => /fps/.test(el.textContent ?? "")), null, { timeout: 10_000 }).catch(() => undefined);
  await hideDebugPanel(page);
  await waitFrames(page, 10);
}

/** Tarayıcıda n animasyon karesi bekler. */
export async function waitFrames(page: Page, n: number): Promise<void> {
  await page.evaluate(
    (count) =>
      new Promise<void>((done) => {
        let i = 0;
        const step = () => (++i >= count ? done() : requestAnimationFrame(step));
        requestAnimationFrame(step);
      }),
    n,
  );
}

/** Oyun içi nesnelere erişim (bootstrap `window.__minik`). Tipler test için gevşek tutulur. */
export interface MinikHandle {
  store: {
    getRoot(): { islands: { objects: unknown[] }[]; player: { settings: { textScale: number } } };
    dispatch(cmd: { type: string; payload: unknown }, origin?: string): { ok: boolean; code?: string };
  };
  scene: { getActiveMeshes(): { length: number }; meshes: unknown[]; getActiveIndices(): number };
  engine: { webGLVersion?: number; getFps(): number; name?: string };
  objects: { stats(): { objects: number; pending: number; shownMeshes: number; chunks: number } };
  setBench(n: number | null): void;
  /** `locale` = etkin paket kodu (klasör adı); `lang` = kök öğeye yazılan Intl yereli. */
  i18n: { lang: string; locale: string };
}

export async function objectCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __minik: MinikHandle }).__minik.store.getRoot().islands[0]!.objects.length);
}

/** Ayar yaması (`settings.set`); ör. metin ölçeği. */
export async function setSettings(page: Page, set: Record<string, unknown>): Promise<void> {
  const r = await page.evaluate((s) => (window as unknown as { __minik: MinikHandle }).__minik.store.dispatch({ type: "settings.set", payload: { set: s } }), set);
  expect(r.ok, `settings.set ${JSON.stringify(set)} -> ${r.code ?? ""}`).toBe(true);
}

/** Bol malzeme (debug kökeni); fiyat kapısı yerleştirme akışını engellemesin. */
export async function grantPlenty(page: Page): Promise<void> {
  await page.evaluate(() => {
    const m = (window as unknown as { __minik: MinikHandle }).__minik;
    for (const id of ["cur.soft.sikke_01", "res.raw.wood_01", "res.raw.stone_01", "res.raw.fiber_01", "res.proc.plank_01", "res.proc.cloth_01"]) {
      m.store.dispatch({ type: "economy.grant", payload: { id, n: 50_000, reason: "debug" } }, "debug");
    }
  });
}

/** Geliştirici menüsü paneli (DEV derlemesinde #ui içinde, .minik-ui dışında). Ekran görüntüsü ve taramada gizlenir. */
export async function hideDebugPanel(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("#ui > div"))) {
      if (!el.classList.contains("minik-ui") && !el.querySelector(".minik-ui") && /fps/.test(el.textContent ?? "")) el.style.display = "none";
    }
  });
}

/** Yapısal seçiciler (metinden bağımsız). */
export const sel = {
  nav: ".minik-ui .bottom-nav",
  navButtons: ".minik-ui .bottom-nav button",
  sheet: ".minik-ui .sheet",
  // Kur sayfası açıkken alt çubuk (Kur düğmesi) bilerek yoktur (App.svelte: yalnız m.sheet === "closed"); sayfayı kendi Kapat düğmesi kapatır.
  sheetClose: ".minik-ui .sheet .top .close button",
  tiles: ".minik-ui .sheet .tile",
  confirm: ".minik-ui .place .mi-btn-confirm",
  cancel: ".minik-ui .place .mi-btn-cancel",
  undo: ".minik-ui .history button",
} as const;

/**
 * Temel akış: Kur -> ilk karo -> onay -> geri al. Yalnız ikonlu düğmelerle; nesne sayısı
 * önce bir artar, geri alınca eski değerine döner.
 */
export async function placeAndUndo(page: Page): Promise<{ before: number; placed: number; after: number }> {
  await grantPlenty(page);
  const before = await objectCount(page);
  await page.locator(sel.navButtons).first().click();
  await expect(page.locator(sel.sheet)).toBeVisible();
  // İlk kategori (Binalar) bina kutularıyla başlar; bina kurulumu bilerek geri alınamaz (building.build undoable: false,
  // harcanan malzeme geri gelmez). Geri alınabilir yerleştirme için dekor kategorisini (2.) kullan; seçici yapısal kalır.
  await page.locator(".minik-ui .sheet .cats button").nth(1).click();
  await page.locator(sel.tiles).first().click();
  // Varyant ailesi başı yerleştirmez, seçenek şeridini açar: şeritteki ilk seçenek yerleştirilir.
  if ((await page.locator(".minik-ui .sheet .strip").count()) > 0) await page.locator(".minik-ui .sheet .strip .tile").first().click();
  const confirm = page.locator(sel.confirm);
  await expect(confirm).toBeVisible();
  // Hayalet bazen geçersiz konumda doğar: ilk düzeltme düğmesi (en yakın geçerli yer) varsa uygula.
  for (let i = 0; i < 3 && (await confirm.getAttribute("aria-disabled")) === "true"; i++) {
    const fix = page.locator(".minik-ui .place .status button").first();
    if ((await fix.count()) === 0) break;
    await fix.click();
    await waitFrames(page, 5);
  }
  await expect(confirm).not.toHaveAttribute("aria-disabled", "true");
  await confirm.click();
  await expect.poll(() => objectCount(page)).toBe(before + 1);
  const placed = await objectCount(page);
  // Yerleştirme sonrası seçim/dock kapanmış olabilir; geri al üst sağda.
  await expect(page.locator(sel.undo).first()).toBeVisible();
  await page.locator(sel.undo).first().click();
  await expect.poll(() => objectCount(page)).toBe(before);
  return { before, placed, after: await objectCount(page) };
}
