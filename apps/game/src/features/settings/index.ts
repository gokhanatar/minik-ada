import { matchLocale } from "@minik/i18n";
import { ParentGate } from "@minik/platform";
import { registerFeature, type GameContext } from "../../app/context";
import { getOnlineHost } from "../online/host";
import { createSettingsPort, type SettingsPortHandle } from "./port";
import { topErrorCodes, type DiagStatus, type DiagSummary, type Platform } from "./support-code";

/**
 * Profile menu, Settings, Parent area (docs/66 İP-02; plan §5.3-5.4, K14). A single unobtrusive
 * profile button in the HUD; the store and external links are not in the HUD the child sees and open only
 * from the area behind the parent gate. Settings are written with `settings.set`; the UI shell
 * (text scale, labels, handedness, contrast) and audio (audio bus) subscribe to the store and apply immediately;
 * singletons outside the shell, such as the camera, are synced here.
 */

export const PROFILE_SLOT = "profile";

let off: Array<() => void> = [];

function platformOf(): Platform {
  const cap = (globalThis as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  const p = cap?.getPlatform?.() ?? "web";
  return p === "ios" || p === "android" || p === "web" ? p : "other";
}

function deviceTier(): number {
  const n = (globalThis.navigator as Navigator | undefined)?.hardwareConcurrency ?? 0;
  return n <= 0 ? 0 : n <= 4 ? 1 : n <= 6 ? 2 : 3;
}

export function mountSettings(ctx: GameContext, gate: ParentGate): SettingsPortHandle {
  // Rejected command codes: the "top 2 errors" field of the support code (in-memory counter only).
  const errors = new Map<string, number>();
  let rejected = 0;
  const offEvents = ctx.ui.onEvent((e) => {
    if (e.type === "command" && !e.ok && e.code) {
      rejected++;
      errors.set(e.code, (errors.get(e.code) ?? 0) + 1);
    }
  });

  const diag = (): DiagSummary => {
    const root = ctx.store.getRoot();
    const status: Partial<Record<string, DiagStatus>> = {
      save: "ok",
      store: rejected > 50 ? "degraded" : "ok",
      render: (ctx.engine as { isLost?: boolean }).isLost ? "failed" : "ok",
      i18n: "ok",
      content: "ok",
      input: "ok",
    };
    return { appBuild: root.meta.appBuild, contentVersion: root.meta.contentVersion, platform: platformOf(), deviceTier: deviceTier(), status, topErrors: topErrorCodes(errors), saveHealth: root.quarantine.length };
  };

  const displayNames = (code: string): string => {
    try {
      return new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code;
    } catch {
      return code;
    }
  };

  const port = createSettingsPort({
    store: ctx.store,
    gate,
    i18n: ctx.i18n,
    deviceLocale: (available) => matchLocale(navigator.languages ?? [navigator.language], [...available]),
    localeName: displayNames,
    // Online parent entries: absent if the layer is not set up (default build).
    online: () => {
      const h = getOnlineHost();
      return h ? { entries: () => h.parentEntries(), open: (entry, gateOpen) => h.openParent(entry, gateOpen) } : null;
    },
    diag,
    diagLines: (d) => [
      { key: "settings.parent.support.build", args: { build: d.appBuild } },
      { key: "settings.parent.support.content", args: { content: d.contentVersion } },
      { key: "settings.parent.support.platform", args: { platform: d.platform } },
      { key: "settings.parent.support.renderer", args: { backend: ctx.engine.name } },
      { key: "settings.parent.support.errors", args: { count: rejected } },
    ],
  });

  // Singletons outside the shell: reduced motion and the 15-degree camera step in the Easy tier.
  const sync = () => {
    const root = ctx.store.getRoot();
    ctx.rig.reducedMotion = root.player.settings.reducedMotion;
    ctx.rig.yawSnap = root.player.tier === "easy";
  };
  sync();
  const offStore = ctx.store.subscribe(sync);

  const removeSlot = ctx.ui.hudSlots.add({ id: PROFILE_SLOT, area: "side", icon: "icon.nav.settings", labelKey: "settings.hud.profile", order: 1000, press: () => ctx.ui.open("settings", { port }) });
  // Leaving the parent area or going to background: the token is dropped (docs/42 §3.3).
  // If another feature (e.g. the store's "change limit") opens the parent area without a port, the port is added.
  const offPanels = ctx.ui.onEvent((e) => {
    if (e.type === "panel.closed" && e.id === "parent") port.closeGate();
    else if (e.type === "panel.opened" && (e.id === "parent" || e.id === "settings") && e.args["port"] !== port) ctx.ui.open(e.id, { ...e.args, port });
  });
  const onHidden = () => document.hidden && port.closeGate();
  document.addEventListener("visibilitychange", onHidden);

  off = [offEvents, offStore, removeSlot, offPanels, () => document.removeEventListener("visibilitychange", onHidden), () => port.closeGate()];
  return port;
}

registerFeature({
  id: "settings",
  mount(ctx) {
    mountSettings(ctx, new ParentGate({ now: () => Date.now(), random: Math.random }));
  },
  dispose() {
    for (const f of off) f();
    off = [];
  },
});
