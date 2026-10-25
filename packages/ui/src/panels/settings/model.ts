import type { SaveRoot } from "@minik/schema";
import type { DispatchResult, UiCommand } from "../../types";

/**
 * Profil menüsü / Ayarlar / Ebeveyn alanı (docs/66 İP-02, plan §5.3-5.4, docs/44, K14).
 * UI paketi platformu (ParentGate) bilmez: kapı, dil değişimi ve destek kodu oyunun verdiği
 * `SettingsPort` üzerinden gelir (panel argümanı `port`). Her ayar `settings.set` komutudur.
 */

export type Tier = "easy" | "free" | "master";
export type Relaxation = "freeTextNames" | "shareSheet" | "importExport";

/** Ses kaydırıcıları: kayıt anahtarı -> audio bus'ı (`@minik/audio` fromSaveVolume). */
export const VOLUME_KEYS = ["master", "music", "ambient", "ui", "build", "character", "env", "event"] as const;
export type VolumeKey = (typeof VOLUME_KEYS)[number];

export const TEXT_SCALE = { min: 85, max: 150, step: 5 } as const;
export const TIERS: readonly Tier[] = ["easy", "free", "master"];
export const RELAXATIONS: readonly Relaxation[] = ["freeTextNames", "shareSheet", "importExport"];
/** 0 = sınır yok (core `effectiveSpendLimit`). */
export const SPEND_OPTIONS = [100, 250, 500, 0] as const;
export const SPEND_DEFAULT = 250;

/** Titreşim: 0 kapalı, 1 hafif, 2 normal. */
export const HAPTIC_LEVELS = [0, 1, 2] as const;

/** Ebeveyn alanındaki başka iş paketlerinin panelleri (yoksa yer tutucu). */
export const PARENT_ENTRIES = [
  { id: "parent.backup", labelKey: "settings.parent.entry.backup" },
  { id: "parent.wipe", labelKey: "settings.parent.entry.wipe" },
  { id: "store", labelKey: "settings.parent.entry.shop" },
  { id: "trash", labelKey: "settings.parent.entry.trash" },
] as const;

export interface SettingsData {
  volume: Record<VolumeKey, number>;
  textScale: number;
  labels: boolean;
  handed: "left" | "right";
  reducedMotion: boolean;
  reducedEffects: boolean;
  highContrast: boolean;
  haptics: number;
  tier: Tier;
  locale: string;
  relaxations: readonly Relaxation[];
  /** Kayıtta yoksa varsayılan (250). */
  spendLimit: number;
}

const clamp = (v: unknown, lo: number, hi: number, d: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);

export function selectSettingsData(root: SaveRoot): SettingsData {
  const s = root.player.settings;
  const vol = s.volume as Record<string, unknown>;
  const volume = {} as Record<VolumeKey, number>;
  for (const k of VOLUME_KEYS) volume[k] = clamp(vol[k], 0, 100, k === "master" ? 100 : 80);
  return {
    volume,
    textScale: clamp(s.textScale, TEXT_SCALE.min, TEXT_SCALE.max, 100),
    labels: s.labels,
    handed: s.handed,
    reducedMotion: s.reducedMotion,
    reducedEffects: s.reducedEffects,
    highContrast: s.highContrast,
    haptics: clamp(s.haptics, 0, 2, 2),
    tier: root.player.tier,
    locale: s.locale,
    relaxations: s.relaxations,
    spendLimit: s.monthlySpendLimit ?? SPEND_DEFAULT,
  };
}

/** Kısmi ayar yaması komutu (kapısız: koruma gevşetmeyen değişiklikler). */
export function setCmd(patch: Record<string, unknown>): UiCommand {
  return { type: "settings.set", payload: { set: patch } };
}

export function tierCmd(tier: Tier): UiCommand {
  return { type: "settings.set", payload: { set: {}, tier } };
}

/** Ses yaması: `volume` dalı bütün olarak yazılır (diğer bus'lar korunur). */
export function volumePatch(root: SaveRoot, key: VolumeKey, value: number): Record<string, unknown> {
  return { volume: { ...root.player.settings.volume, [key]: clamp(value, 0, 100, 0) } };
}

export function textScalePatch(value: number): Record<string, unknown> {
  const v = clamp(value, TEXT_SCALE.min, TEXT_SCALE.max, 100);
  return { textScale: TEXT_SCALE.min + Math.round((v - TEXT_SCALE.min) / TEXT_SCALE.step) * TEXT_SCALE.step };
}

/** Gevşetme aç/kapa: listenin yeni hali (sıra core'da kanonikleşir). */
export function toggleRelaxation(list: readonly Relaxation[], r: Relaxation, on: boolean): Relaxation[] {
  const rest = list.filter((x) => x !== r);
  return on ? [...rest, r] : rest;
}

/** Destek kodu 4'lü gruplar halinde (telefonda okunur). */
export function groupCode(code: string): string {
  return code.match(/.{1,4}/g)?.join(" ") ?? code;
}

// --- Oyunun sağladığı yüz ---

export interface GateQuestionView {
  a: number;
  b: number;
}

export type GateAnswerView =
  | { kind: "pass" }
  | { kind: "retry"; question: GateQuestionView; wrong: number }
  | { kind: "cooldown" }
  | { kind: "closed" };

/** Dil seçeneği: ad dilin kendi adıdır (özad), çevrilmez. */
export interface LocaleOption {
  code: string;
  name: string;
}

export interface SupportLine {
  key: string;
  args: Readonly<Record<string, string | number>>;
}

export interface SupportInfo {
  /** 12 karakter Crockford base32 (docs/43 §3.8). */
  code: string;
  lines: readonly SupportLine[];
}

/** Ebeveyn alanındaki çevrim içi girişler (B3): yalnızca çevrim içi katman kuruluysa ve bayrak açıksa sunulur. */
export type OnlineParentEntry = "consent" | "friends" | "backups" | "data";
export interface OnlineParentPort {
  entries(): readonly OnlineParentEntry[];
  /** `gateOpen`: ebeveyn alanının kapı belirteci hâlâ geçerli mi (alt panel yeniden sormasın). */
  open(entry: OnlineParentEntry, gateOpen: () => boolean): void;
}

export interface SettingsPort {
  /** Keşfedilen dil paketleri. */
  locales(): readonly LocaleOption[];
  /** Dili yeniden başlatmadan değiştirir ve `settings.set { locale }` yazar. `"auto"` = cihaz dili. */
  setLocale(code: string): Promise<DispatchResult>;
  /** Usta kademesi açık mı (ilk Usta aracı araştırıldı mı; docs/14 §3.3). */
  masterUnlocked(): boolean;
  gate: {
    isOpen(): boolean;
    /** Yeni soru; bekleme sürerken null. */
    ask(): GateQuestionView | null;
    answer(input: string): GateAnswerView;
  };
  /** Kapı geçilmişken (belirteç geçerli) korumayı gevşetebilen yama: `gate: "settings"` ile. */
  setGated(patch: Record<string, unknown>): DispatchResult;
  /** Tek dokunuşla sıfırla: gevşetmeler boşalır, harcama sınırı varsayılandan gevşekse varsayılana iner. */
  resetProtections(): DispatchResult;
  supportInfo(): SupportInfo;
  /** Çevrim içi ebeveyn girişleri; katman kurulu değilse (varsayılan 1.0 derlemesi) yoktur. */
  readonly online?: OnlineParentPort | undefined;
}

/** Panel argümanından port (tip denetimi yapısal; yoksa null). */
export function portOf(args: Readonly<Record<string, unknown>>): SettingsPort | null {
  const p = args["port"] as Partial<SettingsPort> | undefined;
  return p && typeof p.setLocale === "function" && typeof p.setGated === "function" && p.gate ? (p as SettingsPort) : null;
}
