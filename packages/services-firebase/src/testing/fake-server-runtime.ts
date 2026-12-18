import type { FakeServer } from "@minik/testkit";
import type { ServiceResult } from "@minik/services";
import { isObj } from "../errors";
import { PortError, type AuthPort, type CallableName, type DocData, type DocPort, type FilePort, type Runtime } from "../ports";

/**
 * Test adapter: wires the `Runtime` ports to the testkit `FakeServer`. This way the protocol logic of the Firebase
 * implementation (sync, conflict) runs through the SAME contract tests as the fake server, without the emulator.
 * Not production code; not part of the package's exports.
 */

function unwrap<T>(r: ServiceResult<T>): T {
  if (!r.ok) throw new PortError(r.error.code === "invalid" ? "invalid-argument" : r.error.code === "not_found" ? "not-found" : r.error.code, r.error.detail);
  return r.value;
}

/**
 * Document read surface: device documents (`set`) live in memory; the wallet, friend list, inbox and pending requests
 * are read from the fake server's world (in reality the owner reads them from Firestore; Security Rules docs/40 §3.9).
 */
class MemoryDocs implements DocPort {
  private readonly data = new Map<string, DocData>();
  private readonly watchers = new Map<string, Set<(d: DocData | null) => void>>();

  constructor(
    private readonly server: FakeServer,
    private readonly uid: string = "fake-uid",
  ) {}

  set(path: string, d: DocData): void {
    this.data.set(path, d);
    for (const w of this.watchers.get(path) ?? []) w(d);
  }
  async get(path: string) {
    const wallet = /^players\/([^/]+)\/private\/wallet$/.exec(path);
    if (wallet) return { ...this.server.world.walletOf(wallet[1]!), updatedAt: 0 };
    // Account and deletion documents (read by the owner): the deletion status is shown in the parent area.
    if (path === `accounts/${this.uid}`) return this.server.world.accountDoc(this.uid);
    const del = /^deletionRequests\/([^/]+)$/.exec(path);
    if (del) return this.server.world.deletionDoc(this.uid, del[1]!);
    return this.data.get(path) ?? null;
  }
  async list(path: string, where?: { field: string; value: string | number | boolean }) {
    const friends = /^players\/([^/]+)\/friends$/.exec(path);
    if (friends) return this.server.world.friendsOf(friends[1]!).map((f) => ({ id: f.id, data: { playerId: f.id, addedVia: "qr", status: f.status } }));
    const inbox = /^players\/([^/]+)\/inbox$/.exec(path);
    if (inbox) return this.server.world.inboxOf(inbox[1]!).map((x) => ({ id: x.id, data: { sticker: x.sticker, state: "new", at: x.at, ...(x.from ? { fromPlayerId: x.from } : {}) } }));
    if (path === "friendRequests" && where && typeof where.value === "string" && (where.field === "fromPlayerId" || where.field === "toPlayerId")) {
      return this.server.world.requestsOf(where.value, where.field === "fromPlayerId" ? "from" : "to").map((r) => ({ id: r.id, data: { fromPlayerId: r.fromPlayerId, toPlayerId: r.toPlayerId, state: r.state, parentOk: r.parentOk } }));
    }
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
  readonly docs: MemoryDocs;
  /** Caller context: on the real server, the session's `pid` claim; here it is learned from the first `syncBegin` (or the constructor). */
  private playerId: string | null;
  private clock = 1_790_000_000_000;
  /** Upload path -> the `requestId` that requested the ticket (the `lastRequestId` the server writes to the device document). */
  private readonly lastRequestId = new Map<string, string>();

  constructor(
    private readonly server: FakeServer,
    o: { playerId?: string; uid?: string; moderator?: boolean } = {},
  ) {
    this.playerId = o.playerId ?? null;
    this.uidValue = o.uid ?? "fake-uid";
    this.moderator = o.moderator === true;
    this.docs = new MemoryDocs(server, this.uidValue);
  }
  private readonly uidValue: string;
  private readonly moderator: boolean;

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

  /** The raw payload goes to the server AS IS (the server parses it with the shared schema); the response also comes back raw (the client parses it). */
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
        default: {
          // Account, consent, social, purchase: the fake server responds per the shared wire contract; errors are thrown with the
          // same class (`PortError.code`) and the same reason (`message`) as the real adapter.
          const out = await this.server.call({ uid: this.uidValue, playerId: this.server.world.activeProfile(this.uidValue), appCheck: true, ...(this.moderator ? { moderator: true } : {}) }, name, data);
          if (!out.ok) throw new PortError(out.http === "unavailable" && out.reason === "unimplemented" ? "unavailable" : out.http, out.reason);
          return out.value;
        }
      }
    },
  };

  readonly files: FilePort = {
    put: async (path, bytes, meta) => {
      if (path.startsWith("plans-incoming/")) {
        // Storage rules (owner + consent + size + type + audience) and the server trigger run synchronously in the fake world.
        const r = this.server.world.planUploaded({ uid: this.uidValue, playerId: this.server.world.activeProfile(this.uidValue), appCheck: true }, path, bytes, { ...(meta?.contentType ? { contentType: meta.contentType } : {}), ...(meta?.customMetadata?.["audience"] ? { audience: meta.customMetadata["audience"] } : {}), ...(meta?.customMetadata?.["category"] ? { category: meta.customMetadata["category"] } : {}) });
        // A rule rejection becomes an error for the client; a server rejection (trigger) is written to the document and the upload succeeds.
        if (!r.ok && r.code === "rules") throw new PortError("unauthorized", path);
        return;
      }
      if (path.startsWith("showcase-incoming/")) {
        // Showcase photo: same pattern (Storage rules + synchronous trigger).
        const r = this.server.world.showcasePhotoUploaded({ uid: this.uidValue, playerId: this.server.world.activeProfile(this.uidValue), appCheck: true }, path, bytes, { ...(meta?.contentType ? { contentType: meta.contentType } : {}), ...(meta?.customMetadata?.["audience"] ? { audience: meta.customMetadata["audience"] } : {}) });
        if (!r.ok && r.code === "rules") throw new PortError("unauthorized", path);
        return;
      }
      const m = /^saves\/([^/]+)\/incoming\/([^/]+)-(\d+)\.minik$/.exec(path);
      if (!m) throw new PortError("unauthorized", path);
      const outcome = unwrap(await this.server.upload(path, bytes));
      const [, pid, did] = m as unknown as [string, string, string];
      const seq = Number(m[3]);
      // The result the server trigger writes to the device document (docs/40 §3.4 steps 5–6).
      this.docs.set(`players/${pid}/devices/${did}`, {
        lastSeq: seq,
        lastAckSeq: outcome === "conflict" ? 0 : seq,
        syncState: outcome === "conflict" ? "conflict" : "ok",
        lastRequestId: this.lastRequestId.get(path) ?? "",
        lastResult: outcome,
      });
    },
    get: async (path) => {
      // Published Blueprint / showcase photo: Storage read rules are applied in the fake world (owner, friend, public adult, curated).
      const caller = { uid: this.uidValue, playerId: this.server.world.activeProfile(this.uidValue), appCheck: true, ...(this.moderator ? { moderator: true } : {}) };
      const plan = /^plans\/([^/]+)\/plan\.minikplan$/.exec(path);
      if (plan) {
        const r = this.server.world.planDownload(caller, plan[1]!);
        if (!r.ok) throw new PortError("unauthorized", path);
        return r.value;
      }
      const photo = /^showcase\/([^/]+)\/photo\.jpg$/.exec(path);
      if (photo) {
        const r = this.server.world.showcasePhotoDownload(caller, photo[1]!);
        if (!r.ok) throw new PortError("unauthorized", path);
        return r.value;
      }
      // Data download package (`exports/{uid}/...`): owner only (Storage rule); a fake package.
      const pack = /^exports\/([^/]+)\//.test(path) ? this.server.world.exportBytes(path) : null;
      if (pack) return pack;
      return unwrap(await this.server.download(path));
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

