import { Capacitor } from "@capacitor/core";
import { event as coreEvent, planFileToCode } from "@minik/core";
import { ParentGate, type GateScope } from "@minik/platform";
import type { SaveRoot } from "@minik/schema";
import { type GameContext } from "../../app/context";
import cancelIcon from "../../../../../assets/icons/svg/act-cancel.svg?url";
import { askParentGate } from "../../photo/gate-dialog";
import { label } from "../../photo/strings";
import { APP_VERSION } from "../../ui/locales";
import { saveMinikFile } from "../save/file-io";
import { applyImport } from "../save/lifecycle";
import { flagOn, getLocalDeps, getServices, replaceServices } from "../services";
import { thumbnails } from "../thumbs";
import { activateProfileSafely } from "./activate";
import { ageGateStore, decideGate, type KeyValueStore } from "./age-gate";
import { cdnBase, readAudienceMode, readFirebaseConfig } from "./config";
import { setOnlineHost, type OnlineParentEntry, type OnlinePanelName } from "./host";
import { classifyRootUpdate } from "./device-root";
import { createParentIdentitySource } from "./parent-identity";
import { planFileOf, planShelf } from "./plan-shelf";
import { buildProfile } from "./profile";
import { qrModules } from "./qr";
import { canScanQr, scanQr } from "./scan";
import { accountSource, ageGateSource, backupsSource, conflictSource, consentSource, dataRightsSource, discoverSource, friendsSource, guestbookSource, noteShowcasePhotoSent, parentFriendsSource, publishSource, reportSource, showcaseSource, visitsSource, type OnlineEnv, type ReportTarget } from "./sources";

/**
 * Sets up the online layer (only in the `VITE_ONLINE=1` build and with the `online` flag on;
 * `index.ts` imports it dynamically). `services-firebase` is loaded dynamically FROM HERE; no other
 * game file touches it (.dependency-cruiser.cjs `online/*` rules).
 * This draft never connects to real Firebase: without config the layer is not set up; for the emulator
 * `VITE_FIREBASE_EMULATOR=1`. Deployment and server functions are separate work.
 */

/** Browser/WebView storage; `null` if disabled (private window etc.), and then the band stays in memory for the session only. */
function safeStorage(): KeyValueStore | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Local thumbnail ref -> ~96 px WebP data URL (waits <= 4 s until ready); null otherwise. Only for the cross-session local cache. */
async function thumbDataUrl(ref: string): Promise<string | null> {
  const svc = thumbnails();
  if (!svc || typeof document === "undefined") return null;
  for (let i = 0; i < 40; i++) {
    const url = svc.url(ref, 96);
    if (url) {
      return new Promise<string | null>((res) => {
        const img = new Image();
        img.onload = () => {
          try {
            const c = document.createElement("canvas");
            c.width = 96;
            c.height = 96;
            c.getContext("2d")?.drawImage(img, 0, 0, 96, 96);
            res(c.toDataURL("image/webp", 0.7));
          } catch {
            res(null);
          }
        };
        img.onerror = () => res(null);
        img.src = url;
      });
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
}

export async function composeOnline(ctx: GameContext): Promise<() => void> {
  const cfg = readFirebaseConfig(import.meta.env);
  const local = getLocalDeps();
  if (!cfg || !local) {
    ctx.log.event("online", "compose_skipped", { cfg: cfg !== null, local: local !== null });
    return () => {};
  }
  // services-firebase is loaded only here, via dynamic import (K12).
  const fbm = await import("../../../../../packages/services-firebase/src/index");

  const runtime = fbm.createFirebaseRuntime(cfg);
  // Audience mode + neutral age screen result (only the band on the device). In `kids` mode there is no screen, under-13 rules for everyone.
  const audienceMode = readAudienceMode(import.meta.env);
  const ageGate = ageGateStore(safeStorage());
  const emulator = String(import.meta.env["VITE_FIREBASE_EMULATOR"] ?? "") === "1";
  const gate = new ParentGate({ now: () => Date.now(), random: Math.random });
  const platform = (): "ios" | "android" | "web" => {
    const p = Capacitor.getPlatform();
    return p === "ios" || p === "android" ? p : "web";
  };

  // A pulled root is applied at the next natural pause (docs/40 §3.4 pull step 5): the island is not swapped
  // mid-edit. Meanwhile `getRoot` returns the staged root so sync stays consistent.
  let staged: SaveRoot | null = null;
  const device = {
    getRoot: (): SaveRoot => staged ?? ctx.store.getRoot(),
    setRoot: (r: SaveRoot): void => {
      // A push acknowledgement writes only sync metadata (no page reload); pull / restore is staged (`device-root.ts`).
      const u = classifyRootUpdate(ctx.store.getRoot(), r, staged !== null);
      if (u.kind === "sync_meta") ctx.store.setSyncMeta(u.sync);
      else staged = u.root;
    },
  };
  const commitStaged = async () => {
    const next = staged;
    if (!next) return;
    staged = null;
    await ctx.services.save.snapshot();
    ctx.services.save.stop();
    const res = await applyImport({ storage: ctx.services.storage, current: ctx.store.getRoot(), profile: next, unverified: false, appBuild: ctx.store.getRoot().meta.appBuild, nowMs: Date.now(), log: ctx.log });
    if (res.ok) location.reload();
    else {
      ctx.log.event("online", "pull_apply_fail", { err: res.error });
      await ctx.services.save.start();
    }
  };

  const services = fbm.createFirebaseServices({
    ...local,
    runtime,
    // Collecting the parent identity (Apple/Google/email linking) is the native plugin's job; a fake identity on the emulator, otherwise `denied`.
    parentIdentity: createParentIdentitySource({ emulator, deviceId: local.deviceId }),
    // Server profile: the age screen result (band + coarse country only) goes out from here; there is no date of birth anywhere.
    profile: () => {
      const root = ctx.store.getRoot();
      const dn = root.player.displayName;
      const p = buildProfile({ mode: audienceMode, gate: ageGate.read(), src: { playerId: root.meta.playerId, emblem: dn?.emblem, displayText: dn?.text }, content: ctx.content });
      if (!p) throw new Error("profile_unavailable");
      return p;
    },
    device,
    content: ctx.content,
    cdnBase: cdnBase(import.meta.env),
    openableFlags: ["online.account", "online.sync", "online.friends", "online.visit", "online.publish", "online.challenge", "online.discover"],
    appVersion: APP_VERSION,
    platform: platform(),
  });
  replaceServices(services);
  // Purchases: store transactions are submitted to the server AFTER they are verified and delivered locally (docs/42 §3.5.4). The proof
  // (iOS JWS / Android token) passes through memory only for the duration of this call. `retry` -> the local entitlement is kept, the transaction
  // is not finished and is resubmitted on the next launch; `denied` -> the entitlement is revoked.
  ctx.services.entitlements.setVerifier(async (tx) => fbm.purchaseVerdict(await services.entitlements.verifyTransaction(tx)));
  await services.start().catch((e: unknown) => ctx.log.event("online", "start_failed", { err: String(e) }));

  // Remote (friend) island visit: the report / block buttons exist in the HUD only during this time (child safety: easy access).
  let remote: { ownerId: string; snapshotVer: number } | null = null;
  let reportOff: (() => void) | null = null;
  const panelNames = { agegate: "online.agegate", consent: "online.consent", report: "online.report" } as const;

  const env: OnlineEnv = {
    services: () => getServices() ?? services,
    gate: async (scope: GateScope) => (await askParentGate(ctx.uiHost, gate, scope)) !== null,
    gateFresh: async (scope: GateScope) => (await askParentGate(ctx.uiHost, gate, scope)) !== null,
    qr: qrModules,
    enterVisit: (bytes) => {
      const ok = ctx.services.visit.enterFile(bytes);
      // When a visit starts, panels covering the island (World etc.) close; exit is via the go-home button in the HUD. On the next turn,
      // so the remaining ones close AFTER the calling panel has closed itself.
      if (ok) {
        setTimeout(() => {
          for (let i = 0; i < 8 && ctx.ui.panels.list.length > 0; i++) ctx.ui.close();
        }, 0);
      }
      return ok;
    },
    flag: flagOn,
    audienceMode,
    ageGate,
    locale: () => ctx.i18n.lang,
    openPanel: (panel, source) => ctx.ui.open(panelNames[panel], { source }),
    applyRestored: () => commitStaged(),
    saveExport: (bytes, fileName) => saveMinikFile(bytes, fileName, "application/zip"),
    afterStop: () => services.social.dispose(),
    afterGrant: () => services.social.start(),
    onRemoteVisit: (ref) => {
      remote = ref;
    },
    leaveVisit: () => ctx.services.visit.leave(),
    // Camera scanning: only with the flag on and if the browser has BarcodeDetector (otherwise the button is not drawn).
    canScan: flagOn("online.scan") && canScanQr(),
    scan: () => scanQr(ctx.uiHost, label("photo.ui.exit"), cancelIcon),
    // Local blueprint shelf (publishing candidates) and blueprint file: pure reads (`plan-shelf.ts`); the thumbnail is local and never goes to the server.
    planShelf: () => planShelf(ctx.store.getRoot()),
    planFile: (id, withName) => planFileOf(ctx.store.getRoot(), id, withName),
    store: safeStorage(),
    // Server showcase week -> theme key (same resolution as the offline weekly theme list; the server knows no themes).
    themeOfWeek: (week) => coreEvent.weeklyThemeOfWeek(ctx.content, week)?.key ?? null,
    // Save to shelf: the blueprint goes through the local import pipeline (`blueprint.import`; name filter, budget, unknown parts) and enters the shelf with its source emblem.
    shelve: (bytes, from) => {
      const code = planFileToCode(bytes);
      if (code === null) return { ok: false, code: "invalid" };
      const r = ctx.ui.dispatch({ type: "blueprint.import", payload: { code, ...(from ? { from: [from[0], from[1], from[2]] } : {}) } });
      return r.ok ? { ok: true } : { ok: false, code: r.code ?? "invalid" };
    },
    beginShowcasePhoto: () => {
      // Panels close and photo mode opens; after the capture, the "send to showcase" button in the review runs the sender.
      for (let i = 0; i < 8 && ctx.ui.panels.list.length > 0; i++) ctx.ui.close();
      if (!ctx.services.photo.active) ctx.services.photo.toggle();
    },
    thumbData: (ref) => thumbDataUrl(ref),
  };

  const parentEntries = (): readonly OnlineParentEntry[] => {
    const out: OnlineParentEntry[] = [];
    if (flagOn("online.account")) out.push("consent", "data");
    if (flagOn("online.friends")) out.push("friends");
    if (flagOn("online.sync")) out.push("backups");
    const order: OnlineParentEntry[] = ["consent", "friends", "backups", "data"];
    return order.filter((e) => out.includes(e));
  };
  /** Sub-panels opened from the parent area: if the gate token above is still valid, light actions do not ask again. */
  const openParent = (entry: OnlineParentEntry, gateOpen: () => boolean) => {
    const e: OnlineEnv = { ...env, gate: async (scope) => gateOpen() || (await env.gate(scope)) };
    const go = () => {
      if (entry === "consent") ctx.ui.open("online.consent", { source: consentSource(e) });
      else if (entry === "friends") ctx.ui.open("online.parent.friends", { source: parentFriendsSource(e) });
      else if (entry === "backups") ctx.ui.open("online.parent.backups", { source: backupsSource(e) });
      else ctx.ui.open("online.parent.data", { source: dataRightsSource(e) });
    };
    // Neutral age screen when an online feature is opened for the FIRST TIME (skipped in kids mode): parent entries go through the same gate.
    if (decideGate(audienceMode, ageGate.read()).need) ctx.ui.open("online.agegate", { source: ageGateSource(e, go) });
    else go();
  };

  const openNow = (panel: OnlinePanelName) => {
    if (panel === "account" && flagOn("online.account")) ctx.ui.open("online.account", { source: accountSource(env) });
    else if (panel === "friends" && flagOn("online.friends")) ctx.ui.open("online.friends", { source: friendsSource(env) });
    else if (panel === "visits" && flagOn("online.visit")) ctx.ui.open("online.visits", { source: visitsSource(env) });
    else if (panel === "publish" && flagOn("online.publish")) ctx.ui.open("online.publish", { source: publishSource(env) });
    else if (panel === "guestbook" && flagOn("online.visit")) ctx.ui.open("online.guestbook", { source: guestbookSource(env) });
    else if (panel === "showcase" && flagOn("online.challenge")) ctx.ui.open("online.showcase", { source: showcaseSource(env) });
    else if (panel === "discover" && flagOn("online.discover")) ctx.ui.open("online.discover", { source: discoverSource(env) });
  };
  const available = (panel: OnlinePanelName): boolean =>
    panel === "account" ? flagOn("online.account") : panel === "friends" ? flagOn("online.friends") : panel === "visits" || panel === "guestbook" ? flagOn("online.visit") : panel === "showcase" ? flagOn("online.challenge") : panel === "discover" ? flagOn("online.discover") : flagOn("online.publish");
  // Neutral age screen when an online feature is opened for the FIRST TIME (in the real flow): if there is no band on the device, it appears first.
  // Skipped in `kids` mode. In the default build this file is never loaded, so the screen NEVER appears.
  const open = (panel: OnlinePanelName) => {
    const d = decideGate(audienceMode, ageGate.read());
    if (d.need) ctx.ui.open("online.agegate", { source: ageGateSource(env, () => openNow(panel)) });
    else openNow(panel);
  };
  // Showcase photo sender (photo mode review): if the flag + publishing permission are present; for under-13s the parent gate (`share`) is inside the function.
  const showcasePhoto = (): ((jpeg: Uint8Array) => Promise<boolean>) | null => {
    if (!flagOn("online.challenge")) return null;
    const social = (getServices() ?? services).social;
    if (!social.capabilities().publishPlans) return null;
    return async (jpeg) => {
      const g = decideGate(audienceMode, ageGate.read());
      if ((g.need || g.band === "under_13") && !(await env.gate("share"))) return false;
      const r = await social.submitShowcasePhoto({ file: jpeg });
      // After submission the showcase opens (status: pending); on the next turn, after the photo mode exit has finished.
      if (r.ok) {
        noteShowcasePhotoSent();
        setTimeout(() => open("showcase"), 0);
      }
      return r.ok;
    };
  };
  setOnlineHost({ open, available, parentEntries, openParent, showcasePhoto });

  // Conflict card: once divergence is detected, shown once at the next natural pause (when no panel is open).
  let wantConflict = false;
  let deferred = false;
  const offs: Array<() => void> = [
    services.sync.onStateChange((s) => {
      if (s === "conflict" && !deferred) wantConflict = true;
    }),
    ctx.loop.onFrame(() => {
      // When the remote visit ends (go home, block, side effect), the report button is removed.
      if (!ctx.services.visit.active) {
        remote = null;
        reportOff?.();
        reportOff = null;
      } else if (remote && !reportOff) {
        const target: ReportTarget = { kind: "island", ownerId: remote.ownerId, snapshotVer: remote.snapshotVer };
        reportOff = ctx.ui.hudSlots.add({ id: "visit.report", area: "top", icon: "icon.place.warning", labelKey: "ui.online.report.title", order: 6, press: () => ctx.ui.open("online.report", { source: reportSource(env, target) }) });
      }
    }),
    () => reportOff?.(),
    ctx.loop.onSimTick(() => {
      if (wantConflict && ctx.ui.panels.list.length === 0 && !ctx.services.visit.active) {
        wantConflict = false;
        ctx.ui.open("online.conflict", { source: conflictSource(env, () => (deferred = true)) });
      } else if (staged && ctx.ui.panels.list.length === 0) void commitStaged();
    }),
  ];
  // At startup: first the active profile (server claims; the rules check these), then a single sync.
  // Neither blocks the game; errors are only logged (offline-first).
  void activateProfileSafely(services.account, ctx.log).then(() => {
    if (flagOn("online.sync")) void services.sync.syncNow("launch");
    // The profile is activated (server claims ready): resubmit unfinished store transactions to the server.
    void ctx.services.entitlements.refresh();
  });

  return () => {
    for (const off of offs) off();
    ctx.services.entitlements.setVerifier(null);
    setOnlineHost(null);
    services.dispose();
    void runtime.dispose();
  };
}
