import { expect, type Page, type Request } from "@playwright/test";

/**
 * Shared helpers that open and observe the game. Selectors rely on structure, not text: the same
 * scenario must also run with the `empty` locale pack (textless build).
 */

export interface Session {
  /** Console `error` messages and uncaught page errors. */
  errors: string[];
  /** Requests going outside the page origin (data:/blob: excluded). */
  external: string[];
  /** Total request count (local included). */
  requests: number;
  /** URLs of all requests seen (debugging: which source a counter difference came from). */
  urls: string[];
}

export interface OpenOptions {
  lang?: string;
  /** Extra query parameters. */
  params?: Record<string, string>;
  /** A server other than the default `baseURL` (e.g. a separate dev server for the trial locale folder). */
  origin?: string;
  /** Wait time for `window.__minik` (ms); on a cold server the first transform takes long. */
  readyTimeout?: number;
}

/**
 * Attaches console/request listeners before the page opens. Listens at context level: worker and
 * iframe requests are counted too. External request = an origin different from the game's (dev server).
 */
export function watch(page: Page, baseURL: string | undefined): Session {
  const s: Session = { errors: [], external: [], requests: 0, urls: [] };
  const origin = new URL(baseURL ?? "http://127.0.0.1/").origin;
  page.on("console", (m) => {
    // Headless Chromium has no audio device; a WebAudio output device error is not a game error.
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

/** Opens the game and waits until the first frames and the UI shell are ready. */
export async function openGame(page: Page, o: OpenOptions = {}): Promise<void> {
  const q = new URLSearchParams({ engine: "webgl", tut: "0", ...(o.lang ? { lang: o.lang } : {}), ...o.params });
  await page.goto(`${o.origin ?? ""}/?${q.toString()}`);
  await page.waitForFunction(() => "__minik" in window, null, { timeout: o.readyTimeout ?? 90_000 });
  await expect(page.locator(".minik-ui")).toBeVisible();
  // The developer panel is not part of the player UI; it must not interfere with clicks and crawling.
  // The panel is set up after the shell: wait for it to appear first.
  await page.waitForFunction(() => Array.from(document.querySelectorAll("#ui > div")).some((el) => /fps/.test(el.textContent ?? "")), null, { timeout: 10_000 }).catch(() => undefined);
  await hideDebugPanel(page);
  await waitFrames(page, 10);
}

/** Waits for n animation frames in the browser. */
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

/** Access to in-game objects (bootstrap `window.__minik`). Types are kept loose for tests. */
export interface MinikHandle {
  store: {
    getRoot(): { islands: { objects: unknown[] }[]; player: { settings: { textScale: number } } };
    dispatch(cmd: { type: string; payload: unknown }, origin?: string): { ok: boolean; code?: string };
  };
  scene: { getActiveMeshes(): { length: number }; meshes: unknown[]; getActiveIndices(): number };
  engine: { webGLVersion?: number; getFps(): number; name?: string };
  objects: { stats(): { objects: number; pending: number; shownMeshes: number; chunks: number } };
  setBench(n: number | null): void;
  /** `locale` = active pack code (folder name); `lang` = the Intl locale written to the root element. */
  i18n: { lang: string; locale: string };
}

export async function objectCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __minik: MinikHandle }).__minik.store.getRoot().islands[0]!.objects.length);
}

/** Settings patch (`settings.set`); e.g. text scale. */
export async function setSettings(page: Page, set: Record<string, unknown>): Promise<void> {
  const r = await page.evaluate((s) => (window as unknown as { __minik: MinikHandle }).__minik.store.dispatch({ type: "settings.set", payload: { set: s } }), set);
  expect(r.ok, `settings.set ${JSON.stringify(set)} -> ${r.code ?? ""}`).toBe(true);
}

/** Plenty of materials (debug origin); so the price gate does not block the placement flow. */
export async function grantPlenty(page: Page): Promise<void> {
  await page.evaluate(() => {
    const m = (window as unknown as { __minik: MinikHandle }).__minik;
    for (const id of ["cur.soft.sikke_01", "res.raw.wood_01", "res.raw.stone_01", "res.raw.fiber_01", "res.proc.plank_01", "res.proc.cloth_01"]) {
      m.store.dispatch({ type: "economy.grant", payload: { id, n: 50_000, reason: "debug" } }, "debug");
    }
  });
}

/** Developer menu panel (inside #ui in DEV builds, outside .minik-ui). Hidden during screenshots and crawling. */
export async function hideDebugPanel(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("#ui > div"))) {
      if (!el.classList.contains("minik-ui") && !el.querySelector(".minik-ui") && /fps/.test(el.textContent ?? "")) el.style.display = "none";
    }
  });
}

/** Structural selectors (independent of text). */
export const sel = {
  nav: ".minik-ui .bottom-nav",
  navButtons: ".minik-ui .bottom-nav button",
  sheet: ".minik-ui .sheet",
  // While the Build sheet is open, the bottom bar (Build button) is intentionally absent (App.svelte: only when m.sheet === "closed"); the sheet's own Close button closes it.
  sheetClose: ".minik-ui .sheet .top .close button",
  tiles: ".minik-ui .sheet .tile",
  confirm: ".minik-ui .place .mi-btn-confirm",
  cancel: ".minik-ui .place .mi-btn-cancel",
  undo: ".minik-ui .history button",
} as const;

/**
 * Basic flow: Build -> first tile -> confirm -> undo. Using only icon buttons; the object count
 * first goes up by one, then returns to its previous value after undo.
 */
export async function placeAndUndo(page: Page): Promise<{ before: number; placed: number; after: number }> {
  await grantPlenty(page);
  const before = await objectCount(page);
  await page.locator(sel.navButtons).first().click();
  await expect(page.locator(sel.sheet)).toBeVisible();
  // The first category (Buildings) starts with building boxes; building construction is intentionally not undoable (building.build undoable: false,
  // spent materials are not refunded). For an undoable placement use the decor category (2nd); the selector stays structural.
  await page.locator(".minik-ui .sheet .cats button").nth(1).click();
  await page.locator(sel.tiles).first().click();
  // A variant family head does not place; it opens the options strip: the first option on the strip is placed.
  if ((await page.locator(".minik-ui .sheet .strip").count()) > 0) await page.locator(".minik-ui .sheet .strip .tile").first().click();
  const confirm = page.locator(sel.confirm);
  await expect(confirm).toBeVisible();
  // The ghost sometimes spawns at an invalid spot: apply the first fix button (nearest valid spot) if present.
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
  // After placement the selection/dock may have closed; undo is at the top right.
  await expect(page.locator(sel.undo).first()).toBeVisible();
  await page.locator(sel.undo).first().click();
  await expect.poll(() => objectCount(page)).toBe(before);
  return { before, placed, after: await objectCount(page) };
}
