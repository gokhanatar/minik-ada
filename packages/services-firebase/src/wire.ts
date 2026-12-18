/**
 * Path and constant contract shared with the server (docs/40 §3.7–3.8). Callable payload formats live in the
 * `@minik/schema` `sync-wire` schemas (shared by the client, server and fake server). Only the paths the client
 * knows are here. Device document (`players/{p}/devices/{d}`) fields:
 * `lastSeq`, `lastAckSeq`, `syncState`, `lastRequestId`, `lastResult` ("promoted"|"equal"|"conflict").
 */

export const SAVE_CONTENT_TYPE = "application/x-minik-island";
/** Docs/40 §3.9: upload limit 6 MB. */
export const SAVE_MAX_BYTES = 6 * 1024 * 1024;
export const SNAPSHOT_MAX_BYTES = 2 * 1024 * 1024;

export const paths = {
  incoming: (p: string, d: string, seq: number) => `saves/${p}/incoming/${d}-${seq}.minik`,
  current: (p: string) => `saves/${p}/current.minik`,
  snapshot: (p: string, ver: number) => `snapshots/${p}/${ver}.minik`,
  device: (p: string, d: string) => `players/${p}/devices/${d}`,
  wallet: (p: string) => `players/${p}/private/wallet`,
  friends: (p: string) => `players/${p}/friends`,
  /** Pending friend requests (readable by the profiles of both sides; the query filters by field). */
  friendRequests: "friendRequests",
  inbox: (p: string) => `players/${p}/inbox`,
  profile: (p: string) => `profiles/${p}`,
  island: (p: string) => `islands/${p}`,
  configFlags: "config/flags",
  configContent: "config/content",
} as const;

/** Preset sticker set (docs/29 §3.7): `social.sticker.*` order; no free text. */
export { STICKER_COUNT } from "@minik/schema";
