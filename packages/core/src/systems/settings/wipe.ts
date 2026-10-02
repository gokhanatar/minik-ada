import type { SaveRoot } from "@minik/schema";
import { DEVICE, META_HINT, SLOT, ymd } from "../../save/paths";
import { err, ok, type Result } from "../../shared/result";
import { hash32 } from "../../shared/rng";
import { createProfile, type NewProfileInput } from "../../state/profile";

/**
 * "Verilerimi sil" (docs/33 §3.12, docs/42 T15): yerel profil sıfırlama akışı. Saf durum makinesi;
 * dosya işlerini uygulama katmanı `ops` listesinden sırayla yapar ve sonucu olay olarak geri verir.
 *
 * Adımlar: ebeveyn kapısı (`delete_data`, tek kullanımlık) -> resimli özet -> 4 haneli onay kodu
 * -> OTOMATİK YEDEK (silmeden önce son durumun anlık görüntüsü; yazılamazsa silme yapılmaz) ->
 * silme (önce işaret dosyası; yarıda kalırsa açılışta tamamlanır) -> yeni profil.
 *
 * Yedek `wipe-backup/` altında kalır: aynı cihazı kullanan kardeşin kazara silmesine karşı tek
 * geri dönüş yolu budur (T15). Satın alımlar silinmez (mağaza hesabındadır; "geri yükle").
 */

export type WipeStep = "gate" | "summary" | "confirm" | "backup" | "erase" | "done" | "cancelled";

export interface WipeFlow {
  step: WipeStep;
  /** Ekranda gösterilen 4 haneli onay kodu (yalnızca bellekte). */
  code: string | null;
  wrong: number;
  /** Yazılacak/yazılmış yedek yolu. */
  backupPath: string | null;
  /** Son adım başarısız oldu (yedek yazılamadı): yeniden denenebilir, silme yapılmadı. */
  failed: boolean;
}

export type WipeEvent =
  | { kind: "gate_passed"; scope: string }
  | { kind: "summary_ok"; seed: number; nowMs: number }
  | { kind: "code"; input: string }
  | { kind: "backup_done"; ok: boolean }
  | { kind: "erase_done" }
  | { kind: "cancel" };

export type WipeOp =
  | { op: "write_backup"; path: string }
  | { op: "write_marker"; path: string }
  | { op: "remove_dir"; path: string }
  | { op: "remove"; path: string }
  | { op: "new_profile" };

export const WIPE_CODE_DIGITS = 4;
export const WIPE_MAX_WRONG = 3;
export const WIPE_BACKUP_DIR = "wipe-backup";
export const WIPE_MARKER = "wipe.marker";

const start = (): WipeFlow => ({ step: "gate", code: null, wrong: 0, backupPath: null, failed: false });

/** 4 haneli kod; baştaki sıfır da geçerli (yazılan metinle karşılaştırılır). */
export function wipeCode(seed: number): string {
  return String(hash32(seed >>> 0, 0x5749) % 10 ** WIPE_CODE_DIGITS).padStart(WIPE_CODE_DIGITS, "0");
}

export function wipeBackupPath(nowMs: number, seq: number): string {
  return `${WIPE_BACKUP_DIR}/wipe-${ymd(nowMs)}-${String(seq).padStart(12, "0")}.mks`;
}

function step(flow: WipeFlow, ev: WipeEvent, seq: number): WipeFlow {
  if (ev.kind === "cancel") return flow.step === "erase" || flow.step === "done" ? flow : { ...flow, step: "cancelled", code: null };
  switch (flow.step) {
    case "gate":
      return ev.kind === "gate_passed" && ev.scope === "delete_data" ? { ...flow, step: "summary" } : flow;
    case "summary":
      if (ev.kind !== "summary_ok") return flow;
      return { ...flow, step: "confirm", code: wipeCode(ev.seed), backupPath: wipeBackupPath(ev.nowMs, seq) };
    case "confirm": {
      if (ev.kind !== "code") return flow;
      if (ev.input.trim() === flow.code) return { ...flow, step: "backup", wrong: 0 };
      const wrong = flow.wrong + 1;
      // Üç yanlışta akış kapanır; yeniden başlamak yeni kapı ister.
      return wrong >= WIPE_MAX_WRONG ? { ...flow, step: "cancelled", code: null, wrong } : { ...flow, wrong };
    }
    case "backup":
      if (ev.kind !== "backup_done") return flow;
      return ev.ok ? { ...flow, step: "erase", failed: false } : { ...flow, failed: true };
    case "erase":
      return ev.kind === "erase_done" ? { ...flow, step: "done", code: null } : flow;
    default:
      return flow;
  }
}

/**
 * Bu adımda uygulamanın yapacağı dosya işleri. `backup`: son durumun anlık görüntüsünü
 * (`encodeSnapshot`) yedek yoluna yaz. `erase`: işaret -> slot ve cihaz dosyaları -> yeni profil
 * -> işareti kaldır. İşaret dosyası açılışta varsa `erase` işleri baştan (idempotent) yeniden yapılır.
 */
function ops(flow: WipeFlow): WipeOp[] {
  if (flow.step === "backup" && flow.backupPath) return [{ op: "write_backup", path: flow.backupPath }];
  if (flow.step === "erase")
    return [
      { op: "write_marker", path: WIPE_MARKER },
      { op: "remove_dir", path: SLOT },
      { op: "remove_dir", path: DEVICE },
      { op: "remove", path: META_HINT },
      { op: "new_profile" },
      { op: "remove", path: WIPE_MARKER },
    ];
  return [];
}

/**
 * Silme sonrası yeni profil: yeni `playerId`/`deviceId` (çağıran üretir), ilk açılış akışı.
 * Eski kayıttan hiçbir şey taşınmaz; ayarlar da varsayılana (tam Çocuk Modu) döner.
 */
function freshProfile(input: NewProfileInput, old?: SaveRoot): Result<SaveRoot, "same_identity"> {
  if (old && (old.meta.playerId === input.playerId || old.meta.deviceId === input.deviceId)) return err("same_identity");
  return ok(createProfile(input));
}

export const dataWipe = { start, step, ops, code: wipeCode, backupPath: wipeBackupPath, freshProfile };
