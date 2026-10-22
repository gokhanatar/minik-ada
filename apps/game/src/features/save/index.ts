import { Capacitor, registerPlugin } from "@capacitor/core";
import { minikFileName, nameFilter, settings, world } from "@minik/core";
import { diagFileName, NativeShare, ParentGate, ShareGateway, WebShare } from "@minik/platform";
import { setSaveBridge, type SaveBridge, type SaveCard } from "@minik/ui";
import { registerFeature, type GameContext } from "../../app/context";
import { SIM_HZ } from "../../app/loop";
import { askParentGate } from "../../photo/gate-dialog";
import { APP_VERSION } from "../../ui/locales";
import { diagText } from "../health/diag";
import { cancelPick, pickMinikFile, saveMinikFile } from "./file-io";
import { applyImport, buildExport, cardOf, inspectImport, runWipeOps, wipeBackupBytes, type CardData, type WipeFlow } from "./lifecycle";
import { captureThumb } from "./thumb";

/**
 * Kayıt yaşam döngüsü (docs/66 İP-01; docs/39, docs/41, plan §7.4–7.5):
 * - Her eylemden sonraki karede günlük diske iner; sekme kapat-aç son eylemi kaybetmez.
 * - pagehide / görünmez / Capacitor App pause: oyun saati kayda (`world.sync`) + flush + anlık görüntü.
 * - Oynama süresinin her dakikasında anlık görüntü (plan §7.4 "60 sn").
 * - `parent.backup` (.minik dışa/içe aktarma) ve `parent.wipe` (Verilerimi sil) panellerinin köprüsü.
 */

const SNAPSHOT_EVERY_TICKS = 60 * SIM_HZ;

interface AppPlugin {
  addListener(ev: "pause" | "resume", fn: () => void): Promise<{ remove(): Promise<void> }>;
}

let off: Array<() => void> = [];

function mountSave(ctx: GameContext): void {
  const { store, log } = ctx;
  const save = ctx.services.save;
  const storage = ctx.services.storage;
  // Yeniden yükleme öncesi: eski durum artık diske yazılmaz.
  let halted = false;

  // 1) Eylem -> bir sonraki karede flush (önemli komutları SaveManager zaten hemen yazar).
  let dirty = false;
  off.push(store.onCommit(() => (dirty = true)));
  off.push(
    ctx.loop.onFrame(() => {
      if (!dirty || halted) return;
      dirty = false;
      void save.flush();
    }),
  );
  off.push(ctx.loop.onSimTick((tick) => tick % SNAPSHOT_EVERY_TICKS === 0 && !halted && void save.snapshot()));

  // 2) Arka plana geçiş: oyun saatini kayda yaz, günlüğü indir, anlık görüntü al.
  const recordPlay = () => {
    const d = new Date();
    const look = world.season(store.getRoot(), { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }).look;
    store.dispatch({ type: "world.sync", payload: { look } }, "system");
  };
  const persist = (why: string) => {
    if (halted) return;
    recordPlay();
    void save
      .flush()
      .then(() => save.snapshot())
      .catch((e) => log.event("save", "persist_fail", { why, err: String(e) }));
  };
  const onHide = () => document.hidden && persist("hidden");
  const onPageHide = () => persist("pagehide");
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", onPageHide);
  off.push(() => document.removeEventListener("visibilitychange", onHide), () => window.removeEventListener("pagehide", onPageHide));
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("App")) {
    const app = registerPlugin<AppPlugin>("App");
    const handles = [app.addListener("pause", () => persist("pause")), app.addListener("resume", () => !halted && void save.flush())];
    off.push(() => handles.forEach((h) => void h.then((x) => x.remove())));
  }

  // 3) Panel köprüsü.
  const gate = new ParentGate({ now: () => Date.now(), random: Math.random });
  const appBuild = () => store.getRoot().meta.appBuild;
  const platform = (): "ios" | "android" | "web" => {
    const p = Capacitor.getPlatform();
    return p === "ios" || p === "android" ? p : "web";
  };
  const lists = nameFilter.filterLists(ctx.content);
  let pending: { profile: Parameters<typeof applyImport>[0]["profile"]; unverified: boolean } | null = null;
  let wipe: WipeFlow | null = null;
  const urls: string[] = [];
  const toUrl = (bytes: Uint8Array | null): string | null => {
    if (!bytes) return null;
    const u = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/webp" }));
    urls.push(u);
    return u;
  };
  const card = (c: CardData, thumb: Uint8Array | null): SaveCard => ({ ...c, thumb: toUrl(thumb) });

  /** Diskteki durumu dondurur: son anlık görüntü, sonra yönetici durur. */
  const halt = async () => {
    await save.flush();
    await save.snapshot();
    save.stop();
    halted = true;
  };
  const resume = async () => {
    halted = false;
    await save.start();
  };
  const reload = () => location.reload();

  // Tanılama dökümü: foto modundan bağımsız kapı; yalnızca dosya paylaşımı mümkünse (Web Share / yerel) sunulur.
  const nativeShare = new NativeShare();
  const webShare = new WebShare();
  const diagTarget = nativeShare.canShare("file") ? nativeShare : webShare.canShare("file") ? webShare : null;
  const diagShare = diagTarget ? new ShareGateway(diagTarget) : null;
  let diagN = 0;

  const bridge: SaveBridge = {
    ...(diagShare
      ? {
          async exportDiag() {
            try {
              if (diagShare.needsGate()) {
                const token = await askParentGate(ctx.uiHost, gate, "share");
                if (!token) return "cancelled" as const;
                diagShare.grant(token);
              }
              const r = await diagShare.shareTextFile({ text: diagText(), fileName: diagFileName(++diagN) });
              log.event("save", r.ok ? "diag_export_ok" : "diag_export_fail", r.ok ? { outcome: r.value } : { code: r.code });
              return !r.ok ? ("failed" as const) : r.value === "dismissed" ? ("cancelled" as const) : ("shared" as const);
            } catch (e) {
              log.event("save", "diag_export_fail", { err: String(e).slice(0, 80) });
              return "failed" as const;
            }
          },
        }
      : {}),
    async current() {
      return card(cardOf(store.getRoot()), await captureThumb(ctx));
    },
    async gate(scope) {
      const token = await askParentGate(ctx.uiHost, gate, scope);
      if (!token) return false;
      if (scope === "delete_data") wipe = settings.dataWipe.step(settings.dataWipe.start(), { kind: "gate_passed", scope }, store.getRoot().meta.seq);
      return true;
    },
    async exportFile() {
      if (halted) return "failed";
      recordPlay();
      await save.flush();
      try {
        const now = Date.now();
        const thumb = await captureThumb(ctx);
        const bytes = buildExport(store.getRoot(), { exportedAt: now, appVersion: APP_VERSION, platform: platform(), ...(thumb ? { thumb } : {}) });
        const r = await saveMinikFile(bytes, minikFileName(now));
        log.event("save", r === "failed" ? "export_write_fail" : "export_write_ok", { outcome: r, bytes: bytes.length });
        return r;
      } catch (e) {
        log.event("save", "export_write_fail", { err: String(e).slice(0, 80) });
        return "failed";
      }
    },
    async pickImport() {
      pending = null;
      // Seçici eşzamanlı açılır (dokunuşun içinde); doğrulama dosya gelince.
      const picked = await pickMinikFile();
      if (!picked.ok) {
        if (picked.reason === "cancelled") return null;
        log.event("save", "import_reject", { reason: picked.reason });
        return { ok: false, problem: picked.reason === "too_large" ? "broken" : "failed" };
      }
      const r = inspectImport(picked.bytes, { content: ctx.content, contentVersion: ctx.content.contentVersion, nameFilter: (t) => nameFilter.checkText(t, lists).ok, gameMs: ctx.loop.playMs });
      if (!r.ok) {
        log.event("save", "import_reject", { reason: r.reason });
        return { ok: false, problem: r.problem };
      }
      pending = { profile: r.profile, unverified: r.unverified };
      return { ok: true, incoming: card(r.card, r.thumb), current: await bridge.current() };
    },
    async confirmImport() {
      const p = pending;
      if (!p || halted) return { ok: false, problem: "failed" };
      recordPlay();
      await halt();
      const res = await applyImport({ storage, current: store.getRoot(), profile: p.profile, unverified: p.unverified, appBuild: appBuild(), nowMs: Date.now(), log });
      if (!res.ok) {
        log.event("save", "import_write_fail", { err: res.error });
        await resume();
        return { ok: false, problem: "failed" };
      }
      log.event("save", "import_ok", { unverified: p.unverified });
      pending = null;
      reload();
      return { ok: true };
    },
    dropImport() {
      pending = null;
      cancelPick();
      for (const u of urls.splice(0)) URL.revokeObjectURL(u);
    },
    async wipeBegin() {
      if (!wipe || wipe.step !== "summary") return null;
      const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
      wipe = settings.dataWipe.step(wipe, { kind: "summary_ok", seed, nowMs: Date.now() }, store.getRoot().meta.seq);
      return wipe.code ? { code: wipe.code } : null;
    },
    async wipeConfirm(input) {
      const W = settings.dataWipe;
      if (!wipe || halted) return "cancelled";
      const seq = store.getRoot().meta.seq;
      if (wipe.step === "confirm") {
        wipe = W.step(wipe, { kind: "code", input }, seq);
        if (wipe.step === "cancelled") {
          wipe = null;
          return "cancelled";
        }
        if (wipe.step === "confirm") return "wrong";
      }
      if (wipe.step === "backup") {
        // Otomatik yedek: silmeden önce son durum (yazılamazsa silme yapılmaz).
        recordPlay();
        await save.flush();
        const root = store.getRoot();
        const ok = await runWipeOps(storage, W.ops(wipe), () => wipeBackupBytes(root, appBuild(), Date.now()));
        wipe = W.step(wipe, { kind: "backup_done", ok }, seq);
        log.event("save", ok ? "wipe_backup_ok" : "wipe_backup_fail", { seq });
        if (!ok) return "failed";
      }
      if (wipe.step !== "erase") return "cancelled";
      await halt();
      await runWipeOps(storage, W.ops(wipe), () => new Uint8Array());
      wipe = W.step(wipe, { kind: "erase_done" }, seq);
      log.event("save", "wipe_done", {});
      // Boş dizinlerle açılış `fresh` dalına düşer: yeni kimlik, ilk açılış akışı.
      reload();
      return "done";
    },
    wipeCancel() {
      if (wipe && wipe.step !== "erase" && wipe.step !== "done") wipe = null;
    },
  };
  setSaveBridge(bridge);
  off.push(() => {
    setSaveBridge(null);
    for (const u of urls.splice(0)) URL.revokeObjectURL(u);
  });
}

registerFeature({
  id: "save",
  mount: mountSave,
  dispose() {
    for (const f of off) f();
    off = [];
  },
});
