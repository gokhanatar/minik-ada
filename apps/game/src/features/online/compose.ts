import { Capacitor } from "@capacitor/core";
import { ParentGate, type GateScope } from "@minik/platform";
import type { SaveRoot } from "@minik/schema";
import { type GameContext } from "../../app/context";
import cancelIcon from "../../../../../assets/icons/svg/act-cancel.svg?url";
import { askParentGate } from "../../photo/gate-dialog";
import { label } from "../../photo/strings";
import { APP_VERSION } from "../../ui/locales";
import { applyImport } from "../save/lifecycle";
import { flagOn, getLocalDeps, getServices, replaceServices } from "../services";
import { activateProfileSafely } from "./activate";
import { ageGateStore, decideGate, type KeyValueStore } from "./age-gate";
import { cdnBase, readAudienceMode, readFirebaseConfig } from "./config";
import { setOnlineHost, type OnlinePanelName } from "./host";
import { createParentIdentitySource } from "./parent-identity";
import { buildProfile } from "./profile";
import { qrModules } from "./qr";
import { canScanQr, scanQr } from "./scan";
import { accountSource, ageGateSource, conflictSource, friendsSource, visitsSource, type OnlineEnv } from "./sources";

/**
 * Çevrim içi katmanı kurar (yalnızca `VITE_ONLINE=1` derlemesinde ve `online` bayrağı açıkken,
 * `index.ts` dinamik içe aktarır). `services-firebase` BURADAN dinamik yüklenir; başka hiçbir
 * oyun dosyası ona dokunmaz (.dependency-cruiser.cjs `online/*` kuralları).
 * Gerçek Firebase'e bu taslakta bağlanılmaz: yapılandırma yoksa katman kurulmaz; emülatör için
 * `VITE_FIREBASE_EMULATOR=1`. Dağıtım ve sunucu işlevleri ayrı iştir.
 */

/** Tarayıcı/WebView depolaması; kapalıysa (özel pencere vb.) `null` ve bant yalnızca oturum boyunca bellekte kalır. */
function safeStorage(): KeyValueStore | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export async function composeOnline(ctx: GameContext): Promise<() => void> {
  const cfg = readFirebaseConfig(import.meta.env);
  const local = getLocalDeps();
  if (!cfg || !local) {
    ctx.log.event("online", "compose_skipped", { cfg: cfg !== null, local: local !== null });
    return () => {};
  }
  // services-firebase yalnızca burada, dinamik içe aktarmayla yüklenir (K12).
  const fbm = await import("../../../../../packages/services-firebase/src/index");

  const runtime = fbm.createFirebaseRuntime(cfg);
  // Kitle kipi + tarafsız yaş ekranı sonucu (cihazda yalnızca bant). `kids` kipinde ekran yok, herkese 13 altı kuralları.
  const audienceMode = readAudienceMode(import.meta.env);
  const ageGate = ageGateStore(safeStorage());
  const emulator = String(import.meta.env["VITE_FIREBASE_EMULATOR"] ?? "") === "1";
  const gate = new ParentGate({ now: () => Date.now(), random: Math.random });
  const platform = (): "ios" | "android" | "web" => {
    const p = Capacitor.getPlatform();
    return p === "ios" || p === "android" ? p : "web";
  };

  // Çekilen kök bir sonraki doğal durakta uygulanır (docs/40 §3.4 çekme adım 5): düzenleme ortasında
  // ada değiştirilmez. Bu sürede `getRoot` aşamalı kökü verir ki senkron tutarlı kalsın.
  let staged: SaveRoot | null = null;
  const device = {
    getRoot: (): SaveRoot => staged ?? ctx.store.getRoot(),
    setRoot: (r: SaveRoot): void => {
      staged = r;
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
    // Ebeveyn kimliği toplama (Apple/Google/e-posta bağlantısı) yerel eklenti işidir; emülatörde sahte kimlik, aksi `denied`.
    parentIdentity: createParentIdentitySource({ emulator, deviceId: local.deviceId }),
    // Sunucu profili: yaş ekranının sonucu (yalnızca bant + kaba ülke) buradan gider; doğum tarihi hiçbir yerde yok.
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
    openableFlags: ["online.account", "online.sync", "online.friends", "online.visit"],
    appVersion: APP_VERSION,
    platform: platform(),
  });
  replaceServices(services);
  // Satın alma: mağaza işlemleri yerelde doğrulanıp teslim edildikten SONRA sunucuya sunulur (docs/42 §3.5.4). Kanıt
  // (iOS JWS / Android belirteci) yalnızca bu çağrı boyunca bellekten geçer. `retry` -> yerel hak korunur, işlem
  // bitirilmez, sonraki açılışta yeniden sunulur; `denied` -> yetki geri alınır.
  ctx.services.entitlements.setVerifier(async (tx) => fbm.purchaseVerdict(await services.entitlements.verifyTransaction(tx)));
  await services.start().catch((e: unknown) => ctx.log.event("online", "start_failed", { err: String(e) }));

  const env: OnlineEnv = {
    services: () => getServices() ?? services,
    gate: async (scope: GateScope) => (await askParentGate(ctx.uiHost, gate, scope)) !== null,
    qr: qrModules,
    enterVisit: (bytes) => ctx.services.visit.enterFile(bytes),
    flag: flagOn,
    audienceMode,
    ageGate,
    locale: () => ctx.i18n.lang,
    openPanel: (panel, source) => ctx.ui.open(panel === "agegate" ? "online.agegate" : "online.consent", { source }),
    // Kamera taraması: yalnızca bayrak açıkken ve tarayıcıda BarcodeDetector varsa (yoksa düğme çizilmez).
    canScan: flagOn("online.scan") && canScanQr(),
    scan: () => scanQr(ctx.uiHost, label("photo.ui.exit"), cancelIcon),
  };

  const openNow = (panel: OnlinePanelName) => {
    if (panel === "account" && flagOn("online.account")) ctx.ui.open("online.account", { source: accountSource(env) });
    else if (panel === "friends" && flagOn("online.friends")) ctx.ui.open("online.friends", { source: friendsSource(env) });
    else if (panel === "visits" && flagOn("online.visit")) ctx.ui.open("online.visits", { source: visitsSource(env) });
  };
  // Çevrim içi bir özellik İLK KEZ açılırken (gerçek akışta) tarafsız yaş ekranı: cihazda bant yoksa önce o çıkar.
  // `kids` kipinde atlanır. Varsayılan derlemede bu dosya hiç yüklenmez, dolayısıyla ekran ASLA çıkmaz.
  const open = (panel: OnlinePanelName) => {
    const d = decideGate(audienceMode, ageGate.read());
    if (d.need) ctx.ui.open("online.agegate", { source: ageGateSource(env, () => openNow(panel)) });
    else openNow(panel);
  };
  setOnlineHost({ open });

  // Çatışma kartı: ayrışma tespit edilince bir sonraki doğal durakta (açık panel yokken) bir kez.
  let wantConflict = false;
  let deferred = false;
  const offs: Array<() => void> = [
    services.sync.onStateChange((s) => {
      if (s === "conflict" && !deferred) wantConflict = true;
    }),
    ctx.loop.onSimTick(() => {
      if (wantConflict && ctx.ui.panels.list.length === 0 && !ctx.services.visit.active) {
        wantConflict = false;
        ctx.ui.open("online.conflict", { source: conflictSource(env, () => (deferred = true)) });
      } else if (staged && ctx.ui.panels.list.length === 0) void commitStaged();
    }),
  ];
  // Açılışta: önce aktif profil (sunucu talepleri; kurallar bunlara bakar), sonra bir kez senkron.
  // İkisi de oyunu bekletmez; hata yalnızca günlüğe yazılır (çevrimdışı öncelikli).
  void activateProfileSafely(services.account, ctx.log).then(() => {
    if (flagOn("online.sync")) void services.sync.syncNow("launch");
    // Profil etkinleşti (sunucu talepleri hazır): bitmemiş mağaza işlemlerini sunucuya yeniden sun.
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
