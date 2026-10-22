/**
 * Kayıt panelleri köprüsü (docs/66 İP-01): `parent.backup` ve `parent.wipe` panelleri dosya,
 * depolama ve kapı işlerini bilmez; oyun özelliği (`apps/game/src/features/save`) bu arayüzü
 * kurar. Böylece İP-02 ebeveyn alanı panelleri yalnızca kimlikle açar (argümansız).
 */

/** Ada özet kartı: küçük resim (varsa) + sayılar; metin yok. */
export interface SaveCard {
  /** Ada Seviyesi (AS). */
  level: number;
  objects: number;
  /** Oynama süresi (dakika). */
  playMin: number;
  /** Küçük resim (data/blob URL); yoksa çizim gösterilir. */
  thumb: string | null;
}

/** Resimli hata türleri: bozuk dosya, eski (geçirilemeyen), yeni sürüm, yedek olmayan (yalnızca görünüm) dosya. */
export type SaveProblem = "broken" | "old" | "newer" | "notBackup" | "failed";

export type ImportPick = { ok: true; incoming: SaveCard; current: SaveCard } | { ok: false; problem: SaveProblem };

export type ExportOutcome = "shared" | "saved" | "cancelled" | "failed";

export type WipeConfirm = "wrong" | "cancelled" | "failed" | "done";

export interface SaveBridge {
  /** Şu anki adanın kartı. */
  current(): Promise<SaveCard>;
  /** Ebeveyn kapısı; geçilirse true. */
  gate(scope: "import_export" | "delete_data"): Promise<boolean>;
  /** Tam yedek (`island_full`) dışa aktarma: paylaşım sayfası ya da dosya indirme. */
  exportFile(): Promise<ExportOutcome>;
  /** Tanılama günlüğünü düz metin dosyası olarak dışa aktarır (yalnızca elle; kendiliğinden gitmez). Yoksa düğme çizilmez. */
  exportDiag?(): Promise<ExportOutcome>;
  /** Dosya seç + doğrula (kayıt yazmaz). İptalde null. Dokunuşun içinden çağrılmalı (dosya seçici). */
  pickImport(): Promise<ImportPick | null>;
  /** Seçilen dosyayla değiştir: mevcut ada önce otomatik yedeklenir, ardından oyun yeniden açılır. */
  confirmImport(): Promise<{ ok: true } | { ok: false; problem: SaveProblem }>;
  /** Bekleyen seçimi unut. */
  dropImport(): void;
  /** Silme akışı: kapı geçildikten sonra özet onayı -> 4 haneli kod. */
  wipeBegin(): Promise<{ code: string } | null>;
  /** Kod girişi; doğruysa otomatik yedek + silme + yeni profil (oyun yeniden açılır). */
  wipeConfirm(input: string): Promise<WipeConfirm>;
  wipeCancel(): void;
}

let bridge: SaveBridge | null = null;

export function setSaveBridge(b: SaveBridge | null): void {
  bridge = b;
}

export function getSaveBridge(): SaveBridge | null {
  return bridge;
}
