import { SAVE_VERSION } from "@minik/schema";
import type { TxRecord } from "../commands/dispatch";
import type { Log, Storage, WallClock } from "../ports";
import type { Store } from "../state/store";
import { utf8 } from "./codec";
import { encodeJournalHeader, encodeRecord } from "./journal";
import { DAILY, JOURNAL_RE, META_HINT, SLOT, SNAP_RE, journalName, snapName, ymd } from "./paths";
import { toPersisted } from "./sanity";
import { encodeSnapshot, readHeader, MKS_END } from "./snapshot";

/**
 * Save manager (docs/39 §3.4–3.5). Core invariant: at any moment the disk holds at least one
 * fully verifiable snapshot and an unbroken journal chain forward from it.
 * Deletion is always the last step.
 */

export interface SaveManagerOptions {
  storage: Storage;
  store: Store;
  wallClock: WallClock;
  log: Log;
  appBuild: number;
  /** Once this many records accumulate, the journal is written with a single `append`. */
  flushRecords?: number;
  keepSnapshots?: number;
  keepDaily?: number;
  diskMarginBytes?: number;
}

export interface SaveHealth {
  lowDisk: boolean;
  journalFailing: boolean;
  lastSnapshotSeq: number;
}

const concat = (parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

export class SaveManager {
  private journalPath = "";
  /** Whether the current journal's header has been written (records wait in memory during the switch). */
  private journalReady = true;
  private readonly pending = new Map<string, Uint8Array[]>();
  private journalQueue: Promise<unknown> = Promise.resolve();
  private snapshotQueue: Promise<unknown> = Promise.resolve();
  private snapshotRunning = false;
  private snapshotDirty = false;
  private lastSnapshotBytes = 0;
  private unsubscribe: (() => void) | null = null;
  readonly health: SaveHealth = { lowDisk: false, journalFailing: false, lastSnapshotSeq: -1 };

  constructor(private readonly o: SaveManagerOptions) {}

  private get storage() {
    return this.o.storage;
  }

  /** After loading (or a new profile): immediate snapshot + new journal (docs/39 §3.6 A6). */
  async start(): Promise<void> {
    this.unsubscribe = this.o.store.onCommit((rec) => this.onCommit(rec));
    await this.snapshot();
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  private onCommit(rec: TxRecord): void {
    if (!this.journalPath) return;
    const buf = this.pending.get(this.journalPath) ?? [];
    buf.push(encodeRecord(rec));
    this.pending.set(this.journalPath, buf);
    if (rec.important || buf.length >= (this.o.flushRecords ?? 16)) void this.flush();
  }

  /** Writes pending journal records and fsyncs. */
  flush(): Promise<void> {
    const task = this.journalQueue.then(() => this.flushAll());
    this.journalQueue = task.catch(() => undefined);
    return task;
  }

  private async flushAll(): Promise<void> {
    for (const [path, parts] of [...this.pending.entries()]) {
      if (parts.length === 0) continue;
      // Not appended to a new journal whose header is not yet written (a headerless file is unreadable and records would be lost); written after the header.
      if (path === this.journalPath && !this.journalReady) continue;
      // Records arriving during a write are appended to the same array: pin the count being written up front (reading it later would drop unwritten records).
      const n = parts.length;
      const bytes = concat(parts.slice(0, n));
      let okWrite = false;
      for (let attempt = 0; attempt < 3 && !okWrite; attempt++) {
        const r = await this.storage.append(path, bytes, true);
        okWrite = r.ok;
      }
      if (!okWrite) {
        this.health.journalFailing = true;
        this.o.log.event("save", "journal_append_fail", { path });
        return; // records stay in memory; the next flush retries
      }
      this.health.journalFailing = false;
      this.pending.set(path, this.pending.get(path)!.slice(n));
    }
  }

  /** Single-flight snapshot: a request arriving while one runs leaves a "dirty" flag, then it runs once more. */
  snapshot(): Promise<void> {
    if (this.snapshotRunning) {
      this.snapshotDirty = true;
      return this.snapshotQueue.then(() => undefined);
    }
    const task = this.snapshotQueue.then(() => this.runSnapshots());
    this.snapshotQueue = task.catch(() => undefined);
    return task;
  }

  private async runSnapshots(): Promise<void> {
    this.snapshotRunning = true;
    try {
      do {
        this.snapshotDirty = false;
        await this.writeSnapshotOnce();
      } while (this.snapshotDirty);
    } finally {
      this.snapshotRunning = false;
    }
  }

  private async writeSnapshotOnce(): Promise<void> {
    const root = this.o.store.getRoot();
    const S = root.meta.seq;

    // 1: a new journal is opened (the old journal's pending records are written first); subsequent commands go there.
    const oldPath = this.journalPath;
    const newPath = `${SLOT}/${journalName(S)}`;
    if (oldPath !== newPath) {
      this.journalPath = newPath;
      this.journalReady = false;
      const header = encodeJournalHeader({ saveVersion: SAVE_VERSION, baseSeq: S, deviceId: root.meta.deviceId });
      const opened = this.journalQueue.then(async () => {
        await this.flushAll();
        const exists = await this.storage.stat(newPath);
        if (!exists.ok) await this.storage.write(newPath, header, true);
        this.journalReady = true;
        // Records that landed in the new journal during the switch are written now.
        await this.flushAll();
      });
      this.journalQueue = opened.catch(() => undefined);
      await opened;
    }

    // 2: disk space.
    const free = await this.storage.freeSpace();
    const need = 2 * this.lastSnapshotBytes + (this.o.diskMarginBytes ?? 5 * 1024 * 1024);
    if (free.ok && free.value < need) {
      this.health.lowDisk = true;
      this.o.log.event("save", "save_write_fail", { step: 2, err: "ENOSPC", seq: S });
      return;
    }
    this.health.lowDisk = false;

    // 3: kodla.
    const now = this.o.wallClock.nowMs();
    const bytes = encodeSnapshot({
      root: toPersisted(root),
      saveVersion: SAVE_VERSION,
      contentVersion: root.meta.contentVersion,
      appBuild: this.o.appBuild,
      createdAtMs: root.meta.createdAt,
      writtenAtMs: now,
      deviceId: root.meta.deviceId,
      playerId: root.meta.playerId,
      seq: S,
    });

    // 4–5: write fully to a temp file + fsync.
    const final = `${SLOT}/${snapName(S)}`;
    const tmp = `${final}.tmp`;
    const w = await this.storage.write(tmp, bytes, true);
    if (!w.ok) {
      this.o.log.event("save", "save_write_fail", { step: 4, err: w.error.code, seq: S });
      if (w.error.code === "no_space") this.health.lowDisk = true;
      await this.storage.remove(tmp);
      return;
    }

    // 6: read back; verify header and tail.
    const back = await this.storage.read(tmp);
    if (!back.ok || !this.verifyShape(back.value, bytes.length)) {
      this.o.log.event("save", "save_write_fail", { step: 6, seq: S });
      await this.storage.remove(tmp);
      return;
    }

    // 7–8: atomic rename + directory fsync.
    const rn = await this.storage.rename(tmp, final);
    if (!rn.ok) {
      this.o.log.event("save", "save_write_fail", { step: 7, seq: S });
      return;
    }
    await this.storage.syncDir(SLOT);
    this.lastSnapshotBytes = bytes.length;
    this.health.lastSnapshotSeq = S;
    this.o.log.event("save", "save_write_ok", { seq: S, bytes: bytes.length });

    // Daily backup: the first successful snapshot of the calendar day.
    await this.dailyBackup(bytes, now);

    // 10: budama (silme en son).
    await this.prune();

    // 11: hint file.
    const hint = utf8.encode(JSON.stringify({ hintVer: 1, lastSeq: S, lastSnapshot: snapName(S), lastWriteOkAt: now, appBuild: this.o.appBuild, saveVersion: SAVE_VERSION }));
    if ((await this.storage.write(`${META_HINT}.tmp`, hint, true)).ok) await this.storage.rename(`${META_HINT}.tmp`, META_HINT);
  }

  private verifyShape(b: Uint8Array, expectedLen: number): boolean {
    if (b.length !== expectedLen || !readHeader(b)) return false;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return dv.getUint32(b.length - 8, true) === MKS_END && dv.getUint32(b.length - 4, true) === b.length;
  }

  private async dailyBackup(bytes: Uint8Array, now: number): Promise<void> {
    const day = `day-${ymd(now)}.mks`;
    const list = await this.storage.list(DAILY);
    const existing = list.ok ? list.value.filter((n) => n.endsWith(".mks")).sort() : [];
    // If the device date was set back, no new day is created (docs/39 §3.5).
    if (existing.includes(day) || (existing.length > 0 && existing[existing.length - 1]! > day)) return;
    const tmp = `${DAILY}/${day}.tmp`;
    if (!(await this.storage.write(tmp, bytes, true)).ok) return;
    await this.storage.rename(tmp, `${DAILY}/${day}`);
    const keep = this.o.keepDaily ?? 7;
    const all = [...existing, day].sort();
    for (const old of all.slice(0, Math.max(0, all.length - keep))) await this.storage.remove(`${DAILY}/${old}`);
  }

  private async prune(): Promise<void> {
    const list = await this.storage.list(SLOT);
    if (!list.ok) return;
    const snaps = list.value
      .map((n) => SNAP_RE.exec(n))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => ({ name: m[0], seq: Number(m[1]) }))
      .sort((a, b) => b.seq - a.seq);
    const keep = snaps.slice(0, this.o.keepSnapshots ?? 3);
    const oldestKept = keep[keep.length - 1]?.seq ?? 0;
    for (const s of snaps.slice(keep.length)) await this.storage.remove(`${SLOT}/${s.name}`);
    for (const n of list.value) {
      const m = JOURNAL_RE.exec(n);
      if (m && Number(m[1]) < oldestKept && `${SLOT}/${n}` !== this.journalPath) await this.storage.remove(`${SLOT}/${n}`);
    }
  }
}
