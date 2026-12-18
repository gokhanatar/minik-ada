import { z } from "zod";
import { AffinityId, OBJECTIVE_MAX_COUNT, PET_PATH_STEPS, PetSlot, Slot, Spatial } from "./content";
import { ContentId } from "./ids";
import { ColorIx, count, Deg, Emblem, GameMs, int, NameStatus, ScaleQ, Tilt, U, Uid, UuidText, WallMs } from "./units";

/**
 * Save payload root (docs/47 §4.2.1). Field order is fixed: MessagePack map keys
 * are written in this order (byte-identical rewrite, docs/39 §3.2.1).
 *
 * Unknown fields are kept with `looseObject`: an optional field added by a newer minor
 * version is not lost when an older app rewrites it.
 *
 * Phase 2 scope: the branches needed for core, save and economy are complete; branches whose system
 * is not written yet (creation, quest, pet...) stay as loose object arrays and are
 * tightened in their phase (adding an optional field does not bump the version, docs/39 §3.7).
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
  /** Last seen moment of the device clock (largest value); to tell whether the clock was turned back. */
  lastSeenAt: WallMs.optional(),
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
  /** Ready copies produced by crafting: output idTable index -> count (docs/22 §3.1 `item`). */
  copies: CountMap.optional(),
  /** Effort Points (docs/24 §3.8): total, non-event total and per-type refill accumulation (key = Resource ID). */
  effort: z.looseObject({ total: count(), work: count(), acc: CountMap }).optional(),
  /** Inspiration freshness (docs/24 §3.6): charge, `effort.work` at the last sync, last used node. */
  inspire: z.looseObject({ charges: int().min(0).max(6), at: count(), last: z.string() }).optional(),
});

/** Building state (docs/47 §4.2.7): position in the island object (`objectUid`), level and specialisation here. No timer (K15). */
export const BuildingState = z.looseObject({
  objectUid: Uid,
  defIx: int().min(0),
  level: int().min(1).max(7),
  spec: z.string().optional(),
  skin: int().min(0).optional(),
  counters: CountMap.optional(),
});
export type BuildingState = z.infer<typeof BuildingState>;

/** Affinity trace (docs/12 §3.7): level 1..10, total XP. */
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

/**
 * Purchase record (docs/47 §4.2.15): one record per product. The raw transaction ID is not kept, its hash
 * is. `price` is the store price as an integer in cents (sub-unit); for the monthly limit ledger.
 */
export const PurchaseRecord = z.looseObject({
  defIx: int().min(0),
  productId: ContentId,
  store: z.enum(["appstore", "play", "fake"]),
  state: z.enum(["pending", "owned", "refunded", "revoked"]),
  txIdHash: z.string().max(64),
  at: WallMs,
  grantedKeys: z.array(z.string()),
  price: count().optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
});
export type PurchaseRecord = z.infer<typeof PurchaseRecord>;

/** Compact object record (docs/47 §4.2.6): [uid, ref, x, y, z, yaw, tilt, sx, sy, sz, c0, c1, c2, flags]. */
export const IslandObjectTuple = z.tuple([Uid, int(), U, U, U, Deg, Tilt, ScaleQ, ScaleQ, ScaleQ, ColorIx, ColorIx, ColorIx, int().min(0).max(255)]);
export type IslandObjectTuple = z.infer<typeof IslandObjectTuple>;

export const Parcel = z.looseObject({
  px: int().min(-6).max(5),
  pz: int().min(-6).max(5),
  order: count(),
  theme: int().min(0).optional(),
  discovery: z.looseObject({ defIx: int().min(0), found: z.boolean() }).optional(),
});

/**
 * Terrain chunk (docs/47 §4.2.6, docs/17 §4): 64 cells per parcel, `i = lz * 8 + lx`.
 * Value-level corruption (out-of-range level, unknown paint) is pulled to the default in the decoder.
 */
export const TerrainChunk = z.looseObject({
  px: int().min(-6).max(5),
  pz: int().min(-6).max(5),
  /** 3 bits per cell (level + 1), packed LSB first: 24 bytes = 32 base64 characters. */
  height: z.string().regex(/^[A-Za-z0-9+/]{32}$/),
  /** 1 byte per cell (base | top << 4), RLE with (count, value) pairs + base64. */
  paint: z
    .string()
    .max(172)
    .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
  /** Ramps: (cell << 2) | direction (0 north K, 1 east D, 2 south G, 3 west B), sorted ascending; if none the field is not written. */
  ramps: z.array(int().min(0).max(255)).max(64).optional(),
});
export type TerrainChunk = z.infer<typeof TerrainChunk>;

export const Island = z.looseObject({
  id: Uid,
  kind: z.enum(["home", "second", "seasonal"]),
  name: z.looseObject({ text: z.string().optional(), emblem: Emblem, status: NameStatus }),
  visibility: z.enum(["private", "friends", "public"]),
  level: int().min(1).max(40),
  cp: count(),
  parcels: z.array(Parcel),
  terrain: z.array(TerrainChunk).max(144),
  zones: Pending,
  objects: z.array(IslandObjectTuple),
  objectExtra: z.record(z.string(), z.looseObject({})),
  activePets: z.array(Uid).max(3),
  detail: z.looseObject({ used: count(), cap: count() }),
  uniqueSeen: z.array(int().min(0)),
  /** Island music preference (docs/34 §3.3 Music Studio): -1 = natural choice. base = base pattern 0..5, zone = zone timbre 0..7, phase/event = layer on (1) or off (0). */
  audio: z.object({ base: int().min(-1).max(5), zone: int().min(-1).max(7), phase: int().min(0).max(1), event: int().min(0).max(1) }).optional(),
  /** Milestone projects (docs/09 §3.7): number of completed steps and delivered items (key = content ID). */
  milestones: z.array(z.looseObject({ key: z.string().min(1).max(16), step: int().min(0).max(8), delivered: CountMap })).max(16).optional(),
});

/** Inverse command: [type, payload] (payload only integer/text/ID). */
export const CommandTuple = z.tuple([z.string(), z.unknown()]);

export const UndoEntry = z.looseObject({
  stack: z.enum(["island", "editor"]),
  gestureId: count(),
  labelKey: z.string(),
  inverse: z.array(CommandTuple),
});
export type UndoEntry = z.infer<typeof UndoEntry>;

/** `wall`: device time (ms) of entry into the bin; the 7-day cleanup is measured with it. */
export const TrashEntry = z.looseObject({ uid: Uid, at: GameMs, kind: z.string(), data: z.unknown(), wall: WallMs.optional() });

// --- Creation, plan, drawing (docs/47 §4.2.8–4.2.10, docs/14 §3.18, docs/15 §3.8) ---

/** Persistent in-part ID (pid): increments per creation, never reused; inverse commands refer to it. */
const Pid = int().min(1).max(65535);
const ParamKey = z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,15}$/);
const ParamMap = z.record(ParamKey, int());
const Visibility = z.enum(["private", "friends", "public"]);
const Publish = z.looseObject({ pubId: z.string(), at: WallMs }).nullable();

/**
 * Compact part record: [pid, ref, x, y, z, yaw, tilt, sx, sy, sz, c0, c1, c2, group, flags].
 * ref >= 0 idTable (part definition), ref < 0 -(creationId) module instance.
 * flags: bit0 locked, bit1 hidden, bit2 moving, bit3 legacy, bit4 placeholder.
 */
export const CreationPartTuple = z.tuple([Pid, int(), U, U, U, Deg, Tilt, ScaleQ, ScaleQ, ScaleQ, ColorIx, ColorIx, ColorIx, int().min(0).max(65535), int().min(0).max(255)]);
export type CreationPartTuple = z.infer<typeof CreationPartTuple>;

/** Animate behaviour (docs/14 §3.9): defIx = `beh.*` idTable index. */
export const PartBehavior = z.looseObject({ defIx: int().min(0), trigger: z.enum(["always", "tap"]), params: ParamMap });
/**
 * Parametric pattern (docs/14 §3.7): kind 1 stripes, 2 dots, 3 checks, 4 waves; ch the colour channel it applies to;
 * color the second colour (palette index); size 1..4 (period 2/4/8/16 U); angle x 45 degrees. At most 1 per part.
 */
export const PartPattern = z.looseObject({
  kind: int().min(1).max(4),
  ch: int().min(0).max(2),
  color: ColorIx,
  size: int().min(1).max(4),
  angle: int().min(0).max(3),
});
export type PartPattern = z.infer<typeof PartPattern>;
export const PartExtra = z.looseObject({
  handles: ParamMap.optional(),
  behaviors: z.array(PartBehavior).min(1).max(2).optional(),
  drawingId: Uid.optional(),
  pattern: PartPattern.optional(),
});
export type PartExtra = z.infer<typeof PartExtra>;

/** Socket edge (player intent, stored explicitly): [pidA, socketA, pidB, socketB], pidA < pidB. */
export const SocketEdge = z.tuple([Pid, int().min(0).max(31), Pid, int().min(0).max(31)]);
export type SocketEdge = z.infer<typeof SocketEdge>;

export const Creation = z.looseObject({
  id: Uid,
  rev: count(),
  name: z.string().min(1).max(96).optional(),
  emblem: Emblem.optional(),
  emblemPaint: Uid.optional(),
  nameStatus: NameStatus,
  visibility: Visibility,
  publish: Publish,
  state: z.enum(["draft", "finished"]),
  tier: z.enum(["easy", "free", "master"]),
  /** Part (node) budget: Workshop level (40/80/80/120/150); opened part budget is 4 times that. */
  maxParts: int().min(1).max(300),
  /** Size box in U (8x8x12 cells = 128x192x128; grows in Master Work 2.0). */
  box: z.tuple([int().min(16).max(256), int().min(16).max(320), int().min(16).max(256)]),
  nextPid: int().min(1).max(65536),
  parts: z.array(CreationPartTuple).max(300),
  partExtra: z.record(z.string().regex(/^[1-9][0-9]*$/), PartExtra),
  edges: z.array(SocketEdge),
  /** Derived support summary (compared with the one recomputed on load): pid lists, ascending. */
  grounded: z.array(Pid),
  unsupported: z.array(Pid),
  floating: z.array(Pid),
  /** The finished creation's island space definition (derived from the bake input; copies on the island use it). */
  space: Spatial.optional(),
  bakedHash: z.string().optional(),
  fromAsset: int().min(0).optional(),
  createdAtPlayMs: GameMs,
});
export type Creation = z.infer<typeof Creation>;

/** Plan body part row: [asset | -(module+1), x, y, z, yaw, tilt, sx, sy, sz, c0, c1, c2, group, flag, extra?]. */
export const PlanPartExtra = z.tuple([
  z.array(z.tuple([ParamKey, int()])).max(6),
  z.array(z.tuple([int().min(0), int().min(0).max(1), z.array(z.tuple([ParamKey, int()])).max(8)])).max(2),
  int().min(-1).max(7),
  /** Desen: [kind, ch, color, size, angle]. */
  z.tuple([int().min(1).max(4), int().min(0).max(2), ColorIx, int().min(1).max(4), int().min(0).max(3)]).optional(),
]);
export const PlanPartRow = z.tuple([
  int().min(-64).max(511),
  U,
  U,
  U,
  Deg,
  Tilt,
  ScaleQ,
  ScaleQ,
  ScaleQ,
  ColorIx,
  ColorIx,
  ColorIx,
  int().min(0).max(65535),
  int().min(0).max(255),
  PlanPartExtra.optional(),
]);
export type PlanPartRow = z.infer<typeof PlanPartRow>;
/** [partA, socketA, partB, socketB] (part order in the body). */
export const PlanEdge = z.tuple([int().min(0).max(299), int().min(0).max(31), int().min(0).max(299), int().min(0).max(31)]);
export const PlanModule = z.tuple([z.array(PlanPartRow).max(300), z.array(PlanEdge).max(1200)]);

/**
 * Portable plan body (docs/14 §3.18.2): positional array without field names; the encoding is canonical
 * (same creation -> same bytes). IDs are text; the plan is self-contained.
 * [formatVer, contentVer, name, emblem, assets, parts, modules, edges, drawings, derivedFrom].
 * Module i may only refer to modules with a smaller index (a cycle is structurally impossible).
 */
export const PlanBody = z.tuple([
  int().min(1).max(255),
  z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/),
  z.string().min(1).max(96).nullable(),
  z.tuple([ContentId, ContentId, ContentId]).nullable(),
  z.array(z.tuple([ContentId, int().min(1).max(65535)])).max(512),
  z.array(PlanPartRow).max(300),
  z.array(PlanModule).max(64),
  z.array(PlanEdge).max(1200),
  z.array(z.array(z.string().max(256)).max(16)).max(8),
  ContentId.nullable(),
]);
export type PlanBody = z.infer<typeof PlanBody>;

export const Blueprint = z.looseObject({
  id: Uid,
  /** Content hash (assets + parts + modules + edges + drawings), first 16 bytes of SHA-256, hex. */
  hash: z.string().regex(/^[0-9a-f]{32}$/),
  origin: z.discriminatedUnion("kind", [
    z.looseObject({ kind: z.literal("self"), creation: Uid }),
    z.looseObject({ kind: z.literal("import"), importedAtPlayMs: GameMs, from: z.tuple([int().min(0).max(4095), int().min(0).max(4095), int().min(0).max(4095)]).optional() }),
    z.looseObject({ kind: z.literal("builtin"), id: ContentId }),
  ]),
  nameStatus: NameStatus,
  visibility: Visibility,
  publish: Publish,
  /** Whether it contains unsupported parts (known only in its own record; for an imported one, found out when built). */
  draft: z.boolean().optional(),
  /** Number of parts that fall back to a legacy mesh or placeholder (no silent deletion). */
  legacy: count(),
  body: PlanBody,
  favorite: z.boolean().optional(),
  shelf: int().min(0).max(29).optional(),
  savedAtPlayMs: GameMs,
});
export type Blueprint = z.infer<typeof Blueprint>;

/** Drawing Board drawing (docs/14 §3.8): 64x64 palette-indexed, RLE + deflate + base64. */
export const Drawing = z.looseObject({
  id: Uid,
  w: z.literal(64),
  h: z.literal(64),
  data: z.string().max(4096).regex(/^[A-Za-z0-9+/_=-]*$/),
  usedBy: count(),
  createdAtPlayMs: GameMs,
  status: NameStatus,
});
export type Drawing = z.infer<typeof Drawing>;

export const QuarantineEntry = z.looseObject({
  kind: z.string(),
  reason: z.string(),
  at: GameMs,
  raw: z.unknown(),
});
export type QuarantineEntry = z.infer<typeof QuarantineEntry>;

/**
 * NPC state (docs/47 §4.2.12, docs/20 §4). Position, path, target and reservation are not saved;
 * they are computed from the schedule. There is one record (anchor) per resident and visitor definition; each
 * visitor on the island is also a record carrying `visit` and is deleted when its request closes.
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

/** Character colour index: paintable palette cell 0..63 (docs/13 §3.9). */
const CharColor = int().min(0).max(63);
/** Outfit (docs/47 §4.2.3): parts are idTable indices (defIx), colours 1..3 channels per slot. */
export const Outfit = z.looseObject({
  name: z.string().max(24).optional(),
  emblem: Emblem.optional(),
  parts: z.partialRecord(Slot, int().min(0)),
  colors: z.partialRecord(Slot, z.array(CharColor).min(1).max(3)),
  print: z.looseObject({ slot: Slot, drawingId: Uid }).optional(),
});
export type Outfit = z.infer<typeof Outfit>;
/** Outfit slot cap (House L5 10 + Island Club 3; docs/12 §3.3). */
export const OUTFIT_SLOTS_MAX = 13;

/**
 * Character branch (docs/47 §4.2.3). Fields are optional: the first profile gets an empty object, a missing
 * field is read with its default (body: default skin; outfit: empty -> the compiler fills required slots
 * with the default part). `affinities` is shared with the life system: Record<AffinityId, {level, xp}>.
 */
export const Character = z.looseObject({
  body: z.looseObject({ skin: CharColor, proportions: z.literal(0) }).optional(),
  current: Outfit.optional(),
  outfits: z.array(Outfit).max(OUTFIT_SLOTS_MAX).optional(),
  affinities: z.partialRecord(AffinityId, AffinityState).optional(),
  idleSet: z.string().max(32).optional(),
  walkSet: z.string().max(32).optional(),
  emotes: z.array(int().min(0)).optional(),
  pos: z.tuple([U, U, U]).optional(),
  yaw: Deg.optional(),
});
export type Character = z.infer<typeof Character>;

/**
 * Quest state (docs/47 §4.2.11, docs/27 §3.2). Active quests are kept by content ID
 * (a reaction rule may open a quest on any transaction; so it does not grow the ID table), claimed ones are defIx
 * (condition language `quest_done`). `progress` is the goal counters of the current step; `seen` is the keys seen for distinct
 * counting and so that the same object is not counted twice. There are no streaks (K15).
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
  /** Daily "3 suggestions, if you like": tied to the in-game day counter; does not accumulate. */
  daily: z.looseObject({ day: count(), offers: z.array(ContentId).max(3), taken: z.array(ContentId).max(3) }).optional(),
});
export type QuestState = z.infer<typeof QuestState>;
/**
 * Island Notebook state (docs/47 §4.2.11, docs/26 §4). "Is the page complete" is not stored, it is computed
 * from `found`. Fields are optional: an empty branch `{}` is a valid new game. `found` and
 * `pagesClaimed` are idTable indices (sorted); `achievements` achievement index -> claimed tier;
 * `counters` non-"distinct" counters (goal type -> count); `portfolio` holds only creation
 * references (the creation itself is in the `creations` branch).
 */
export const CollectionState = z.looseObject({
  found: z.array(int().min(0)).optional(),
  pagesClaimed: z.array(int().min(0)).optional(),
  achievements: z.record(z.string(), int().min(0).max(3)).optional(),
  counters: CountMap.optional(),
  /** "Distinct" achievement sets (photo subject, outfit slot, behaviour...): type -> seen keys (docs/26 §3.6). */
  seen: z.record(z.string(), z.array(z.string().min(1).max(64)).max(200)).optional(),
  portfolio: z.looseObject({ uids: z.array(Uid), finished: count() }).optional(),
});
export type CollectionState = z.infer<typeof CollectionState>;

/**
 * Pet state (docs/47 §4.2.12, docs/21 §4). One record per species definition: before becoming
 * friends it carries the path counters, afterwards the animal. Counters only increase (no sulking/running
 * away); there is no hunger/happiness field. Position and current behaviour are not saved (computed from the mode).
 * `pathSeq`/`bondSeq`: action counter of the last counted interaction (not the clock, K15).
 */
export const PET_ACTIVE_MAX = 3;
export const PetPathState = z.looseObject({
  step: int().min(0).max(PET_PATH_STEPS),
  progress: z.array(count().max(OBJECTIVE_MAX_COUNT)).max(3),
  seen: z.array(z.array(z.string().min(1).max(64)).max(OBJECTIVE_MAX_COUNT)).max(3).optional(),
});
export type PetPathState = z.infer<typeof PetPathState>;

export const PetState = z.looseObject({
  defIx: int().min(0),
  owned: z.boolean(),
  friendship: PetPathState,
  uid: Uid.optional(),
  source: z.enum(["path", "paid", "reward"]).optional(),
  mode: z.enum(["follow", "roam"]).optional(),
  bond: count(),
  pathSeq: count().optional(),
  bondSeq: count().optional(),
  name: z.looseObject({ text: z.string().optional(), emblem: Emblem, status: NameStatus }).optional(),
  accessories: z.partialRecord(PetSlot, int().min(0)),
  colors: z.array(ColorIx).max(3),
});
export type PetState = z.infer<typeof PetState>;

/**
 * Event state (docs/47 §4.2.11 EventState, docs/28 §4). Instance key `etkinlik@yıl`
 * (the year the window started); an instance that moved to MEMORY is latched, it does not become ACTIVE again
 * even if the clock is turned back, and token conversion is done once. The token balance is in `wallet.currencies` (plan §7.3);
 * chain progress is in the quest branch. Fields are optional: an empty branch `{}` is a valid new game.
 */
export const EventInstance = z.looseObject({
  defIx: int().min(0),
  year: int().min(2000).max(2200),
  state: z.enum(["active", "memory"]),
  /** Shop products bought with tokens in this instance (idTable, sorted). */
  shop: z.array(int().min(0)).max(32),
  /** Temporary objects the event put on the island (token node, temporary decoration); removed at the end. */
  placed: z.array(Uid).max(16).optional(),
  converted: z.boolean(),
  /** Tokens converted to Coins at the end (for the summary card). */
  tokensConverted: count().optional(),
  hidden: z.boolean().optional(),
});
export type EventInstance = z.infer<typeof EventInstance>;

export const EventsState = z.looseObject({
  instances: z.array(EventInstance).max(64).optional(),
  /** Products bought from the Memory Shop (idTable, sorted). */
  memory: z.array(int().min(0)).max(256).optional(),
  /** Weekly creative theme: marked theme keys (one reward per theme). */
  weekly: z.looseObject({ done: z.array(z.string().regex(/^[a-z][a-z0-9_]{1,31}$/)).max(64) }).optional(),
});
export type EventsState = z.infer<typeof EventsState>;

export const SaveRoot = z.looseObject({
  meta: Meta,
  idTable: z.array(ContentId),
  player: Player,
  character: Character,
  inventory: Inventory,
  wallet: Wallet,
  islands: z.array(Island).min(1),
  creations: z.array(Creation).max(1000),
  blueprints: z.array(Blueprint).max(200),
  drawings: z.array(Drawing).max(200),
  palettes: z.array(z.looseObject({ colors: z.array(ColorIx).min(1).max(8) })).max(12),
  buildings: z.array(BuildingState),
  /** World snapshot (docs/47 WorldState, docs/08 §3.12); `anchorMs` = game time at which `meta.clock` was written. */
  world: z.looseObject({
    anchorMs: GameMs.optional(),
    dayPhase: z.enum(["sunrise", "day", "sunset", "night"]).optional(),
    weather: z.enum(["clear", "rain", "snow", "fog"]).optional(),
    actors: Pending.optional(),
  }),
  quests: QuestState,
  collections: CollectionState,
  research: z.looseObject({ done: z.array(int().min(0)) }),
  pets: z.array(PetState).max(64),
  npcs: z.array(NpcState).max(64),
  events: EventsState,
  social: z.looseObject({ friends: Pending, visits: Pending, reactions: Pending, blocked: z.array(z.string()) }),
  purchases: z.array(PurchaseRecord),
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
