import type { FakeServer } from "@minik/testkit";
import type { ServiceResult } from "@minik/services";
import { isObj } from "../errors";
import { PortError, type AuthPort, type CallableName, type DocData, type DocPort, type FilePort, type Runtime } from "../ports";

/**
 * Test bağdaştırıcısı: `Runtime` portlarını testkit `FakeServer`'ına bağlar. Böylece Firebase
 * uygulamasının protokol mantığı (senkron, çatışma) emülatör olmadan, sahte sunucuyla AYNI
 * sözleşme testlerinden geçer. Üretim kodu değildir; paketin dışa aktarımında yer almaz.
 */

function unwrap<T>(r: ServiceResult<T>): T {
  if (!r.ok) throw new PortError(r.error.code === "invalid" ? "invalid-argument" : r.error.code === "not_found" ? "not-found" : r.error.code, r.error.detail);
  return r.value;
}

class MemoryDocs implements DocPort {
  private readonly data = new Map<string, DocData>();
  private readonly watchers = new Map<string, Set<(d: DocData | null) => void>>();

  set(path: string, d: DocData): void {
    this.data.set(path, d);
    for (const w of this.watchers.get(path) ?? []) w(d);
  }
  async get(path: string) {
    return this.data.get(path) ?? null;
  }
  async list() {
    return [];
  }
  watch(path: string, onData: (d: DocData | null) => void) {
    let set = this.watchers.get(path);
    if (!set) this.watchers.set(path, (set = new Set()));
    set.add(onData);
    onData(this.data.get(path) ?? null);
    return () => {
      set.delete(onData);
    };
  }
  watchList() {
    return () => {};
  }
}

export class FakeServerRuntime implements Runtime {
  readonly docs = new MemoryDocs();
  /** Çağıran bağlamı: gerçek sunucuda oturumun `pid` talebi; burada ilk `syncBegin`'den (ya da kurucudan) öğrenilir. */
  private playerId: string | null;
  private clock = 1_790_000_000_000;
  /** Yükleme yolu -> bileti isteyen `requestId` (sunucunun cihaz belgesine yazdığı `lastRequestId`). */
  private readonly lastRequestId = new Map<string, string>();

  constructor(
    private readonly server: FakeServer,
    o: { playerId?: string; uid?: string } = {},
  ) {
    this.playerId = o.playerId ?? null;
    this.uidValue = o.uid ?? "fake-uid";
  }
  private readonly uidValue: string;

  readonly auth: AuthPort = {
    uid: () => this.uidValue,
    isAnonymous: () => false,
    ensureGuest: async () => this.uidValue,
    linkParent: async () => ({ uid: this.uidValue, existing: false }),
    signOut: async () => {},
    onChange: () => () => {},
  };

  private pid(): string {
    if (!this.playerId) throw new PortError("failed-precondition", "no_active_profile");
    return this.playerId;
  }

  /** Ham yük sunucuya OLDUĞU GİBİ gider (sunucu ortak şemayla ayrıştırır); yanıt da ham döner (istemci ayrıştırır). */
  readonly calls = {
    call: async (name: CallableName, data: unknown): Promise<unknown> => {
      switch (name) {
        case "syncBegin": {
          const meta = isObj(data) && isObj(data["meta"]) ? data["meta"] : null;
          if (meta && typeof meta["playerId"] === "string") this.playerId = meta["playerId"];
          const res = unwrap(await this.server.syncBegin(data));
          if (isObj(data) && typeof data["requestId"] === "string" && res.ticket) this.lastRequestId.set(res.ticket.uploadPath, data["requestId"]);
          return res;
        }
        case "syncResolve":
          return unwrap(await this.server.syncResolve(this.pid(), data));
        case "backupList":
          return unwrap(await this.server.backupList(this.pid()));
        case "backupRestore":
          return unwrap(await this.server.backupRestore(this.pid(), data));
        case "accountLink":
          return unwrap(await this.server.accountLink(this.uidValue, data));
        default:
          throw new PortError("unavailable", name);
      }
    },
  };

  readonly files: FilePort = {
    put: async (path, bytes) => {
      const m = /^saves\/([^/]+)\/incoming\/([^/]+)-(\d+)\.minik$/.exec(path);
      if (!m) throw new PortError("unauthorized", path);
      const outcome = unwrap(await this.server.upload(path, bytes));
      const [, pid, did] = m as unknown as [string, string, string];
      const seq = Number(m[3]);
      // Sunucu tetikleyicisinin cihaz belgesine yazdığı sonuç (docs/40 §3.4 adım 5–6).
      this.docs.set(`players/${pid}/devices/${did}`, {
        lastSeq: seq,
        lastAckSeq: outcome === "conflict" ? 0 : seq,
        syncState: outcome === "conflict" ? "conflict" : "ok",
        lastRequestId: this.lastRequestId.get(path) ?? "",
        lastResult: outcome,
      });
    },
    get: async (path) => unwrap(await this.server.download(path)),
  };

  async fetchBytes(): Promise<Uint8Array> {
    throw new PortError("unavailable");
  }
  async fetchJson(): Promise<unknown> {
    throw new PortError("unavailable");
  }
  nowMs(): number {
    return (this.clock += 1_000);
  }
}

