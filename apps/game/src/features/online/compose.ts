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

/** Yerel küçük resim ref'i -> ~96 px WebP veri adresi (hazır olana dek ≤ 4 sn bekler); olmazsa null. Yalnız oturumlar arası yerel önbellek içindir. */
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
      // Gönderim onayı yalnızca eşzamanlama üst verisini yazar (sayfa yenilenmez); çekme / geri yükleme aşamalanır (`device-root.ts`).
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
    openableFlags: ["online.account", "online.sync", "online.friends", "online.visit", "online.publish", "online.challenge", "online.discover"],
    appVersion: APP_VERSION,
    platform: platform(),
  });
  replaceServices(services);
  // Satın alma: mağaza işlemleri yerelde doğrulanıp teslim edildikten SONRA sunucuya sunulur (docs/42 §3.5.4). Kanıt
  // (iOS JWS / Android belirteci) yalnızca bu çağrı boyunca bellekten geçer. `retry` -> yerel hak korunur, işlem
  // bitirilmez, sonraki açılışta yeniden sunulur; `denied` -> yetki geri alınır.
  ctx.services.entitlements.setVerifier(async (tx) => fbm.purchaseVerdict(await services.entitlements.verifyTransaction(tx)));
  await services.start().catch((e: unknown) => ctx.log.event("online", "start_failed", { err: String(e) }));

  // Uzak (arkadaş) ada ziyareti: HUD'da raporla / engelle düğmeleri yalnızca bu sürede vardır (çocuk güvenliği: kolay erişim).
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
      // Ziyaret başlayınca adayı örten paneller (Dünya vb.) kapanır; çıkış HUD'daki eve dön düğmesiyledir. Çağıran panel kendini
      // kapattıktan SONRA kalanlar kapansın diye bir sonraki turda.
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
    // Kamera taraması: yalnızca bayrak açıkken ve tarayıcıda BarcodeDetector varsa (yoksa düğme çizilmez).
    canScan: flagOn("online.scan") && canScanQr(),
    scan: () => scanQr(ctx.uiHost, label("photo.ui.exit"), cancelIcon),
    // Yerel plan rafı (yayın adayları) ve plan dosyası: saf okuma (`plan-shelf.ts`); küçük resim yereldir, sunucuya gitmez.
    planShelf: () => planShelf(ctx.store.getRoot()),
    planFile: (id, withName) => planFileOf(ctx.store.getRoot(), id, withName),
    store: safeStorage(),
    // Sunucu vitrin haftası -> tema anahtarı (çevrimdışı haftalık tema listesiyle aynı çözüm; sunucu tema bilmez).
    themeOfWeek: (week) => coreEvent.weeklyThemeOfWeek(ctx.content, week)?.key ?? null,
    // Rafa al: plan yerel içe aktarma hattından geçer (`blueprint.import`; ad süzgeci, bütçe, bilinmeyen parça) ve kaynak amblemiyle rafa girer.
    shelve: (bytes, from) => {
      const code = planFileToCode(bytes);
      if (code === null) return { ok: false, code: "invalid" };
      const r = ctx.ui.dispatch({ type: "blueprint.import", payload: { code, ...(from ? { from: [from[0], from[1], from[2]] } : {}) } });
      return r.ok ? { ok: true } : { ok: false, code: r.code ?? "invalid" };
    },
    beginShowcasePhoto: () => {
      // Paneller kapanır, foto modu açılır; çekimden sonra incelemedeki "vitrine gönder" düğmesi göndericiyi çalıştırır.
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
  /** Ebeveyn alanından açılan alt paneller: üstteki kapı belirteci hâlâ geçerliyse hafif eylemler yeniden sormaz. */
  const openParent = (entry: OnlineParentEntry, gateOpen: () => boolean) => {
    const e: OnlineEnv = { ...env, gate: async (scope) => gateOpen() || (await env.gate(scope)) };
    const go = () => {
      if (entry === "consent") ctx.ui.open("online.consent", { source: consentSource(e) });
      else if (entry === "friends") ctx.ui.open("online.parent.friends", { source: parentFriendsSource(e) });
      else if (entry === "backups") ctx.ui.open("online.parent.backups", { source: backupsSource(e) });
      else ctx.ui.open("online.parent.data", { source: dataRightsSource(e) });
    };
    // Çevrim içi bir özellik İLK KEZ açılırken tarafsız yaş ekranı (kids kipinde atlanır): ebeveyn girişleri de aynı kapıdan geçer.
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
  // Çevrim içi bir özellik İLK KEZ açılırken (gerçek akışta) tarafsız yaş ekranı: cihazda bant yoksa önce o çıkar.
  // `kids` kipinde atlanır. Varsayılan derlemede bu dosya hiç yüklenmez, dolayısıyla ekran ASLA çıkmaz.
  const open = (panel: OnlinePanelName) => {
    const d = decideGate(audienceMode, ageGate.read());
    if (d.need) ctx.ui.open("online.agegate", { source: ageGateSource(env, () => openNow(panel)) });
    else openNow(panel);
  };
  // Vitrin fotoğrafı göndericisi (foto modu incelemesi): bayrak + yayın izni varsa; 13 altı için ebeveyn kapısı (`share`) işlevin içindedir.
  const showcasePhoto = (): ((jpeg: Uint8Array) => Promise<boolean>) | null => {
    if (!flagOn("online.challenge")) return null;
    const social = (getServices() ?? services).social;
    if (!social.capabilities().publishPlans) return null;
    return async (jpeg) => {
      const g = decideGate(audienceMode, ageGate.read());
      if ((g.need || g.band === "under_13") && !(await env.gate("share"))) return false;
      const r = await social.submitShowcasePhoto({ file: jpeg });
      // Gönderim sonrası vitrin açılır (durum: bekliyor); foto modu çıkışı bittikten sonra bir sonraki turda.
      if (r.ok) {
        noteShowcasePhotoSent();
        setTimeout(() => open("showcase"), 0);
      }
      return r.ok;
    };
  };
  setOnlineHost({ open, available, parentEntries, openParent, showcasePhoto });

  // Çatışma kartı: ayrışma tespit edilince bir sonraki doğal durakta (açık panel yokken) bir kez.
  let wantConflict = false;
  let deferred = false;
  const offs: Array<() => void> = [
    services.sync.onStateChange((s) => {
      if (s === "conflict" && !deferred) wantConflict = true;
    }),
    ctx.loop.onFrame(() => {
      // Uzak ziyaret bitince (eve dön, engelle, yan etki) raporla düğmesi kalkar.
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
