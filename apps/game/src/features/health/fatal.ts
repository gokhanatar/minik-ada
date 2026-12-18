import { Capacitor } from "@capacitor/core";
import { ContentDb, type ContentPack } from "@minik/content";
import type { Log, Storage } from "@minik/core";
import { healthArt, iconSvg, type HealthArtId } from "@minik/ui";
import { IdbStorage, NativeStorage } from "@minik/platform";
import corePack from "../../../../../packages/content/dist/core.pack.json";
import manifest from "../../../../../packages/content/dist/manifest.json";
import { createI18n } from "../../ui/locales";
import { showLoadProblem } from "../save/boot-screens";
import { diagAdd } from "./diag";
import { fatalKind, webgl2Supported } from "./rules";

/**
 * Boot error screens (docs/56; plan §7.8; K18 textless): called by `main().catch`.
 * A child never sees a stack trace: details are written only to the on-device diagnostics log.
 * - `oops`: cloudy island + "retry" + "restore from backup" (the .minik flow behind the parent gate).
 * - `device`: no WebGL2 -> phone + cross (nothing to do).
 * The shell UI may not be set up: plain DOM; the locale pack is only for screen reader labels.
 */

const APP_BUILD = 1;

const CSS = `
.mk-fatal{position:fixed;inset:0;z-index:40;display:grid;place-items:center;background:#D3E6FB;color:#4A3F3A;font:600 16px system-ui,sans-serif;padding:16px;box-sizing:border-box}
.mk-fatal-box{background:#FBF5EA;border-radius:24px;padding:20px;inline-size:min(360px,100%);box-sizing:border-box;display:grid;gap:16px;justify-items:center;box-shadow:0 2px 8px rgba(74,63,58,.12)}
.mk-fatal-art{display:inline-block;inline-size:144px;block-size:144px}.mk-fatal-art svg,.mk-fatal-btn svg{inline-size:100%;block-size:100%}
.mk-fatal-acts{display:flex;gap:16px;justify-content:center}
.mk-fatal-btn{inline-size:72px;block-size:72px;padding:12px;border:3px solid #E9DFCF;border-radius:24px;background:#FFFDF8;display:grid;place-items:center;cursor:pointer;touch-action:manipulation;box-sizing:border-box}
.mk-fatal-btn.ok{border-color:#4FB86A}
`;

let shown = false;

function pickStorage(): Storage {
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("MinikStorage")) return new NativeStorage();
  return new IdbStorage();
}

function errText(e: unknown): string {
  const err = e as { stack?: unknown; message?: unknown } | null;
  return String(err?.stack ?? err?.message ?? e).slice(0, 2000);
}

/** Logs the boot error and shows the matching illustrated screen. Never throws. */
export function reportFatal(e: unknown): void {
  try {
    diagAdd("app", "boot_fatal", { err: errText(e) }, true);
    console.error(e);
  } catch {
    // Even if the log cannot be written, the screen still opens.
  }
  if (shown) return;
  try {
    shown = true;
    const kind = fatalKind(webgl2Supported());
    diagAdd("app", "boot_fatal_screen", { kind }, true);
    mount(kind);
  } catch {
    // If even the DOM cannot be built there is nothing to do; a stack trace is still never shown.
  }
}

function mount(kind: "device" | "oops"): void {
  const root = document.createElement("div");
  root.className = "mk-fatal";
  root.dataset["health"] = kind;
  root.setAttribute("role", "alert");
  const style = document.createElement("style");
  style.textContent = CSS;
  const box = document.createElement("div");
  box.className = "mk-fatal-box";
  const art = document.createElement("span");
  art.className = "mk-fatal-art";
  art.setAttribute("aria-hidden", "true");
  art.innerHTML = healthArt(kind satisfies HealthArtId);
  box.appendChild(art);

  const labels: Array<[HTMLElement, string]> = [[root, kind === "device" ? "ui.health.device" : "ui.health.oops"]];
  if (kind === "oops") {
    const acts = document.createElement("div");
    acts.className = "mk-fatal-acts";
    const btn = (html: string, key: string, label: string, onpress: () => void, cls = "") => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `mk-fatal-btn ${cls}`;
      b.dataset["health"] = key;
      b.innerHTML = html;
      b.onclick = onpress;
      labels.push([b, label]);
      return b;
    };
    acts.append(
      btn(iconSvg("act.redo", null), "retry", "ui.health.retry", () => location.reload(), "ok"),
      btn(healthArt("backup"), "restore", "ui.health.restore", () => void restore(root)),
    );
    box.appendChild(acts);
  }
  root.append(style, box);
  document.body.appendChild(root);
  void applyLabels(labels);
}

/** Screen reader labels are added once the locale pack arrives (the screen still works if it never does). */
async function applyLabels(labels: Array<[HTMLElement, string]>): Promise<void> {
  try {
    const log: Log = { event: (sys, ev, data) => diagAdd(sys, ev, data) };
    const i18n = await createI18n({ saved: "auto", dev: import.meta.env.DEV, override: new URLSearchParams(location.search).get("lang"), log });
    for (const [el, key] of labels) if (i18n.has(key)) el.setAttribute("aria-label", i18n.t(key));
  } catch {
    // Stays unlabeled.
  }
}

/** "Restore from backup": same as the save recovery screen (parent gate, preview, confirmation). */
async function restore(fatalRoot: HTMLElement): Promise<void> {
  try {
    const extra = Object.entries(import.meta.glob("../../../../../packages/content/dist/*.pack.json", { eager: true, import: "default" }))
      .filter(([p]) => !p.endsWith("/core.pack.json"))
      .map(([, v]) => v as unknown as ContentPack);
    const content = new ContentDb([corePack as unknown as ContentPack, ...extra]);
    fatalRoot.remove();
    shown = false;
    await showLoadProblem({
      outcome: { kind: "recovery", corrupt: [] },
      storage: pickStorage(),
      content,
      log: { event: (sys, ev, data) => diagAdd(sys, ev, data) },
      appBuild: APP_BUILD,
      manifestHash: manifest.packs.map((p) => p.sha256).join("").slice(0, 16),
      dev: import.meta.env.DEV,
      params: new URLSearchParams(location.search),
    });
  } catch (e) {
    diagAdd("app", "restore_screen_fail", { err: errText(e) }, true);
    reportFatal(e);
  }
}
