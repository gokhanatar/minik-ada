import type { FakeServer } from "@minik/testkit";
import type { SaveMeta, ServiceResult } from "@minik/services";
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
  private readonly tickets = new Map<string, { requestId: string; meta: SaveMeta }>();
  private clock = 1_790_000_000_000;

  constructor(private readonly server: FakeServer) {}

  readonly auth: AuthPort = {
    uid: () => "fake-uid",
    isAnonymous: () => false,
    ensureGuest: async () => "fake-uid",
    linkParent: async () => ({ uid: "fake-uid", existing: false }),
    signOut: async () => {},
    onChange: () => () => {},
  };

  readonly calls = {
    call: async (name: CallableName, data: unknown): Promise<unknown> => {
      const d = isObj(data) ? data : {};
      switch (name) {
        case "syncBegin": {
          const req = d as unknown as { requestId: string; meta: SaveMeta; appContentVersion: string };
          const b = unwrap(await this.server.syncBegin(req));
          if (b.ticket) this.tickets.set(b.ticket, { requestId: req.requestId, meta: req.meta });
          return b;
        }
        case "syncResolve": {
          unwrap(await this.server.chooseConflict(String(d["playerId"]), String(d["deviceId"]), d["choice"] === "remote" ? "remote" : "local"));
          return {};
        }
        case "backupList": {
          const ins = this.server.inspect(String(d["playerId"]));
          return { items: [...ins.history, ...ins.conflict].map((s, i) => ({ id: `b-${i}`, meta: s.meta })) };
        }
        default:
          throw new PortError("unavailable", name);
      }
    },
  };

  readonly files: FilePort = {
    put: async (path, bytes, meta) => {
      const m = /^saves\/([^/]+)\/incoming\/([^/]+)-(\d+)\.minik$/.exec(path);
      if (!m || !meta?.ticket) throw new PortError("unauthorized", path);
      const t = this.tickets.get(meta.ticket);
      const outcome = unwrap(await this.server.upload(meta.ticket, bytes));
      const [, pid, did] = m as unknown as [string, string, string];
      const seq = t?.meta.seq ?? Number(m[3]);
      // Sunucu tetikleyicisinin cihaz belgesine yazdığı sonuç (docs/40 §3.4 adım 5–6).
      this.docs.set(`players/${pid}/devices/${did}`, {
        lastSeq: seq,
        lastAckSeq: outcome === "conflict" ? 0 : seq,
        syncState: outcome === "conflict" ? "conflict" : "ok",
        lastRequestId: t?.requestId ?? "",
        lastResult: outcome,
      });
    },
    get: async (path) => {
      const m = /^saves\/([^/]+)\/current\.minik$/.exec(path);
      if (!m) throw new PortError("not-found", path);
      return unwrap(await this.server.download(m[1]!));
    },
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

