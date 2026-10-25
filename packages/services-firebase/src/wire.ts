/**
 * Sunucu ile ortak yol ve sabit sözleşmesi (docs/40 §3.7–3.8). Çağrılabilir yük biçimleri `@minik/schema`
 * `sync-wire` şemalarındadır (istemci, sunucu ve sahte sunucu ortak kullanır). Burada yalnızca
 * istemcinin bildiği yollar vardır. Cihaz belgesi (`players/{p}/devices/{d}`) alanları:
 * `lastSeq`, `lastAckSeq`, `syncState`, `lastRequestId`, `lastResult` ("promoted"|"equal"|"conflict").
 */

export const SAVE_CONTENT_TYPE = "application/x-minik-island";
/** Docs/40 §3.9: yükleme sınırı 6 MB. */
export const SAVE_MAX_BYTES = 6 * 1024 * 1024;
export const SNAPSHOT_MAX_BYTES = 2 * 1024 * 1024;

export const paths = {
  incoming: (p: string, d: string, seq: number) => `saves/${p}/incoming/${d}-${seq}.minik`,
  current: (p: string) => `saves/${p}/current.minik`,
  snapshot: (p: string, ver: number) => `snapshots/${p}/${ver}.minik`,
  device: (p: string, d: string) => `players/${p}/devices/${d}`,
  wallet: (p: string) => `players/${p}/private/wallet`,
  friends: (p: string) => `players/${p}/friends`,
  /** Bekleyen arkadaşlık istekleri (iki tarafın profili okur; sorgu alanla süzülür). */
  friendRequests: "friendRequests",
  inbox: (p: string) => `players/${p}/inbox`,
  profile: (p: string) => `profiles/${p}`,
  island: (p: string) => `islands/${p}`,
  configFlags: "config/flags",
  configContent: "config/content",
} as const;

/** Hazır çıkartma kümesi (docs/29 §3.7): `social.sticker.*` sırası; serbest metin yok. */
export { STICKER_COUNT } from "@minik/schema";
