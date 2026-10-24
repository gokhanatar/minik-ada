/**
 * "Yakında" yer tutucuları (ürün kararı): sunucu gerektiren özellikler oyunda görünür ama basınca
 * yalnızca "Yakında" der. Hiçbir ağ ya da hesap kodu yok; bu dosya saf mantıktır.
 * Derleme değişkenleri: `VITE_SOON_FEATURES` ("0" = yer tutucular hiç yok; varsayılan açık) ve
 * `VITE_ONLINE` ("1" = gerçek çevrim içi katman devrede, yer tutucular kaybolur).
 */

/** Derleme ortamı (`import.meta.env` uyar); yalnızca iki anahtar okunur. */
export type SoonEnv = Readonly<Record<string, unknown>>;

const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Yer tutucu düğmeler görünsün mü. */
export function soonVisible(env: SoonEnv): boolean {
  if (s(env["VITE_SOON_FEATURES"]) === "0") return false;
  if (s(env["VITE_ONLINE"]) === "1") return false;
  return true;
}

/** Yer tutucu özellikler: kimlik -> ikon ve etiket anahtarı. Yerleşim (nerede çıkar) panellerdedir. */
export const SOON_FEATURES = [
  { id: "account", icon: "icon.nav.me", labelKey: "ui.online.account.title" },
  { id: "sync", icon: "icon.world.cloud", labelKey: "ui.soon.sync" },
  { id: "friends", icon: "icon.world.friends", labelKey: "ui.online.friends.title" },
  { id: "visits", icon: "icon.obj.visit", labelKey: "ui.online.visits.title" },
  { id: "guestbook", icon: "icon.world.guestbook", labelKey: "ui.soon.guestbook" },
  { id: "challenge", icon: "icon.world.theme", labelKey: "ui.soon.challenge" },
  { id: "discover", icon: "icon.world.discover", labelKey: "ui.soon.discover" },
  { id: "publish", icon: "icon.world.plan", labelKey: "ui.soon.publish" },
  { id: "share", icon: "icon.world.share", labelKey: "ui.soon.share" },
] as const;

export type SoonId = (typeof SOON_FEATURES)[number]["id"];

export const soonFeature = (id: SoonId) => SOON_FEATURES.find((f) => f.id === id)!;
