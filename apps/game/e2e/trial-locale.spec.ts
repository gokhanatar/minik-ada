import { spawn, type ChildProcess } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { openGame, sel, watch, type MinikHandle } from "./helpers/game";
import { snap } from "./helpers/screenshot";

/**
 * Trial locale folder (docs/66 İP-17 item 4; docs/45 §3.1 "new folder = new language, no code change"):
 * `locales/tr` -> `locales/xx` is copied, changing only the `locale.config.json` code and prefixing the messages
 * with a marker. The game must open in `xx` without any code change.
 *
 * Since `locales/` is outside the Vite root (apps/game), the running server's watcher does not see the
 * new folder; as in real use, a separate dev server is started after the folder is added.
 * The folder is deleted at the end of the test; a folder left over from an interrupted run is cleaned up at the start.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const APP = join(HERE, "..");
const LOCALES = join(APP, "..", "..", "locales");
const XX = join(LOCALES, "xx");
const MARK = "XX ";
const PORT = Number(process.env["MINIK_E2E_PORT"] ?? 5199) + 7;
const ORIGIN = `http://127.0.0.1:${PORT}`;

function mark(v: unknown): unknown {
  if (typeof v === "string") return MARK + v;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mark(x)]));
  return v;
}

async function waitHttp(url: string, ms: number): Promise<void> {
  const end = Date.now() + ms;
  for (;;) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // server not listening yet
    }
    if (Date.now() > end) throw new Error(`sunucu açılmadı: ${url}`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

let server: ChildProcess | null = null;

test.describe("deneme dil klasörü", () => {
  test.beforeAll(async () => {
    test.setTimeout(240_000);
    if (existsSync(XX)) rmSync(XX, { recursive: true, force: true });
    cpSync(join(LOCALES, "tr"), XX, { recursive: true });
    const cfgPath = join(XX, "locale.config.json");
    const cfg = JSON.parse(readFileSync(cfgPath, "utf8")) as Record<string, unknown>;
    writeFileSync(cfgPath, JSON.stringify({ ...cfg, code: "xx", nameNative: "Deneme" }, null, 2), "utf8");
    const uiPath = join(XX, "ui.json");
    writeFileSync(uiPath, JSON.stringify(mark(JSON.parse(readFileSync(uiPath, "utf8"))), null, 2), "utf8");
    server = spawn(process.execPath, [join(APP, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: APP, stdio: "ignore" });
    await waitHttp(`${ORIGIN}/`, 180_000);
  });

  test.afterAll(() => {
    server?.kill();
    server = null;
    rmSync(XX, { recursive: true, force: true });
  });

  test("locales/xx kopyası kod değişmeden o dilde açılır", async ({ page }, info) => {
    test.setTimeout(900_000);
    const s = watch(page, ORIGIN);
    // Cold server: on first open Vite may re-optimize dependencies and refresh the page; retry once.
    try {
      await openGame(page, { lang: "xx", origin: ORIGIN, readyTimeout: 240_000 });
    } catch {
      await openGame(page, { lang: "xx", origin: ORIGIN, readyTimeout: 240_000 });
    }
    const code = await page.evaluate(() => (window as unknown as { __minik: MinikHandle }).__minik.i18n.locale);
    expect(code).toBe("xx");
    expect(await page.evaluate(() => document.documentElement.lang)).toBe("xx");
    const navLabel = await page.locator(sel.navButtons).first().getAttribute("aria-label");
    expect(navLabel ?? "").toMatch(/^XX /);
    const visible = await page.locator(".minik-ui .bottom-nav .mi-label").first().textContent();
    expect(visible ?? "").toMatch(/^XX /);
    await snap(page, "xx-acilis", { group: "deneme-dil", info });
    expect(s.errors, s.errors.join("\n")).toEqual([]);
    expect(s.external, s.external.join("\n")).toEqual([]);
  });
});
