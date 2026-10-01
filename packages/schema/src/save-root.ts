import { z } from "zod";
import { AffinityId, OBJECTIVE_MAX_COUNT } from "./content";
import { ContentId } from "./ids";
import { ColorIx, count, Deg, Emblem, GameMs, int, NameStatus, ScaleQ, Tilt, U, Uid, UuidText, WallMs } from "./units";

/**
 * Kayıt yükü kökü (docs/47 §4.2.1). Alan sırası sabittir: MessagePack harita anahtarları
 * bu sırayla yazılır (bayt-eşit yeniden yazım, docs/39 §3.2.1).
 *
 * Bilinmeyen alanlar `looseObject` ile korunur: daha yeni bir küçük sürümün eklediği
 * isteğe bağlı alan, eski uygulama yeniden yazınca kaybolmaz.
 *
 * Faz 2 kapsamı: çekirdek, kayıt ve ekonomi için gereken dallar tam; henüz sistemi
 * yazılmamış dallar (yaratım, görev, hayvan...) gevşek nesne dizisi olarak durur ve
 * ilgili fazda sıkılaştırılır (isteğe bağlı alan eklemek sürüm artırmaz, docs/39 §3.7).
 */

export const SAVE_VERSION = 1;

const IntMap = z.record(z.string(), int());
const CountMap = z.record(z.string(), count());
const Pending = z.array(z.looseObject({}));

export const Meta = z.looseObject({
  saveVersion: int().min(1),
  contentVersion: z.string(),
  appBuild: int().min(0),
  playerId: UuidText,
  deviceId: UuidText,
  deviceHistory: z.array(UuidText),
  playerHistory: z.array(UuidText).optional(),
  seq: int().min(0),
  nextUid: int().min(1),
  createdAt: WallMs,
  writtenAt: WallMs,
  playTimeMs: GameMs,
  sync: z.looseObject({ vector: IntMap, lastUploadedSeq: int().min(0).nullable() }),
  integrity: z.looseObject({
    prevHash: z.string(),
    commandCount: count(),
    earned: CountMap,
    spent: CountMap,
    tampered: z.boolean().optional(),
    debugTouched: z.boolean().optional(),
  }),
  remoteContent: z.looseObject({ manifestHash: z.string() }),
  rng: z.looseObject({ seed: int().min(0).max(2 ** 32 - 1), counter: count() }),
  clock: z.looseObject({
    cycleMs: GameMs,
    dayCount: count(),
    phaseOverride: z.string().optional(),
    weatherOverride: z.string().optional(),
  }),
});

const Volume = z.looseObject({
  music: int().min(0).max(100),
  ambient: int().min(0).max(100),
  ui: int().min(0).max(100),
  build: int().min(0).max(100),
  character: int().min(0).max(100),
  env: int().min(0).max(100),
  event: int().min(0).max(100),
});

export const Player = z.looseObject({
  id: UuidText,
  account: z.discriminatedUnion("kind", [
    z.looseObject({ kind: z.literal("local") }),
    z.looseObject({ kind: z.literal("guest"), uid: z.string() }),
    z.looseObject({ kind: z.literal("linked"), uid: z.string(), ageBand: z.enum(["child", "teen", "adult"]) }),
  ]),
  displayName: z.looseObject({ text: z.string().optional(), emblem: Emblem, status: NameStatus }).optional(),
  settings: z.looseObject({
    locale: z.string(),
    labels: z.boolean(),
    voiceGuide: z.boolean(),
    relaxations: z.array(z.enum(["freeTextNames", "shareSheet", "importExport"])),
    handed: z.enum(["left", "right"]),
    textScale: int().min(85).max(150),
    reducedMotion: z.boolean(),
    reducedEffects: z.boolean(),
    highContrast: z.boolean(),
    haptics: int().min(0).max(2),
    volume: Volume,
    quality: z.enum(["auto", "low", "mid", "high"]),
    dragMode: z.enum(["drag", "tap_tap"]),
    snapYaw15: z.boolean(),
    watermark: z.boolean(),
    seasonMode: z.enum(["auto", "north", "south", "fixed"]),
    monthlySpendLimit: count().optional(),
    backupNudge: z.boolean(),
  }),
  flags: z.record(z.string(), z.boolean()),
  tier: z.enum(["easy", "free", "master"]),
});

export const Inventory = z.looseObject({
  materials: CountMap, // anahtar = Resource idTable indeksi
  recipes: z.array(int().min(0)),
  items: z.array(int().min(0)),
  cparts: z.array(int().min(0)),
  favorites: z.array(int().min(0)),
  recent: z.array(int().min(0)),
  seenNew: z.array(int().min(0)),
  grants: z.array(z.string()),
  nodes: CountMap,
  marketCycle: z.looseObject({ refreshIx: count(), bought: CountMap }),
  /** Zanaatta üretilmiş hazır kopyalar: çıktı idTable indeksi -> adet (docs/22 §3.1 `item`). */
  copies: CountMap.optional(),
  /** Emek Puanı (docs/24 §3.8): toplam, etkinlik dışı toplam ve tür başına yenilenme birikimi (anahtar = Resource kimliği). */
  effort: z.looseObject({ total: count(), work: count(), acc: CountMap }).optional(),
  /** İlham tazeliği (docs/24 §3.6): şarj, son eşitleme anındaki `effort.work`, son kullanılan nokta. */
  inspire: z.looseObject({ charges: int().min(0).max(6), at: count(), last: z.string() }).optional(),
});

/** Bina durumu (docs/47 §4.2.7): konum ada nesnesinde (`objectUid`), seviye ve uzmanlık burada. Zamanlayıcı yok (K15). */
export const BuildingState = z.looseObject({
  objectUid: Uid,
  defIx: int().min(0),
  level: int().min(1).max(7),
  spec: z.string().optional(),
  skin: int().min(0).optional(),
  counters: CountMap.optional(),
});
export type BuildingState = z.infer<typeof BuildingState>;

/** Eğilim izi (docs/12 §3.7): seviye 1..10, toplam XP. */
export const AffinityState = z.looseObject({ level: int().min(1).max(10), xp: count() });

export const LedgerEntry = z.looseObject({
  seq: int().min(0),
  kind: z.enum(["earn", "spend", "refund"]),
  cur: int().min(0), // Currency idTable indeksi
  n: count(),
  reason: z.string(),
  at: GameMs,
});

export const Wallet = z.looseObject({
  authority: z.enum(["local", "server"]),
  currencies: CountMap, // anahtar = Currency idTable indeksi
  entitlements: z.array(z.looseObject({ id: int().min(0), source: z.enum(["store", "server", "club"]), at: WallMs })),
  ledger: z.array(LedgerEntry),
  pendingUndo: z.looseObject({ ledgerSeq: int().min(0), untilPlayMs: GameMs }).optional(),
});

/** Sıkı nesne kaydı (docs/47 §4.2.6): [uid, ref, x, y, z, yaw, tilt, sx, sy, sz, c0, c1, c2, flags]. */
export const IslandObjectTuple = z.tuple([Uid, int(), U, U, U, Deg, Tilt, ScaleQ, ScaleQ, ScaleQ, ColorIx, ColorIx, ColorIx, int().min(0).max(255)]);
export type IslandObjectTuple = z.infer<typeof IslandObjectTuple>;

export const Parcel = z.looseObject({
  px: int().min(-6).max(5),
  pz: int().min(-6).max(5),
  order: count(),
  theme: int().min(0).optional(),
  discovery: z.looseObject({ defIx: int().min(0), found: z.boolean() }).optional(),
});

export const Island = z.looseObject({
  id: Uid,
  kind: z.enum(["home", "second", "seasonal"]),
  name: z.looseObject({ text: z.string().optional(), emblem: Emblem, status: NameStatus }),
  visibility: z.enum(["private", "friends", "public"]),
  level: int().min(1).max(40),
  cp: count(),
  parcels: z.array(Parcel),
  terrain: Pending,
  zones: Pending,
  objects: z.array(IslandObjectTuple),
  objectExtra: z.record(z.string(), z.looseObject({})),
  activePets: z.array(Uid).max(3),
  detail: z.looseObject({ used: count(), cap: count() }),
  uniqueSeen: z.array(int().min(0)),
});

/** Ters komut: [tip, yük] (yük yalnızca tamsayı/metin/kimlik). */
export const CommandTuple = z.tuple([z.string(), z.unknown()]);

export const UndoEntry = z.looseObject({
  stack: z.enum(["island", "editor"]),
  gestureId: count(),
  labelKey: z.string(),
  inverse: z.array(CommandTuple),
});
export type UndoEntry = z.infer<typeof UndoEntry>;

export const TrashEntry = z.looseObject({ uid: Uid, at: GameMs, kind: z.string(), data: z.unknown() });

export const QuarantineEntry = z.looseObject({
  kind: z.string(),
  reason: z.string(),
  at: GameMs,
  raw: z.unknown(),
});
export type QuarantineEntry = z.infer<typeof QuarantineEntry>;

/**
 * NPC durumu (docs/47 §4.2.12, docs/20 §4). Konum, yol, hedef ve rezervasyon kaydedilmez;
 * programdan hesaplanır. Sakin ve ziyaretçi tanımı başına bir kayıt (çapa) vardır; adadaki
 * her ziyaretçi ayrıca `visit` taşıyan bir kayıttır ve isteği kapanınca silinir.
 */
export const NpcRequestState = z.looseObject({
  rid: int().min(1),
  id: z.string().min(1).max(32),
  progress: z.array(count()).max(3),
  offeredSeq: count(),
});

export const NpcState = z.looseObject({
  defIx: int().min(0),
  met: z.boolean(),
  friendship: count(),
  storyStep: int().min(0).max(5),
  requestsDone: count(),
  lastOfferSeq: count(),
  recipesGiven: count(),
  recent: z.array(z.string().min(1).max(32)).max(5),
  visit: z.looseObject({ seq: count(), seed: int().min(0).max(2 ** 32 - 1) }).optional(),
  request: NpcRequestState.optional(),
});
export type NpcState = z.infer<typeof NpcState>;

/**
 * Görev durumu (docs/47 §4.2.11, docs/27 §3.2). Etkin görevler içerik kimliğiyle tutulur
 * (tepki kuralı her işlemde görev açabilir; kimlik tablosunu büyütmesin), alınanlar defIx'tir
 * (koşul dili `quest_done`). `progress` geçerli adımın hedef sayaçları; `seen` ayrık
 * (distinct) sayım ve aynı nesnenin iki kez sayılmaması için görülen anahtarlar. Seri yoktur (K15).
 */
export const QUEST_ACTIVE_MAX = 12;
export const QuestEntry = z.looseObject({
  id: ContentId,
  step: int().min(0).max(4),
  status: z.enum(["active", "claimable"]),
  progress: z.array(count().max(OBJECTIVE_MAX_COUNT)).max(4),
  seen: z.array(z.array(z.string().min(1).max(64)).max(OBJECTIVE_MAX_COUNT)).max(4).optional(),
  startedSeq: count(),
  lastSeq: count(),
  daily: z.literal(true).optional(),
});
export type QuestEntry = z.infer<typeof QuestEntry>;

export const QuestState = z.looseObject({
  active: z.array(QuestEntry).max(QUEST_ACTIVE_MAX).default([]),
  done: z.array(int().min(0)).default([]),
  skipped: z.array(int().min(0)).default([]),
  hidden: z.array(ContentId).max(64).default([]),
  pinned: ContentId.optional(),
  /** Günlük "3 öneri, istersen": oyun içi gün sayacına bağlı; birikmez. */
  daily: z.looseObject({ day: count(), offers: z.array(ContentId).max(3), taken: z.array(ContentId).max(3) }).optional(),
});
export type QuestState = z.infer<typeof QuestState>;

export const SaveRoot = z.looseObject({
  meta: Meta,
  idTable: z.array(ContentId),
  player: Player,
  character: z.looseObject({ affinities: z.partialRecord(AffinityId, AffinityState).optional() }),
  inventory: Inventory,
  wallet: Wallet,
  islands: z.array(Island).min(1),
  creations: Pending,
  blueprints: Pending,
  drawings: Pending,
  palettes: Pending,
  buildings: z.array(BuildingState),
  world: z.looseObject({}),
  quests: QuestState,
  collections: z.looseObject({}),
  research: z.looseObject({ done: z.array(int().min(0)) }),
  pets: Pending,
  npcs: z.array(NpcState).max(64),
  events: Pending,
  social: z.looseObject({ friends: Pending, visits: Pending, reactions: Pending, blocked: z.array(z.string()) }),
  purchases: Pending,
  trash: z.array(TrashEntry).max(200),
  undo: z.array(UndoEntry),
  journal: Pending,
  quarantine: z.array(QuarantineEntry),
  stats: IntMap,
});

export type SaveRoot = z.infer<typeof SaveRoot>;
export type Meta = z.infer<typeof Meta>;
export type Wallet = z.infer<typeof Wallet>;
export type Inventory = z.infer<typeof Inventory>;
export type Island = z.infer<typeof Island>;
export type Player = z.infer<typeof Player>;

export const ROOT_KEYS = Object.keys(SaveRoot.shape) as (keyof SaveRoot)[];
export { count, int };
export type { ScaleQ };
