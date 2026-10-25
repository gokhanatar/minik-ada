import type { AudienceMode } from "@minik/schema";
import { compareContentVersion, importIsland, sha256, toHex, type ImportContent, type ImportResult } from "@minik/core";
import {
  BackupRestoreRequest,
  SyncBeginRequest,
  SyncResolveRequest,
  type BackupListResponse,
  type BackupRestoreResponse,
  type SyncBeginResponse,
  type SyncDecision,
  type SyncResolveResponse,
  type UploadTicket,
} from "@minik/schema";
import { compareVectors, mergeVectors, sErr, sOk, type SaveMeta, type ServiceResult } from "@minik/services";
import { FakeWorld, type FakeCaller, type WireOutcome } from "./fake-world";

/**
 * Sahte (bellek içi) sunucu (docs/40 §3.12, plan §7.10): belge deposu + dosya deposu + çağrılabilir
 * uç noktalar. Senkron protokolünü (docs/40 §3.4–3.5) ve ziyaret yükünü AYNI `core` doğrulayıcısıyla
 * (`importIsland`) uygular; 1.5'te gerçek arka uç aynı sözleşme testlerinden geçer. Ağ kodu yoktur.
 * Güvenlik Kuralları modellenmez.
 *
 * Çağrılabilir uç noktalar (`syncBegin`, `syncResolve`, `backupList/Restore`, `accountLink`) ham (`unknown`) yük alır ve
 * gerçek sunucuyla AYNI ortak tel sözleşmesine (`@minik/schema` sync-wire) göre ayrıştırır; bu yüzden istemci ile sunucu
 * arasındaki yük uyumsuzluğu sahte sunucuyla koşan normal testlerde de kırılır.
 */

export interface StoredSave {
  bytes: Uint8Array;
  meta: SaveMeta;
}

interface DeviceDoc {
  lastAckSeq: number;
  syncState: "ok" | "conflict";
}

interface PlayerDoc {
  current: StoredSave | null;
  history: StoredSave[];
  conflict: StoredSave[];
  devices: Map<string, DeviceDoc>;
}

export type Decision = SyncDecision;
export type BeginResponse = SyncBeginResponse;

export type UploadOutcome = "promoted" | "equal" | "conflict";

export type PlanValidator = (bytes: Uint8Array) => { ok: boolean; reason?: string };

export interface FakeServerOptions {
  content: ImportContent;
  /** Sunucunun bildiği içerik sürümü (Functions dağıtımı). */
  contentVersion: string;
  /** Plan zarfı doğrulayıcısı (`core` blueprint içe aktarma doğrulayıcısı; istemciyle aynı fonksiyon). */
  planValidator?: PlanValidator;
  /** `mixed` (varsayılan) | `kids`: sunucu `MINIK_AUDIENCE_MODE` karşılığı (ADR 0010). */
  audienceMode?: AudienceMode;
  /** Plan yayını için asgari hesap yaşı (ms); verilmezse 7 gün (docs/33 §3.6). Sözleşme testleri `advanceTime` ile geçer. */
  planMinAgeMs?: number;
}

export const HISTORY_KEEP = 3;

export class FakeServer {
  /** Arıza enjeksiyonu (docs/40 §3.12). */
  readonly faults = { latency: 0, cutUploadAt: null as number | null, corruptDownload: false };
  /** Uç nokta çağrı sayacı (Null/Local uygulamalarda 0 kalmalı). */
  calls = 0;
  private readonly players = new Map<string, PlayerDoc>();
  /** Anahtar: yükleme yolu (`UploadTicket.uploadPath`). */
  private readonly tickets = new Map<string, { playerId: string; deviceId: string; requestId: string; meta: SaveMeta; checksum: string }>();
  private readonly requests = new Map<string, ServiceResult<UploadOutcome>>();
  private readonly snapshots = new Map<string, Uint8Array>();

  /** Hesap, onay, sosyal ve satın alma tarafı (aynı tel sözleşmesi, gerçek sunucu kurallarıyla). */
  readonly world: FakeWorld;

  constructor(private readonly o: FakeServerOptions) {
    this.world = new FakeWorld({ content: o.content, contentVersion: o.contentVersion, ...(o.planMinAgeMs !== undefined ? { planMinAgeMs: o.planMinAgeMs } : {}), hasCloudSave: (pid) => this.players.get(pid)?.current != null, backupCount: (pid) => (this.players.get(pid)?.history.length ?? 0) + (this.players.get(pid)?.conflict.length ?? 0), ...(o.audienceMode ? { audienceMode: o.audienceMode } : {}) });
  }

  /**
   * Hesap/onay/sosyal/satın alma çağrıları (`accountLink`, `profileActivate`, `consent*`, `pairing*`, `parentCode*`,
   * `friend*`, `visitRecord`, `sticker*`, `report`, `purchaseVerify`). Ham yük ortak şemayla ayrıştırılır; hata
   * gerçek bağlayıcıyla AYNI sınıfta (`classifyWireError`) ve aynı nedenle (`fail()` kodu) döner.
   */
  async call(caller: FakeCaller, name: string, raw: unknown): Promise<WireOutcome> {
    await this.hop();
    return this.world.call(caller, name, raw);
  }

  private async hop(): Promise<void> {
    this.calls++;
    for (let i = 0; i < this.faults.latency; i++) await Promise.resolve();
  }

  private doc(playerId: string): PlayerDoc {
    let d = this.players.get(playerId);
    if (!d) {
      d = { current: null, history: [], conflict: [], devices: new Map() };
      this.players.set(playerId, d);
    }
    return d;
  }

  /** Sunucudaki doğrulama: istemcinin kullandığı fonksiyonun aynısı. */
  validate(bytes: Uint8Array, expectKind: "island_full" | "island_snapshot"): ImportResult {
    return importIsland(bytes, { content: this.o.content, contentVersion: this.o.contentVersion, expectKind });
  }

  // ---- Senkron (docs/40 §3.4) ----

  async syncBegin(raw: unknown): Promise<ServiceResult<SyncBeginResponse>> {
    await this.hop();
    const parsed = SyncBeginRequest.safeParse(raw);
    if (!parsed.success) return sErr("invalid", "bad_request");
    const req = parsed.data;
    const d = this.doc(req.meta.playerId);
    const dev = d.devices.get(req.meta.deviceId);
    // Geriye giden seq: cihaz kimliği yeniden üretilmeli (SYN-C12).
    if (dev && req.meta.seq < dev.lastAckSeq) return sErr("denied", "seq_backwards");
    const cur = d.current;
    if (!cur) return sOk({ decision: "first", ticket: this.issue(req), downloadPath: null, server: null });
    // Sunucudaki kayıt daha yeni içerikten: ne it ne çek; yerel oynanış sürer (SYN-C10).
    if (compareContentVersion(cur.meta.contentVersion, req.appContentVersion) > 0) return sOk({ decision: "deferred", ticket: null, downloadPath: null, server: cur.meta });
    const order = compareVectors(req.meta.vv, cur.meta.vv);
    const download = `saves/${req.meta.playerId}/current.minik`;
    switch (order) {
      case "equal":
        return sOk({ decision: "equal", ticket: null, downloadPath: null, server: cur.meta });
      case "behind":
        return sOk({ decision: "behind", ticket: null, downloadPath: download, server: cur.meta });
      case "ahead":
        return sOk({ decision: "ahead", ticket: this.issue(req), downloadPath: null, server: cur.meta });
      case "concurrent":
        // Yerel dal yüklenir ve `conflict/` altına alınır (docs/40 §3.4 adım 5').
        return sOk({ decision: "concurrent", ticket: this.issue(req), downloadPath: download, server: cur.meta });
    }
  }

  private issue(req: SyncBeginRequest): UploadTicket {
    const ticket: UploadTicket = { uploadPath: `saves/${req.meta.playerId}/incoming/${req.meta.deviceId}-${req.meta.seq}.minik`, checksum: req.meta.checksum, maxBytes: 6 * 1024 * 1024 };
    this.tickets.set(ticket.uploadPath, { playerId: req.meta.playerId, deviceId: req.meta.deviceId, requestId: req.requestId, meta: req.meta, checksum: ticket.checksum });
    return ticket;
  }

  /** Yükleme + `onSaveUploaded` tetikleyicisi: checksum -> kap -> şema -> makullük -> işlem içinde cmp. */
  async upload(uploadPath: string, bytes: Uint8Array): Promise<ServiceResult<UploadOutcome>> {
    await this.hop();
    const t = this.tickets.get(uploadPath);
    if (!t) return sErr("not_found", "ticket");
    const prev = this.requests.get(t.requestId);
    if (prev) return prev; // aynı requestId iki kez -> tek terfi (SYN-C09)
    const received = this.faults.cutUploadAt !== null ? bytes.subarray(0, Math.min(this.faults.cutUploadAt, bytes.length)) : bytes;
    if (received.length !== t.meta.size) return sErr("invalid", "size", true);
    if (toHex(sha256(received)) !== t.checksum) return sErr("invalid", "checksum");
    const res = this.validate(received, "island_full");
    if (!res.ok) return sErr("invalid", res.report.reason ?? "rejected");
    const profile = res.profile!;
    if (profile.meta.playerId !== t.playerId) return sErr("invalid", "player");
    const fileVv = profile.meta.sync.vector;
    if (compareVectors(fileVv, t.meta.vv) !== "equal") return sErr("invalid", "vv");

    const d = this.doc(t.playerId);
    const stored: StoredSave = { bytes: received.slice(), meta: t.meta };
    const dev = d.devices.get(t.deviceId) ?? { lastAckSeq: 0, syncState: "ok" as const };
    let outcome: UploadOutcome;
    const order = d.current ? compareVectors(t.meta.vv, d.current.meta.vv) : "ahead";
    if (order === "ahead") {
      if (d.current) d.history = [d.current, ...d.history].slice(0, HISTORY_KEEP);
      d.current = stored;
      d.devices.set(t.deviceId, { lastAckSeq: t.meta.seq, syncState: "ok" });
      outcome = "promoted";
    } else if (order === "equal") {
      d.devices.set(t.deviceId, { lastAckSeq: t.meta.seq, syncState: "ok" });
      outcome = "equal";
    } else {
      d.conflict.push(stored);
      d.devices.set(t.deviceId, { ...dev, syncState: "conflict" });
      outcome = "conflict";
    }
    const r = sOk(outcome);
    this.requests.set(t.requestId, r);
    return r;
  }

  /** Depolama okuması (`current`, `history/{seq}`, `conflict/{deviceId}-{seq}`). */
  async download(path: string): Promise<ServiceResult<Uint8Array>> {
    await this.hop();
    const out = this.read(path);
    return out ? sOk(out) : sErr("not_found");
  }

  /**
   * Çatışma çözümü (docs/40 §3.5), gerçek `syncResolve` ile aynı anlam: `server` -> uzak dal kalır, yüklenmiş yerel dal
   * `conflict/`'ta saklanır; `local` -> yüklenmiş yerel dal baş olur, eski `current` `conflict/`'a taşınır; `vv` birleşir.
   */
  async syncResolve(playerId: string, raw: unknown): Promise<ServiceResult<SyncResolveResponse>> {
    await this.hop();
    const parsed = SyncResolveRequest.safeParse(raw);
    if (!parsed.success) return sErr("invalid", "bad_request");
    const req = parsed.data;
    const d = this.doc(playerId);
    const dev = d.devices.get(req.deviceId);
    if (!d.current || !dev || dev.syncState !== "conflict") return sErr("conflict", "no_conflict");
    if (req.choice === "server") {
      d.devices.set(req.deviceId, { lastAckSeq: req.seq, syncState: "ok" });
      return sOk({ seq: d.current.meta.seq });
    }
    const ix = d.conflict.findIndex((c) => c.meta.deviceId === req.deviceId && c.meta.seq === req.seq);
    if (ix < 0) return sErr("not_found", "conflict_expired");
    const [own] = d.conflict.splice(ix, 1);
    d.conflict.push(d.current);
    d.current = { bytes: own!.bytes, meta: { ...own!.meta, vv: mergeVectors(d.current.meta.vv, own!.meta.vv) } };
    d.devices.set(req.deviceId, { lastAckSeq: req.seq, syncState: "ok" });
    return sOk({ seq: req.seq });
  }

  /** Yedekler = `history` + `conflict` (kimlikler gerçek sunucuyla aynı: `history/{seq}`, `conflict/{deviceId}-{seq}`). */
  async backupList(playerId: string): Promise<ServiceResult<BackupListResponse>> {
    await this.hop();
    const d = this.doc(playerId);
    return sOk({ items: [...d.history.map((s) => ({ id: `history/${s.meta.seq}`, meta: s.meta })), ...d.conflict.map((s) => ({ id: `conflict/${s.meta.deviceId}-${s.meta.seq}`, meta: s.meta }))] });
  }

  /** Geri yükleme: dosyaları DEĞİŞTİRMEZ, yalnızca indirme yolunu verir (istemci doğrulayıp yeni baş olarak iter). */
  async backupRestore(playerId: string, raw: unknown): Promise<ServiceResult<BackupRestoreResponse>> {
    await this.hop();
    const parsed = BackupRestoreRequest.safeParse(raw);
    if (!parsed.success) return sErr("invalid", "bad_request");
    const path = this.pathOf(playerId, parsed.data.id);
    return path && this.read(path) ? sOk({ path }) : sErr("not_found");
  }

  private pathOf(playerId: string, id: string): string | null {
    const h = /^history\/(\d+)$/.exec(id);
    if (h) return `saves/${playerId}/history/${h[1]}.minik`;
    const c = /^conflict\/([0-9a-f-]{36})-(\d+)$/.exec(id);
    return c ? `saves/${playerId}/conflict/${c[1]}-${c[2]}.minik` : null;
  }

  /** Depolama yolundan dosya (Storage okuması): `current`, `history/{seq}`, `conflict/{deviceId}-{seq}`. */
  read(path: string): Uint8Array | null {
    const m = /^saves\/([^/]+)\/(current\.minik|history\/(\d+)\.minik|conflict\/([0-9a-f-]{36})-(\d+)\.minik)$/.exec(path);
    if (!m) return null;
    const d = this.players.get(m[1]!);
    if (!d) return null;
    let found: StoredSave | null | undefined;
    if (m[2] === "current.minik") found = d.current;
    else if (m[3] !== undefined) found = d.history.find((s) => s.meta.seq === Number(m[3]));
    else found = d.conflict.find((s) => s.meta.deviceId === m[4] && s.meta.seq === Number(m[5]));
    if (!found) return null;
    const out = found.bytes.slice();
    if (this.faults.corruptDownload && out.length > 64) out[Math.floor(out.length / 2)]! ^= 0xff;
    return out;
  }

  inspect(playerId: string): { current: StoredSave | null; history: readonly StoredSave[]; conflict: readonly StoredSave[]; device(id: string): DeviceDoc | undefined } {
    const d = this.doc(playerId);
    return { current: d.current, history: d.history, conflict: d.conflict, device: (id) => d.devices.get(id) };
  }

  // ---- Ziyaret yükü (plan §7.10: `.minik` = ziyaret yükünün aynısı) ----

  /** Yalnızca `island_snapshot` kabul edilir: özel ilerleme (`PRIV`) sunucuya ziyaret yükü olarak çıkmaz. */
  async putIslandSnapshot(playerId: string, bytes: Uint8Array): Promise<ServiceResult<{ quarantined: number }>> {
    await this.hop();
    const res = this.validate(bytes, "island_snapshot");
    if (!res.ok) return sErr("invalid", res.report.reason ?? "rejected");
    this.snapshots.set(playerId, bytes.slice());
    return sOk({ quarantined: res.report.quarantined });
  }

  async getIslandSnapshot(playerId: string): Promise<ServiceResult<Uint8Array>> {
    await this.hop();
    const b = this.snapshots.get(playerId);
    return b ? sOk(b.slice()) : sErr("not_found");
  }

  // ---- Plan yayını doğrulaması (docs/30 §3.6; aynı doğrulayıcı sunucuda) ----

  async validatePlan(bytes: Uint8Array): Promise<ServiceResult<void>> {
    await this.hop();
    if (!this.o.planValidator) return sErr("unavailable", "plan_validator");
    const r = this.o.planValidator(bytes);
    return r.ok ? sOk(undefined) : sErr("invalid", r.reason ?? "rejected");
  }
}
