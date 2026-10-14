import {
  encodeSnapshot,
  exportFullBackup,
  importIsland,
  readSnapshot,
  replaceProfile,
  restoreFromImport,
  savePaths,
  settings,
  toPersisted,
  type ExportOptions,
  type ImportContent,
  type ImportReason,
  type Log,
  type Storage,
} from "@minik/core";
import { SAVE_VERSION, type SaveRoot } from "@minik/schema";

/**
 * Kayıt yaşam döngüsünün saf/depolama işleri (docs/66 İP-01; docs/39 §3.6, docs/41 §3.4–3.6):
 * DOM, Babylon, Svelte yok; testler bellek içi `Storage` ile koşar. Ekranlar ve dosya seçme
 * `index.ts` / `file-io.ts` / `boot-screens.ts`'tedir.
 */

export type SaveProblem = "broken" | "old" | "newer" | "notBackup" | "failed";

/** İçe aktarma reddi -> resimli hata türü (yazısız kart). */
export function problemOf(reason: ImportReason | null): SaveProblem {
  switch (reason) {
    case "newer_container":
    case "newer_save":
    case "newer_content":
    case "newer_format":
      return "newer";
    case "migration_failed":
      return "old";
    case "wrong_kind":
      return "notBackup";
    default:
      return "broken";
  }
}

export interface CardData {
  level: number;
  objects: number;
  playMin: number;
}

export function cardOf(root: SaveRoot, islandIx = 0): CardData {
  const isl = root.islands[islandIx];
  return { level: isl?.level ?? 1, objects: isl?.objects.length ?? 0, playMin: Math.floor(root.meta.playTimeMs / 60_000) };
}

export interface ImportCheck {
  content: ImportContent;
  contentVersion: string;
  nameFilter?: (text: string) => boolean;
  gameMs?: number;
}

export type Inspected = { ok: true; profile: SaveRoot; unverified: boolean; card: CardData; thumb: Uint8Array | null } | { ok: false; problem: SaveProblem; reason: string };

/** Dosya doğrulama hattı (core `importIsland`); yalnızca tam yedek (`island_full`) geri yüklenir. */
export function inspectImport(bytes: Uint8Array, c: ImportCheck): Inspected {
  let res: ReturnType<typeof importIsland>;
  try {
    res = importIsland(bytes, { content: c.content, contentVersion: c.contentVersion, ...(c.nameFilter ? { nameFilter: c.nameFilter } : {}), ...(c.gameMs !== undefined ? { gameMs: c.gameMs } : {}) });
  } catch (e) {
    // Hat istisna fırlatmamalı; yine de çökme yerine "bozuk dosya" kartı.
    return { ok: false, problem: "broken", reason: `throw:${String(e).slice(0, 60)}` };
  }
  if (!res.ok) return { ok: false, problem: problemOf(res.report.reason), reason: res.report.reason ?? "unknown" };
  if (!res.profile) return { ok: false, problem: "notBackup", reason: "no_profile" };
  return { ok: true, profile: res.profile, unverified: res.report.unverified, card: cardOf(res.profile), thumb: res.report.header?.thumb ?? null };
}

export function buildExport(root: SaveRoot, o: ExportOptions): Uint8Array {
  return exportFullBackup(toPersisted(root), o);
}

/**
 * Oyun içi geri yükleme: kimlik kuralları (`restoreFromImport`) + mevcut adanın otomatik yedeği
 * ve atomik yeni anlık görüntü (`replaceProfile`). Çağıran önce kayıt yöneticisini durdurur.
 */
export async function applyImport(o: { storage: Storage; current: SaveRoot; profile: SaveRoot; unverified: boolean; appBuild: number; nowMs: number; log?: Log }) {
  const current = toPersisted(o.current);
  const next = restoreFromImport(current, o.profile, { unverified: o.unverified });
  return replaceProfile({ storage: o.storage, current, next, appBuild: o.appBuild, nowMs: o.nowMs, ...(o.log ? { log: o.log } : {}) });
}

function encode(root: SaveRoot, appBuild: number, nowMs: number): Uint8Array {
  return encodeSnapshot({
    root,
    saveVersion: SAVE_VERSION,
    contentVersion: root.meta.contentVersion,
    appBuild,
    createdAtMs: root.meta.createdAt,
    writtenAtMs: nowMs,
    deviceId: root.meta.deviceId,
    playerId: root.meta.playerId,
    seq: root.meta.seq,
  });
}

/** Geçici dosyaya yaz -> geri oku -> doğrula -> yeniden adlandır (docs/39 §3.4). */
export async function writeVerified(storage: Storage, path: string, bytes: Uint8Array): Promise<boolean> {
  const tmp = `${path}.tmp`;
  if (!(await storage.write(tmp, bytes, true)).ok) {
    await storage.remove(tmp);
    return false;
  }
  const back = await storage.read(tmp);
  if (!back.ok || back.value.length !== bytes.length || readSnapshot(back.value, SAVE_VERSION).kind === "corrupt") {
    await storage.remove(tmp);
    return false;
  }
  if (!(await storage.rename(tmp, path)).ok) return false;
  const dir = path.slice(0, path.lastIndexOf("/"));
  if (dir) await storage.syncDir(dir);
  return true;
}

/**
 * Kurtarma ekranı (docs/39 §3.6.4): geçerli aday kalmadığında `slot0` kökündeki anlık görüntü ve
 * günlükler `corrupt/` altına taşınır (silinmez), böylece yeni kök eski günlükle karışmaz.
 */
export async function archiveSlot(storage: Storage, nowMs: number): Promise<number> {
  const list = await storage.list(savePaths.SLOT);
  if (!list.ok) return 0;
  let moved = 0;
  for (const name of list.value) {
    if (!savePaths.SNAP_RE.test(name) && !savePaths.JOURNAL_RE.test(name) && !name.endsWith(".tmp")) continue;
    const from = `${savePaths.SLOT}/${name}`;
    const bytes = await storage.read(from);
    if (bytes.ok && !(await storage.write(`${savePaths.CORRUPT}/archived-${nowMs}-${name}`, bytes.value, true)).ok) continue;
    await storage.remove(from);
    moved++;
  }
  return moved;
}

/** Kurtarmadan yeni kök: eski dosyalar arşivlenir, kök en yeni anlık görüntü olarak yazılır. */
export async function writeRecoveredRoot(storage: Storage, root: SaveRoot, appBuild: number, nowMs: number): Promise<boolean> {
  await archiveSlot(storage, nowMs);
  return writeVerified(storage, `${savePaths.SLOT}/${savePaths.snapName(root.meta.seq)}`, encode(toPersisted(root), appBuild, nowMs));
}

/** Kurtarma ekranından `.minik` geri yükleme: bu cihazın kimliğiyle yeni profil tabanı üzerine. */
export async function restoreOnRecovery(o: { storage: Storage; base: SaveRoot; profile: SaveRoot; unverified: boolean; appBuild: number; nowMs: number }): Promise<boolean> {
  const next = restoreFromImport(o.base, o.profile, { unverified: o.unverified });
  return writeRecoveredRoot(o.storage, next, o.appBuild, o.nowMs);
}

// --- Verilerimi sil (settings.dataWipe) ---

export type WipeFlow = ReturnType<typeof settings.dataWipe.start>;
export type WipeOp = ReturnType<typeof settings.dataWipe.ops>[number];

/** `remove_dir`: Storage dizin silmeyi bilmez; bilinen alt dizinler de boşaltılır. */
const SUBDIRS: Record<string, readonly string[]> = {
  [savePaths.SLOT]: [savePaths.DAILY, savePaths.NAMED, savePaths.SAFETY, savePaths.CORRUPT],
};

async function removeDir(storage: Storage, dir: string): Promise<void> {
  for (const d of [...(SUBDIRS[dir] ?? []), dir]) {
    const list = await storage.list(d);
    if (list.ok) for (const n of list.value) await storage.remove(`${d}/${n}`);
  }
}

/**
 * Silme adımının dosya işleri (core `dataWipe.ops`). `new_profile` burada yapılmaz: dizinler boşken
 * açılış `fresh` dalına düşer ve yeni kimlikle profil kurar (eski kayıttan bir şey taşınmaz).
 */
export async function runWipeOps(storage: Storage, ops: readonly WipeOp[], backup: () => Uint8Array): Promise<boolean> {
  for (const op of ops) {
    switch (op.op) {
      case "write_backup":
        if (!(await writeVerified(storage, op.path, backup()))) return false;
        break;
      case "write_marker":
        if (!(await storage.write(op.path, new Uint8Array([1]), true)).ok) return false;
        break;
      case "remove_dir":
        await removeDir(storage, op.path);
        break;
      case "remove":
        await storage.remove(op.path);
        break;
      case "new_profile":
        break;
    }
  }
  return true;
}

export function wipeBackupBytes(root: SaveRoot, appBuild: number, nowMs: number): Uint8Array {
  return encode(toPersisted(root), appBuild, nowMs);
}

const ERASE_OPS = settings.dataWipe.ops({ step: "erase", code: null, wrong: 0, backupPath: null, failed: false });
const MARKER = ERASE_OPS.find((o) => o.op === "write_marker")!.path;

/** Açılış: silme yarıda kaldıysa (işaret dosyası var) silme işleri baştan, idempotent tamamlanır. */
export async function finishPendingWipe(storage: Storage, log?: Log): Promise<boolean> {
  const marker = await storage.stat(MARKER);
  if (!marker.ok) return false;
  await runWipeOps(storage, ERASE_OPS, () => new Uint8Array());
  log?.event("save", "wipe_resumed");
  return true;
}

/** Destek kodu (docs/39 §3.6.4): 8 karakter = derleme + hata sınıfı + kısa özet; kişisel veri yok. */
export function supportCode(appBuild: number, kind: "newer" | "recovery", detail: readonly string[]): string {
  let h = 0x811c9dc5;
  for (const s of detail) for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  const A = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
  let out = A[appBuild % A.length]! + (kind === "newer" ? "N" : "R");
  for (let i = 0; i < 6; i++) {
    out += A[h % A.length]!;
    h = Math.floor(h / A.length);
  }
  return out;
}
