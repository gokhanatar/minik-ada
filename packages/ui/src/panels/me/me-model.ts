import type { UiCommand } from "../../types";

/**
 * Ben paneli sözleşmesi (docs/66 İP-05, plan §5.3). UI içerik kimliği bilmez: oyun özelliği
 * (`apps/game/src/features/me`) durumu ve içeriği bu görünüme çevirip panel argümanı `source`
 * olarak verir. Kimlikler UI için opaktır; panel onları yalnızca komut yüküne geri koyar.
 * Küçük resimler anahtarla istenir (parça render'ı ekran dışında pişer, hazır olunca bildirilir).
 */

export interface Swatch {
  /** Karakter renk dizini (ColorIx 0..63). */
  ix: number;
  /** CSS rengi. */
  css: string;
}

export interface ChannelView {
  /** Kanalın geçerli rengi. */
  ix: number;
  options: readonly Swatch[];
}

export interface PartView {
  id: string;
  /** Küçük resim anahtarı. */
  thumb: string;
  nameKey: string;
  owned: boolean;
}

export interface SlotView {
  slot: string;
  /** Zorunlu yuva: "boş" karosu yok (docs/13 §3.6). */
  required: boolean;
  equipped: string | null;
  /** Şerit karosunun resmi: giyili parça ya da yuvanın ilk parçası. */
  thumb: string;
  parts: readonly PartView[];
  /** Giyili parçanın renk kanalları (1..3); boşsa renk düğmesi yok. */
  channels: readonly ChannelView[];
}

export interface OutfitSlotView {
  index: number;
  /** Kayıtlı yuvanın küçük resmi; null = boş yuva. */
  thumb: string | null;
  /** Yuva şu an giyilen kıyafetle aynı. */
  current: boolean;
}

export interface AffinityView {
  id: string;
  /** 1..10. */
  level: number;
  /** Sonraki seviyeye doluluk, binde (0..1000); 10. seviyede 1000. */
  fill: number;
  labelKey: string;
  /** CSS rengi. */
  tint: string;
}

export type PetMode = "follow" | "roam" | "rest";

export interface CosmeticSlotView {
  slot: string;
  locked: boolean;
  equipped: string | null;
  options: readonly { id: string; thumb: string }[];
}

export interface PetView {
  /** Sahiplenilmiş hayvanın uid'si; dost olunmamışsa 0. */
  uid: number;
  nameKey: string;
  species: string;
  /** CSS renkleri (gövde, ikincil, vurgu). */
  colors: readonly string[];
  owned: boolean;
  mode: PetMode;
  /** Dostluk yolu: tamamlanan / toplam aşama (dost olunmamış hayvanda nokta dizisi). */
  step: number;
  steps: number;
  /** Bağ düzeyi 1..5. */
  bond: number;
  cosmetics: readonly CosmeticSlotView[];
}

export interface MeView {
  /** Aynadaki karakterin küçük resim anahtarı (giyim değişince değişir). */
  mirror: string;
  slots: readonly SlotView[];
  skin: ChannelView;
  outfits: readonly OutfitSlotView[];
  affinities: readonly AffinityView[];
  pets: readonly PetView[];
  /** Aynı anda adada en çok aktif hayvan. */
  activeMax: number;
}

export interface MeSource {
  view(): MeView;
  /** Görünüm değişince çağrılır (abone olunca bir kez hemen). */
  subscribe(fn: (v: MeView) => void): () => void;
  /** Hazırsa resim URL'si; değilse null (resim pişirme kuyruğuna girer). */
  thumb(key: string): string | null;
  onThumb(fn: () => void): () => void;
}

export function isMeSource(v: unknown): v is MeSource {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Record<string, unknown>;
  return typeof s["view"] === "function" && typeof s["subscribe"] === "function" && typeof s["thumb"] === "function" && typeof s["onThumb"] === "function";
}

// --- Komutlar (yük biçimi core sistemlerine aittir: character.*, pet.*) ---

export const equipCmd = (slot: string, part: string | null): UiCommand => ({ type: "character.equip", payload: { slot, part } });
export const colorCmd = (slot: string, colors: readonly number[]): UiCommand => ({ type: "character.setColor", payload: { slot, colors: [...colors] } });
export const saveOutfitCmd = (index: number, maxSlots: number): UiCommand => ({ type: "character.saveOutfit", payload: { index, maxSlots } });
export const applyOutfitCmd = (index: number): UiCommand => ({ type: "character.applyOutfit", payload: { index } });
export const cosmeticCmd = (uid: number, slot: string, id: string | null): UiCommand => ({ type: "pet.setCosmetic", payload: { uid, slot, id } });

/** Kip seçici: "dinlen" aktiften çıkarır; diğerleri adaya çıkarıp kipi yazar (docs/21 §3.5). */
export function petModeCmd(uid: number, mode: PetMode): UiCommand {
  return mode === "rest" ? { type: "pet.setActive", payload: { uid, active: false } } : { type: "pet.setActive", payload: { uid, active: true, mode } };
}

/** Bir kanala yeni renk: diğer kanallar korunur. */
export function withChannel(channels: readonly ChannelView[], k: number, ix: number): number[] {
  return channels.map((c, i) => (i === k ? ix : c.ix));
}

/**
 * Kayıt düğmesinin hedefi: önce ilk boş yuva (yuvalar boşluksuz dolar), hepsi doluysa null
 * (oyuncu üzerine yazmak için doluyu basılı tutar). Geçerli kıyafet zaten kayıtlıysa da null.
 */
export function nextSaveIndex(outfits: readonly OutfitSlotView[]): number | null {
  if (outfits.some((o) => o.current)) return null;
  const free = outfits.find((o) => o.thumb === null);
  return free ? free.index : null;
}

/** Eğilim seviyesi pipleri (10): dolu sayısı. */
export const levelPips = (level: number): boolean[] => Array.from({ length: 10 }, (_, i) => i < level);

/** Hayvanın etkin kozmetik yuvası var mı (en az biri açık ve seçeneği olan). */
export const hasCosmetics = (p: PetView): boolean => p.cosmetics.length > 0;
