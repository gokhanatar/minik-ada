import { SAVE_VERSION } from "@minik/schema";
import type { CommandRegistry } from "../commands/registry";
import type { Log, Storage } from "../ports";
import { Store, type StoreOptions } from "../state/store";
import { readJournal } from "./journal";
import { migrate } from "./migrations";
import { CORRUPT, DAILY, DEVICE, JOURNAL_RE, NAMED, SAFETY, SLOT, SNAP_RE } from "./paths";
import { sanitize, type SanityNote } from "./sanity";
import { readSnapshot } from "./snapshot";

/**
 * Startup recovery decision tree (docs/39 §3.6). No branch crashes; the worst outcome is the recovery screen.
 */

export type LoadOutcome =
  | {
      kind: "loaded";
      store: Store;
      source: string;
      fellBack: boolean;
      replayed: number;
      replayStop: string | null;
      quarantined: number;
      notes: SanityNote[];
      tampered: boolean;
    }
  | { kind: "newer"; source: string }
  | { kind: "fresh" }
  | { kind: "recovery"; corrupt: string[] };

export interface LoadOptions {
  storage: Storage;
  registry: CommandRegistry;
  log: Log;
  storeOptions?: StoreOptions;
  /** AS cap per version (plausibility P09). */
  asCap?: number;
}

async function names(storage: Storage, dir: string): Promise<string[]> {
  const r = await storage.list(dir);
  return r.ok ? r.value : [];
}

export async function loadProfile(o: LoadOptions): Promise<LoadOutcome> {
  const { storage, log } = o;

  // A0: clean up leftovers, sort candidates.
  const slotFiles = await names(storage, SLOT);
  for (const n of slotFiles) if (n.endsWith(".tmp")) await storage.remove(`${SLOT}/${n}`);
  const snaps = slotFiles.filter((n) => SNAP_RE.test(n)).sort().reverse().map((n) => `${SLOT}/${n}`);
  const backups: string[] = [];
  for (const dir of [DAILY, NAMED, SAFETY]) {
    for (const n of (await names(storage, dir)).filter((x) => x.endsWith(".mks")).sort().reverse()) backups.push(`${dir}/${n}`);
  }
  const candidates = [...snaps, ...backups];
  const journals = slotFiles
    .map((n) => JOURNAL_RE.exec(n))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ path: `${SLOT}/${m[0]}`, base: Number(m[1]) }))
    .sort((a, b) => a.base - b.base);

  const corrupt: string[] = [];
  for (const path of candidates) {
    const bytes = await storage.read(path);
    if (!bytes.ok) continue;
    const snap = readSnapshot(bytes.value, SAVE_VERSION);
    if (snap.kind === "newer") {
      log.event("save", "save_newer_version", { path });
      return { kind: "newer", source: path };
    }
    if (snap.kind === "corrupt") {
      await quarantineFile(storage, path, bytes.value);
      corrupt.push(path);
      log.event("save", "save_load_corrupt", { path, reason: snap.reason });
      continue;
    }

    let raw: Record<string, unknown>;
    try {
      raw = snap.header.saveVersion < SAVE_VERSION ? migrate(snap.payload, snap.header.saveVersion) : (snap.payload as Record<string, unknown>);
      if (snap.header.saveVersion < SAVE_VERSION) log.event("save", "save_migrate_ok", { from: snap.header.saveVersion });
    } catch (e) {
      log.event("save", "save_migrate_fail", { path, err: String(e) });
      corrupt.push(path);
      continue;
    }
    const meta = raw["meta"] as Record<string, unknown> | undefined;
    const sane = sanitize(raw, typeof meta?.["playTimeMs"] === "number" ? (meta["playTimeMs"] as number) : 0, o.asCap);
    if (!sane.ok) {
      await quarantineFile(storage, path, bytes.value);
      corrupt.push(path);
      log.event("save", "save_load_corrupt", { path, reason: sane.reason });
      continue;
    }
    let root = sane.root;
    if (snap.tampered) root = { ...root, meta: { ...root.meta, integrity: { ...root.meta.integrity, tampered: true } } };

    // A4: roll forward with the journal.
    const store = new Store(o.registry, root, o.storeOptions);
    let replayed = 0;
    let replayStop: string | null = null;
    outer: for (const j of journals) {
      const jb = await storage.read(j.path);
      if (!jb.ok) continue;
      const jr = readJournal(jb.value);
      if (!jr.header) continue;
      for (const rec of jr.records) {
        const cur = store.getRoot().meta.seq;
        if (rec.seq <= cur) continue;
        if (rec.seq !== cur + 1) {
          replayStop = "seq_gap";
          break outer;
        }
        const res = store.replay(rec);
        if (!res.ok) {
          replayStop = res.code;
          log.event("save", "journal_replay_stop", { seq: rec.seq, code: res.code });
          break outer;
        }
        replayed++;
      }
    }
    const fellBack = path !== snaps[0];
    log.event("save", fellBack ? "save_load_fallback" : "save_load_ok", { path, replayed });
    return { kind: "loaded", store, source: path, fellBack, replayed, replayStop, quarantined: sane.quarantined, notes: sane.notes, tampered: snap.tampered };
  }

  // A1 last branch: no valid candidate at all.
  const device = await names(storage, DEVICE);
  if (device.length === 0 && corrupt.length === 0) return { kind: "fresh" };
  return { kind: "recovery", corrupt };
}

async function quarantineFile(storage: Storage, path: string, bytes: Uint8Array): Promise<void> {
  const existing = (await names(storage, CORRUPT)).sort();
  if (existing.length >= 3) await storage.remove(`${CORRUPT}/${existing[0]!}`);
  const name = path.replace(/[/]/g, "_") + ".bad";
  await storage.write(`${CORRUPT}/${name}`, bytes, false);
}
