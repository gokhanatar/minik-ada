import type { SaveRoot } from "@minik/schema";
import type { DispatchResult, UiCommand } from "../../types";

/**
 * Profile menu / Settings / Parent area (docs/66 İP-02, plan §5.3-5.4, docs/44, K14).
 * The UI package knows nothing about the platform (ParentGate): the gate, language change and support code come
 * through the `SettingsPort` given by the game (panel argument `port`). Every setting is a `settings.set` command.
 */

export type Tier = "easy" | "free" | "master";
export type Relaxation = "freeTextNames" | "shareSheet" | "importExport";

/** Volume sliders: save key -> audio bus (`@minik/audio` fromSaveVolume). */
export const VOLUME_KEYS = ["master", "music", "ambient", "ui", "build", "character", "env", "event"] as const;
export type VolumeKey = (typeof VOLUME_KEYS)[number];

export const TEXT_SCALE = { min: 85, max: 150, step: 5 } as const;
export const TIERS: readonly Tier[] = ["easy", "free", "master"];
export const RELAXATIONS: readonly Relaxation[] = ["freeTextNames", "shareSheet", "importExport"];
/** 0 = no limit (core `effectiveSpendLimit`). */
export const SPEND_OPTIONS = [100, 250, 500, 0] as const;
export const SPEND_DEFAULT = 250;

/** Vibration: 0 off, 1 light, 2 normal. */
export const HAPTIC_LEVELS = [0, 1, 2] as const;

/** Panels of other work packages in the parent area (placeholder if missing). */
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
  /** Default if missing from the save (250). */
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

/** Partial settings patch command (ungated: changes that do not relax protection). */
export function setCmd(patch: Record<string, unknown>): UiCommand {
  return { type: "settings.set", payload: { set: patch } };
}

export function tierCmd(tier: Tier): UiCommand {
  return { type: "settings.set", payload: { set: {}, tier } };
}

/** Volume patch: the `volume` branch is written as a whole (other buses are kept). */
export function volumePatch(root: SaveRoot, key: VolumeKey, value: number): Record<string, unknown> {
  return { volume: { ...root.player.settings.volume, [key]: clamp(value, 0, 100, 0) } };
}

export function textScalePatch(value: number): Record<string, unknown> {
  const v = clamp(value, TEXT_SCALE.min, TEXT_SCALE.max, 100);
  return { textScale: TEXT_SCALE.min + Math.round((v - TEXT_SCALE.min) / TEXT_SCALE.step) * TEXT_SCALE.step };
}

/** Toggle a relaxation: the new state of the list (the order is canonicalized in core). */
export function toggleRelaxation(list: readonly Relaxation[], r: Relaxation, on: boolean): Relaxation[] {
  const rest = list.filter((x) => x !== r);
  return on ? [...rest, r] : rest;
}

/** Support code in groups of 4 (read out on the phone). */
export function groupCode(code: string): string {
  return code.match(/.{1,4}/g)?.join(" ") ?? code;
}

// --- The face the game provides ---

export interface GateQuestionView {
  a: number;
  b: number;
}

export type GateAnswerView =
  | { kind: "pass" }
  | { kind: "retry"; question: GateQuestionView; wrong: number }
  | { kind: "cooldown" }
  | { kind: "closed" };

/** Language option: the name is the language's own name (endonym), not translated. */
export interface LocaleOption {
  code: string;
  name: string;
}

export interface SupportLine {
  key: string;
  args: Readonly<Record<string, string | number>>;
}

export interface SupportInfo {
  /** 12 characters of Crockford base32 (docs/43 §3.8). */
  code: string;
  lines: readonly SupportLine[];
}

/** Online entries in the parent area (B3): offered only if the online layer is installed and the flag is on. */
export type OnlineParentEntry = "consent" | "friends" | "backups" | "data";
export interface OnlineParentPort {
  entries(): readonly OnlineParentEntry[];
  /** `gateOpen`: whether the parent area's gate token is still valid (so the sub-panel does not ask again). */
  open(entry: OnlineParentEntry, gateOpen: () => boolean): void;
}

export interface SettingsPort {
  /** Discovered language packs. */
  locales(): readonly LocaleOption[];
  /** Changes the language without restarting and writes `settings.set { locale }`. `"auto"` = device language. */
  setLocale(code: string): Promise<DispatchResult>;
  /** Whether the Master tier is unlocked (whether the first Master tool was researched; docs/14 §3.3). */
  masterUnlocked(): boolean;
  gate: {
    isOpen(): boolean;
    /** A new question; null while the wait is running. */
    ask(): GateQuestionView | null;
    answer(input: string): GateAnswerView;
  };
  /** A patch that can relax protection while the gate is passed (token valid): with `gate: "settings"`. */
  setGated(patch: Record<string, unknown>): DispatchResult;
  /** One-tap reset: relaxations are cleared; if the spending limit is looser than the default, it drops to the default. */
  resetProtections(): DispatchResult;
  supportInfo(): SupportInfo;
  /** Online parent entries; absent if the layer is not installed (default 1.0 build). */
  readonly online?: OnlineParentPort | undefined;
}

/** Port from the panel argument (structural type check; null if missing). */
export function portOf(args: Readonly<Record<string, unknown>>): SettingsPort | null {
  const p = args["port"] as Partial<SettingsPort> | undefined;
  return p && typeof p.setLocale === "function" && typeof p.setGated === "function" && p.gate ? (p as SettingsPort) : null;
}
