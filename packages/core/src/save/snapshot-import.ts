import { IslandObjectTuple, SAVE_VERSION, type QuarantineEntry, type SaveRoot } from "@minik/schema";
import type { ContentLookup, Log, Storage } from "../ports";
import { nullLog } from "../ports";
import { err, ok, type Result } from "../shared/result";
import { encodeContentVersion } from "./codec";
import { migrate } from "./migrations";
import { NAMED, pad12, SLOT, snapName, ymd } from "./paths";
import { sanitize } from "./sanity";
import { encodeSnapshot, FLAG_EXPORT, readHeader } from "./snapshot";
import { deriveSnapshot, derivePrivate, IslandSnapshot, SHOWN_NAME, SNAPSHOT_FORMAT, SNAPSHOT_LIMITS } from "./snapshot-island";
import { encodeMinik, MINIK_FLAG_DRAWINGS, MinikHeader, readMinik, type MinikKind } from "./snapshot-minik";

/**
 * Island export/import (docs/41 §3.4–3.6). The import validation pipeline is pure `core` code:
 * the same function on the client, on the fake server and in Cloud Functions in 1.5. The order is fixed.
 * No input throws; the worst outcome is a rejection with a reason.
 */

export type ImportReason =
  | "too_large"
  | "not_a_minik"
  | "newer_container"
  | "corrupt"
  | "newer_save"
  | "newer_content"
  | "newer_format"
  | "migration_failed"
  | "schema"
  | "over_budget"
  | "wrong_kind";

export interface ImportReport {
  outcome: "ok" | "rejected";
  reason: ImportReason | null;
  kind: MinikKind | null;
  header: MinikHeader | null;
  quarantined: number;
  legacyParts: number;
  droppedNames: number;
  flags: string[];
  unverified: boolean;
}

/** `ContentDb` fits structurally; `resolve` maps a removed ID to its live counterpart. */
export type ImportContent = ContentLookup & { resolve?(id: string): string | undefined };

export interface ImportContext {
  content: ImportContent;
  /** The app's content version; rejected if the file's is newer. */
  contentVersion: string;
  saveVersion?: number;
  /** Local name filter (ModerationService hook); false -> the name is dropped, the emblem stays. */
  nameFilter?: (text: string) => boolean;
  /** If a specific kind is expected (e.g. a visit payload is only `island_snapshot`). */
  expectKind?: MinikKind;
  /** `at` field of quarantine records (game time). */
  gameMs?: number;
}

export type ImportResult =
  | { ok: true; report: ImportReport; snapshot: IslandSnapshot; quarantine: QuarantineEntry[]; profile: SaveRoot | null }
  | { ok: false; report: ImportReport; reasons: string[] };

/** Constant used in place of `deviceId` during profile validation; on restore this device's is written. */
export const PLACEHOLDER_DEVICE = "00000000-0000-4000-8000-000000000000";

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v) && !(v instanceof Uint8Array);

function emptyReport(): ImportReport {
  return { outcome: "rejected", reason: null, kind: null, header: null, quarantined: 0, legacyParts: 0, droppedNames: 0, flags: [], unverified: false };
}

function rejected(report: ImportReport, reason: ImportReason, detail: string): ImportResult {
  return { ok: false, report: { ...report, outcome: "rejected", reason }, reasons: [reason, detail] };
}

export function compareContentVersion(a: string, b: string): number {
  return encodeContentVersion(a) - encodeContentVersion(b);
}

/** Maps the ID table to content: removed -> remap (legacy), missing -> unknown. */
function resolveIds(ids: readonly string[], content: ImportContent): { ids: string[]; unknown: Set<number>; legacy: number } {
  const out = [...ids];
  const unknown = new Set<number>();
  let legacy = 0;
  ids.forEach((id, i) => {
    const def = content.get<{ deprecated?: boolean }>(id);
    if (!def) {
      unknown.add(i);
      return;
    }
    if (def.deprecated) {
      legacy++;
      const live = content.resolve?.(id);
      if (live && live !== id) out[i] = live;
    }
  });
  return { ids: out, unknown, legacy };
}

const parcelKey = (px: number, pz: number) => `${px},${pz}`;
const PARCEL_U = 128;

/** Steps 9–13: SNAP budget, schema, per-object validation, plausibility, name filter. */
function checkSnap(raw: unknown, ctx: ImportContext, report: ImportReport, header: MinikHeader): { snap: IslandSnapshot; quarantine: QuarantineEntry[] } | ImportResult {
  if (!isObj(raw) || !isObj(raw["island"])) return rejected(report, "schema", "snap_shape");
  if (typeof raw["formatVer"] === "number" && raw["formatVer"] > SNAPSHOT_FORMAT) return rejected(report, "newer_format", String(raw["formatVer"]));
  const island = raw["island"];
  const rawObjects = island["objects"];
  if (!Array.isArray(rawObjects)) return rejected(report, "schema", "objects");
  if (rawObjects.length > SNAPSHOT_LIMITS.objects) return rejected(report, "over_budget", `objects ${rawObjects.length}`);
  for (const [k, max] of [["creations", SNAPSHOT_LIMITS.creations], ["drawings", SNAPSHOT_LIMITS.drawings], ["publishablePlans", SNAPSHOT_LIMITS.blueprints]] as const) {
    const v = raw[k];
    if (Array.isArray(v) && v.length > max) return rejected(report, "over_budget", `${k} ${v.length}`);
  }
  if (Array.isArray(island["parcels"]) && island["parcels"].length > SNAPSHOT_LIMITS.parcels) return rejected(report, "over_budget", "parcels");

  const parsed = IslandSnapshot.safeParse({ ...raw, island: { ...island, objects: [] } });
  if (!parsed.success) return rejected(report, "schema", parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  let snap = parsed.data;
  if (snap.saveVersion !== header.saveVersion || snap.contentVer !== header.contentVersion) return rejected(report, "corrupt", "header_snap_mismatch");

  // Step 10: per object. An invalid object goes to quarantine; the file is not rejected.
  const at = ctx.gameMs ?? 0;
  const quarantine: QuarantineEntry[] = [];
  const { ids, unknown, legacy } = resolveIds(snap.ids, ctx.content);
  report.legacyParts += legacy;
  const open = new Set(snap.island.parcels.map((p) => parcelKey(p.px, p.pz)));
  const seen = new Set<number>();
  const objects: IslandObjectTuple[] = [];
  for (const o of rawObjects) {
    const t = IslandObjectTuple.safeParse(o);
    let reason: string | null = null;
    if (!t.success) reason = "schema";
    else if (t.data[1] >= ids.length) reason = "bad_ref";
    else if (unknown.has(t.data[1])) reason = "unknown_id";
    else if (seen.has(t.data[0])) reason = "duplicate_uid";
    else if (!open.has(parcelKey(Math.floor(t.data[2] / PARCEL_U), Math.floor(t.data[4] / PARCEL_U)))) reason = "outside_island";
    if (reason || !t.success) {
      quarantine.push({ kind: "islandObject", reason: reason ?? "schema", at, raw: o });
      continue;
    }
    seen.add(t.data[0]);
    objects.push(t.data);
  }
  const buildings = snap.buildings.filter((b) => {
    const bad = !seen.has(b.objectUid) || b.ref >= ids.length || unknown.has(b.ref);
    if (bad) quarantine.push({ kind: "building", reason: "bad_ref", at, raw: b });
    return !bad;
  });
  const residents = snap.residents.filter((r) => {
    const bad = r.ref >= ids.length || unknown.has(r.ref);
    if (bad) quarantine.push({ kind: "resident", reason: "bad_ref", at, raw: r });
    return !bad;
  });
  const parcels = snap.island.parcels.map((p) => {
    if (p.theme === undefined || (p.theme < ids.length && !unknown.has(p.theme))) return p;
    quarantine.push({ kind: "parcelTheme", reason: "bad_ref", at, raw: p });
    return { px: p.px, pz: p.pz, order: p.order };
  });
  const objectExtra = Object.fromEntries(Object.entries(snap.island.objectExtra).filter(([k]) => seen.has(Number(k))));

  // Step 11: plausibility; a flag, not a rejection.
  if (snap.island.detail.used > snap.island.detail.cap) report.flags.push("detail_over_cap");
  if (snap.stats.objects !== objects.length) report.flags.push("stats_mismatch");
  if (snap.stats.level !== snap.island.level) report.flags.push("level_mismatch");

  // Step 12: names go through the local filter again.
  const keepName = (text: string | undefined, status: string) => text !== undefined && SHOWN_NAME.has(status) && (ctx.nameFilter?.(text) ?? true);
  let name = snap.island.name;
  if (name.text !== undefined && !keepName(name.text, name.status)) {
    report.droppedNames++;
    name = { emblem: name.emblem, status: name.status };
  }
  let owner = snap.owner;
  if (owner.nameText !== undefined && !keepName(owner.nameText, owner.nameStatus)) {
    report.droppedNames++;
    owner = { emblem: owner.emblem, nameStatus: owner.nameStatus };
  }

  snap = { ...snap, owner, ids, island: { ...snap.island, name, parcels, objects, objectExtra }, buildings, residents };
  return { snap, quarantine };
}

/** Steps 7–13 for the profile (`PRIV`): migration chain, budget, sanitize (same loading code), content reference. */
function checkPriv(raw: unknown, ctx: ImportContext, report: ImportReport, header: MinikHeader): { root: SaveRoot } | ImportResult {
  if (!isObj(raw)) return rejected(report, "schema", "priv_shape");
  let cur: Record<string, unknown>;
  try {
    cur = header.saveVersion < (ctx.saveVersion ?? SAVE_VERSION) ? migrate(raw, header.saveVersion, undefined, ctx.saveVersion ?? SAVE_VERSION) : raw;
  } catch (e) {
    return rejected(report, "migration_failed", String(e).slice(0, 120));
  }
  const islands = Array.isArray(cur["islands"]) ? (cur["islands"] as unknown[]) : [];
  let objects = 0;
  for (const i of islands) if (isObj(i) && Array.isArray(i["objects"])) objects += i["objects"].length;
  if (objects > SNAPSHOT_LIMITS.objects) return rejected(report, "over_budget", `objects ${objects}`);
  for (const [k, max] of [["creations", SNAPSHOT_LIMITS.creations], ["drawings", SNAPSHOT_LIMITS.drawings], ["blueprints", SNAPSHOT_LIMITS.blueprints]] as const) {
    const v = cur[k];
    if (Array.isArray(v) && v.length > max) return rejected(report, "over_budget", `${k} ${v.length}`);
  }
  const meta = isObj(cur["meta"]) ? cur["meta"] : {};
  const withDevice: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    withDevice[k] = v;
    if (k === "playerId") withDevice["deviceId"] = PLACEHOLDER_DEVICE;
  }
  const sane = sanitize({ ...cur, meta: withDevice }, typeof meta["playTimeMs"] === "number" ? meta["playTimeMs"] : 0);
  if (!sane.ok) return rejected(report, sane.reason === "schema" ? "schema" : sane.reason === "too_many_objects" ? "over_budget" : "corrupt", sane.detail);
  let root = sane.root;
  report.quarantined += sane.quarantined;
  if (sane.notes.length > 0) report.flags.push("clamped");

  // An island object pointing to an unknown content ID goes to quarantine (the save is not rejected).
  const unknown = resolveIds(root.idTable, ctx.content);
  report.legacyParts += unknown.legacy;
  if (unknown.unknown.size > 0) {
    const q = [...root.quarantine];
    const at = ctx.gameMs ?? 0;
    root = {
      ...root,
      islands: root.islands.map((isl) => ({
        ...isl,
        objects: isl.objects.filter((o) => {
          if (!unknown.unknown.has(o[1])) return true;
          q.push({ kind: "islandObject", reason: "unknown_id", at, raw: o });
          report.quarantined++;
          return false;
        }),
      })),
    };
    root = { ...root, quarantine: q };
  }

  // Names go through the local filter.
  const filter = ctx.nameFilter;
  if (filter) {
    root = {
      ...root,
      islands: root.islands.map((isl) => {
        if (isl.name.text === undefined || filter(isl.name.text)) return isl;
        report.droppedNames++;
        const { text: _t, ...rest } = isl.name;
        return { ...isl, name: rest };
      }),
    };
  }
  return { root };
}

/**
 * Import validation pipeline (docs/41 §3.6, steps 1–13). Writes no state; the caller uses the result for
 * "Gez" ("Explore", a visit) or "Bu cihaza geri yükle" ("Restore to this device") (`restoreFromImport` + `replaceProfile`).
 */
export function importIsland(bytes: Uint8Array, ctx: ImportContext): ImportResult {
  const report = emptyReport();
  const file = readMinik(bytes);
  if (!file.ok) return rejected(report, file.reason, file.detail);
  report.kind = file.kind;
  report.unverified = file.unverified;
  if (file.unverified) report.flags.push("mac_mismatch");
  if (ctx.expectKind && ctx.expectKind !== file.kind) return rejected(report, "wrong_kind", file.kind);

  // Step 7: version check from the header (before the schema: a newer version's header may differ).
  const h = isObj(file.header) ? file.header : {};
  const knownSave = ctx.saveVersion ?? SAVE_VERSION;
  if (typeof h["saveVersion"] === "number" && h["saveVersion"] > knownSave) return rejected(report, "newer_save", String(h["saveVersion"]));
  if (typeof h["contentVersion"] === "string" && compareContentVersion(h["contentVersion"], ctx.contentVersion) > 0) return rejected(report, "newer_content", h["contentVersion"]);
  const hp = MinikHeader.safeParse(file.header);
  if (!hp.success) return rejected(report, "schema", "header");
  if (hp.data.kind !== file.kind) return rejected(report, "corrupt", "header_kind");
  report.header = file.header as MinikHeader;

  const snap = checkSnap(file.sections.SNAP, ctx, report, hp.data);
  if (!("snap" in snap)) return snap;
  let profile: SaveRoot | null = null;
  if (file.kind === "island_full") {
    const p = checkPriv(file.sections.PRIV, ctx, report, hp.data);
    if (!("root" in p)) return p;
    profile = p.root;
  }
  report.quarantined += snap.quarantine.length;
  report.outcome = "ok";
  return { ok: true, report, snapshot: snap.snap, quarantine: snap.quarantine, profile };
}

export interface ExportOptions {
  /** Informational wall-clock time (core never reads the clock; the caller provides it). */
  exportedAt: number;
  appVersion: string;
  platform: MinikHeader["platform"];
  includeDrawings?: boolean;
  /** Header thumbnail (WebP, <= 24 KB); empty in 1.0 until the render side provides it. */
  thumb?: Uint8Array;
  islandIx?: number;
}

function headerFor(root: SaveRoot, kind: MinikKind, snap: IslandSnapshot, o: ExportOptions): MinikHeader {
  return {
    kind,
    saveVersion: root.meta.saveVersion,
    contentVersion: root.meta.contentVersion,
    appVersion: o.appVersion,
    platform: o.platform,
    exportedAt: o.exportedAt,
    island: { name: snap.island.name },
    as: snap.island.level,
    playTimeSec: Math.floor(root.meta.playTimeMs / 1000),
    objectCount: snap.island.objects.length,
    ...(o.thumb ? { thumb: o.thumb } : {}),
  };
}

/** "Arkadaşa göster" ("Show a friend", `island_snapshot`): `SNAP` only; identical to the visit payload (plan §7.10). */
export function exportIsland(root: SaveRoot, o: ExportOptions): Uint8Array {
  const snap = deriveSnapshot(root, { includeDrawings: o.includeDrawings ?? true, islandIx: o.islandIx ?? 0 });
  return encodeMinik({ kind: "island_snapshot", header: headerFor(root, "island_snapshot", snap, o), snap, flags: o.includeDrawings === false ? 0 : MINIK_FLAG_DRAWINGS });
}

/** Full backup (`island_full`): device change / safety copy; `SNAP` + `PRIV` (docs/41 §3.4). */
export function exportFullBackup(root: SaveRoot, o: ExportOptions): Uint8Array {
  const snap = deriveSnapshot(root, { includeDrawings: true, islandIx: o.islandIx ?? 0 });
  return encodeMinik({ kind: "island_full", header: headerFor(root, "island_full", snap, o), snap, priv: derivePrivate(root), flags: MINIK_FLAG_DRAWINGS });
}

/** `minik-ada-YYYYAAGG.minik` (YYYY year, AA month, GG day): the island/player name never goes into the file name (docs/41 §3.4). */
export function minikFileName(nowMs: number): string {
  return `minik-ada-${ymd(nowMs)}.minik`;
}

/**
 * "Restore to this device" identity rules (docs/41 §3.5 steps 5–7): the file's `playerId` is adopted,
 * `deviceId` stays this device's, `seq = max(local seq, vv[deviceId]) + 1`, parental settings and
 * entitlements come from this device; undo and the Recycle Bin are empty.
 */
export function restoreFromImport(local: SaveRoot, profile: SaveRoot, o: { unverified: boolean }): SaveRoot {
  const deviceId = local.meta.deviceId;
  const vector = profile.meta.sync.vector;
  const seq = Math.max(local.meta.seq, vector[deviceId] ?? 0) + 1;
  const prevFlags = Array.isArray(profile.meta.integrity["flags"]) ? (profile.meta.integrity["flags"] as string[]) : [];
  const add = ["file_restore", ...(o.unverified ? ["mac_mismatch"] : []), ...(profile.meta.playerId !== local.meta.playerId ? ["foreign_import"] : [])];
  const flags = [...prevFlags, ...add.filter((f) => !prevFlags.includes(f))];
  const playerHistory = profile.meta.playerId !== local.meta.playerId ? [...(profile.meta.playerHistory ?? []), local.meta.playerId] : profile.meta.playerHistory;
  const ls = local.player.settings;
  return {
    ...profile,
    meta: {
      ...profile.meta,
      deviceId,
      ...(playerHistory ? { playerHistory } : {}),
      seq,
      sync: { ...profile.meta.sync, vector: { ...vector, [deviceId]: seq }, lastUploadedSeq: null },
      integrity: { ...profile.meta.integrity, flags },
    },
    player: {
      ...profile.player,
      settings: {
        ...profile.player.settings,
        relaxations: ls.relaxations,
        ...(ls.monthlySpendLimit !== undefined ? { monthlySpendLimit: ls.monthlySpendLimit } : {}),
      },
    },
    wallet: { ...profile.wallet, entitlements: local.wallet.entitlements },
    purchases: local.purchases,
    undo: [],
    trash: [],
  };
}

export const PRE_IMPORT_KEEP = 3;
const PRE_IMPORT_RE = /^pre-import-(\d{12})\.mks$/;

async function writeAtomic(storage: Storage, dir: string, name: string, bytes: Uint8Array): Promise<boolean> {
  const final = `${dir}/${name}`;
  const tmp = `${final}.tmp`;
  if (!(await storage.write(tmp, bytes, true)).ok) {
    await storage.remove(tmp);
    return false;
  }
  const back = await storage.read(tmp);
  if (!back.ok || back.value.length !== bytes.length || !readHeader(back.value)) {
    await storage.remove(tmp);
    return false;
  }
  if (!(await storage.rename(tmp, final)).ok) return false;
  await storage.syncDir(dir);
  return true;
}

export interface ReplaceOptions {
  storage: Storage;
  current: SaveRoot;
  next: SaveRoot;
  appBuild: number;
  nowMs: number;
  log?: Log;
}

/**
 * Restore flow (docs/41 §3.5 steps 3–4): first a "pre-import" backup of the current save
 * (`slot0/named/`, at most 3), then the new root atomically becomes the newest snapshot.
 * If interrupted, at startup either the old or the new save is complete. The caller first stops SaveManager,
 * then restarts the core with `loadProfile`.
 */
export async function replaceProfile(o: ReplaceOptions): Promise<Result<{ backup: string; snapshot: string }, string>> {
  const log = o.log ?? nullLog;
  if (o.next.meta.seq <= o.current.meta.seq) return err("seq_not_ahead");
  const enc = (root: SaveRoot, extraFlags: number) =>
    encodeSnapshot({
      root,
      saveVersion: root.meta.saveVersion,
      contentVersion: root.meta.contentVersion,
      appBuild: o.appBuild,
      createdAtMs: root.meta.createdAt,
      writtenAtMs: o.nowMs,
      deviceId: root.meta.deviceId,
      playerId: root.meta.playerId,
      seq: root.meta.seq,
      extraFlags,
    });
  const backupName = `pre-import-${pad12(o.current.meta.seq)}.mks`;
  if (!(await writeAtomic(o.storage, NAMED, backupName, enc(o.current, FLAG_EXPORT)))) {
    log.event("save", "import_backup_fail", { seq: o.current.meta.seq });
    return err("backup_failed");
  }
  const snap = snapName(o.next.meta.seq);
  if (!(await writeAtomic(o.storage, SLOT, snap, enc(o.next, 0)))) {
    log.event("save", "import_write_fail", { seq: o.next.meta.seq });
    return err("write_failed");
  }
  // Pruning comes last: the newest 3 pre-import backups are kept.
  const list = await o.storage.list(NAMED);
  if (list.ok) {
    const pre = list.value.filter((n) => PRE_IMPORT_RE.test(n)).sort();
    for (const old of pre.slice(0, Math.max(0, pre.length - PRE_IMPORT_KEEP))) await o.storage.remove(`${NAMED}/${old}`);
  }
  log.event("save", "import_restore_ok", { seq: o.next.meta.seq });
  return ok({ backup: `${NAMED}/${backupName}`, snapshot: `${SLOT}/${snap}` });
}
