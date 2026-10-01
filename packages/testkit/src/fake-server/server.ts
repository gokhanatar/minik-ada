import { compareContentVersion, importIsland, type ImportContent, type ImportResult } from "@minik/core";
import { compareVectors, sErr, sOk, type SaveMeta, type ServiceResult } from "@minik/services";

/**
 * Sahte (bellek içi) sunucu (docs/40 §3.12, plan §7.10): belge deposu + dosya deposu + çağrılabilir
 * uç noktalar. Senkron protokolünü (docs/40 §3.4–3.5) ve ziyaret yükünü AYNI `core` doğrulayıcısıyla
 * (`importIsland`) uygular; 1.5'te gerçek arka uç aynı sözleşme testlerinden geçer. Ağ kodu yoktur.
 * Güvenlik Kuralları modellenmez.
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

export type Decision = "first" | "equal" | "ahead" | "behind" | "concurrent" | "deferred";

export interface BeginResponse {
  decision: Decision;
  ticket: string | null;
  server: SaveMeta | null;
}

export type UploadOutcome = "promoted" | "equal" | "conflict";

export type PlanValidator = (bytes: Uint8Array) => { ok: boolean; reason?: string };

export interface FakeServerOptions {
  content: ImportContent;
  /** Sunucunun bildiği içerik sürümü (Functions dağıtımı). */
  contentVersion: string;
  /** Plan zarfı doğrulayıcısı (`core` blueprint içe aktarma doğrulayıcısı; istemciyle aynı fonksiyon). */
  planValidator?: PlanValidator;
}

export const HISTORY_KEEP = 3;

export class FakeServer {
  /** Arıza enjeksiyonu (docs/40 §3.12). */
  readonly faults = { latency: 0, cutUploadAt: null as number | null, corruptDownload: false };
  /** Uç nokta çağrı sayacı (Null/Local uygulamalarda 0 kalmalı). */
  calls = 0;
  private readonly players = new Map<string, PlayerDoc>();
  private readonly tickets = new Map<string, { playerId: string; deviceId: string; requestId: string; meta: SaveMeta }>();
  private readonly requests = new Map<string, ServiceResult<UploadOutcome>>();
  private readonly snapshots = new Map<string, Uint8Array>();
  private ticketSeq = 0;

  constructor(private readonly o: FakeServerOptions) {}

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

  async syncBegin(req: { requestId: string; meta: SaveMeta; appContentVersion: string }): Promise<ServiceResult<BeginResponse>> {
    await this.hop();
    const d = this.doc(req.meta.playerId);
    const dev = d.devices.get(req.meta.deviceId);
    // Geriye giden seq: cihaz kimliği yeniden üretilmeli (SYN-C12).
    if (dev && req.meta.seq < dev.lastAckSeq) return sErr("denied", "seq_backwards");
    const cur = d.current;
    if (!cur) return sOk({ decision: "first", ticket: this.issue(req), server: null });
    // Sunucudaki kayıt daha yeni içerikten: ne it ne çek; yerel oynanış sürer (SYN-C10).
    if (compareContentVersion(cur.meta.contentVersion, req.appContentVersion) > 0) return sOk({ decision: "deferred", ticket: null, server: cur.meta });
    const order = compareVectors(req.meta.vv, cur.meta.vv);
    if (order === "ahead") return sOk({ decision: "ahead", ticket: this.issue(req), server: cur.meta });
    return sOk({ decision: order, ticket: null, server: cur.meta });
  }

  private issue(req: { requestId: string; meta: SaveMeta }): string {
    const t = `t-${++this.ticketSeq}`;
    this.tickets.set(t, { playerId: req.meta.playerId, deviceId: req.meta.deviceId, requestId: req.requestId, meta: req.meta });
    return t;
  }

  /** Yükleme + `onSaveUploaded` tetikleyicisi: checksum -> kap -> şema -> makullük -> işlem içinde cmp. */
  async upload(ticket: string, bytes: Uint8Array): Promise<ServiceResult<UploadOutcome>> {
    await this.hop();
    const t = this.tickets.get(ticket);
    if (!t) return sErr("not_found", "ticket");
    const prev = this.requests.get(t.requestId);
    if (prev) return prev; // aynı requestId iki kez -> tek terfi (SYN-C09)
    const received = this.faults.cutUploadAt !== null ? bytes.subarray(0, Math.min(this.faults.cutUploadAt, bytes.length)) : bytes;
    if (received.length !== t.meta.size) return sErr("invalid", "size", true);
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
    this.tickets.delete(ticket);
    return r;
  }

  async download(playerId: string): Promise<ServiceResult<Uint8Array>> {
    await this.hop();
    const cur = this.players.get(playerId)?.current;
    if (!cur) return sErr("not_found");
    const out = cur.bytes.slice();
    if (this.faults.corruptDownload && out.length > 64) out[Math.floor(out.length / 2)]! ^= 0xff;
    return sOk(out);
  }

  /** Çatışma seçimi (docs/40 §3.5): `local` ise sunucudaki `current` 30 günlük `conflict/` alanına kopyalanır. */
  async chooseConflict(playerId: string, deviceId: string, choice: "local" | "remote"): Promise<ServiceResult<void>> {
    await this.hop();
    const d = this.doc(playerId);
    if (choice === "local" && d.current) d.conflict.push(d.current);
    const dev = d.devices.get(deviceId);
    if (dev) d.devices.set(deviceId, { ...dev, syncState: "ok" });
    return sOk(undefined);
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
