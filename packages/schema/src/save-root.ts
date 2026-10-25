import { z } from "zod";
import { AffinityId, OBJECTIVE_MAX_COUNT, PET_PATH_STEPS, PetSlot, Slot, Spatial } from "./content";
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
  /** Cihaz saatinin son görüldüğü an (en büyük değer); saat geri alındı mı anlamak için. */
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

/**
 * Satın alma kaydı (docs/47 §4.2.15): ürün başına tek kayıt. Ham işlem kimliği tutulmaz, özeti
 * tutulur. `price` mağaza fiyatının kuruş (alt birim) cinsinden tamsayısı; aylık sınır defteri için.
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

/**
 * Arazi chunk'ı (docs/47 §4.2.6, docs/17 §4): parsel başına 64 hücre, `i = lz * 8 + lx`.
 * Değer düzeyindeki bozukluk (aralık dışı seviye, bilinmeyen boya) çözücüde varsayılana çekilir.
 */
export const TerrainChunk = z.looseObject({
  px: int().min(-6).max(5),
  pz: int().min(-6).max(5),
  /** Hücre başına 3 bit (seviye + 1), LSB önce paketli: 24 bayt = 32 base64 karakteri. */
  height: z.string().regex(/^[A-Za-z0-9+/]{32}$/),
  /** Hücre başına 1 bayt (taban | üst << 4), (sayı, değer) çiftleriyle RLE + base64. */
  paint: z
    .string()
    .max(172)
    .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
  /** Rampalar: (hücre << 2) | yön (0 K, 1 D, 2 G, 3 B), artan sıralı; yoksa alan yazılmaz. */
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
  /** Ada müziği tercihi (docs/34 §3.3 Müzik Stüdyosu): -1 = doğal seçim. base = temel kalıp 0..5, zone = bölge tınısı 0..7, phase/event = katman açık (1) ya da kapalı (0). */
  audio: z.object({ base: int().min(-1).max(5), zone: int().min(-1).max(7), phase: int().min(0).max(1), event: int().min(0).max(1) }).optional(),
  /** Kilometre taşı projeleri (docs/09 §3.7): tamamlanan adım sayısı ve teslim edilenler (anahtar = içerik kimliği). */
  milestones: z.array(z.looseObject({ key: z.string().min(1).max(16), step: int().min(0).max(8), delivered: CountMap })).max(16).optional(),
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

/** `wall`: kutuya girişin cihaz saati (ms); 7 gün temizliği bununla ölçülür. */
export const TrashEntry = z.looseObject({ uid: Uid, at: GameMs, kind: z.string(), data: z.unknown(), wall: WallMs.optional() });

// --- Yaratım, plan, çizim (docs/47 §4.2.8–4.2.10, docs/14 §3.18, docs/15 §3.8) ---

/** Parça içi kalıcı kimlik (pid): yaratım başına artan, yeniden kullanılmaz; ters komutlar buna bakar. */
const Pid = int().min(1).max(65535);
const ParamKey = z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,15}$/);
const ParamMap = z.record(ParamKey, int());
const Visibility = z.enum(["private", "friends", "public"]);
const Publish = z.looseObject({ pubId: z.string(), at: WallMs }).nullable();

/**
 * Sıkı parça kaydı: [pid, ref, x, y, z, yaw, tilt, sx, sy, sz, c0, c1, c2, group, flags].
 * ref >= 0 idTable (parça tanımı), ref < 0 -(creationId) modül örneği.
 * flags: bit0 kilitli, bit1 gizli, bit2 hareketli, bit3 miras, bit4 yer tutucu.
 */
export const CreationPartTuple = z.tuple([Pid, int(), U, U, U, Deg, Tilt, ScaleQ, ScaleQ, ScaleQ, ColorIx, ColorIx, ColorIx, int().min(0).max(65535), int().min(0).max(255)]);
export type CreationPartTuple = z.infer<typeof CreationPartTuple>;

/** Canlandır davranışı (docs/14 §3.9): defIx = `beh.*` idTable indeksi. */
export const PartBehavior = z.looseObject({ defIx: int().min(0), trigger: z.enum(["always", "tap"]), params: ParamMap });
/**
 * Parametrik desen (docs/14 §3.7): kind 1 çizgi, 2 puan, 3 kareli, 4 dalga; ch uygulandığı renk kanalı;
 * color ikinci renk (palet indeksi); size 1..4 (periyot 2/4/8/16 U); angle x 45 derece. Parça başına en çok 1.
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

/** Soket kenarı (oyuncu niyeti, açıkça saklanır): [pidA, soketA, pidB, soketB], pidA < pidB. */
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
  /** Parça (düğüm) bütçesi: Atölye seviyesi (40/80/80/120/150); açılmış parça bütçesi 4 katı. */
  maxParts: int().min(1).max(300),
  /** Boyut kutusu U (8x8x12 hücre = 128x192x128; Usta İşi 2.0'da büyür). */
  box: z.tuple([int().min(16).max(256), int().min(16).max(320), int().min(16).max(256)]),
  nextPid: int().min(1).max(65536),
  parts: z.array(CreationPartTuple).max(300),
  partExtra: z.record(z.string().regex(/^[1-9][0-9]*$/), PartExtra),
  edges: z.array(SocketEdge),
  /** Türetilmiş destek özeti (yüklemede yeniden hesaplananla karşılaştırılır): pid listeleri, artan. */
  grounded: z.array(Pid),
  unsupported: z.array(Pid),
  floating: z.array(Pid),
  /** Bitirilmiş yaratımın ada uzay tanımı (pişirme girdisinden türetilir; adadaki kopyalar bunu kullanır). */
  space: Spatial.optional(),
  bakedHash: z.string().optional(),
  fromAsset: int().min(0).optional(),
  createdAtPlayMs: GameMs,
});
export type Creation = z.infer<typeof Creation>;

/** Plan gövdesi parça satırı: [varlık | -(modül+1), x, y, z, yaw, tilt, sx, sy, sz, c0, c1, c2, grup, bayrak, ek?]. */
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
/** [parçaA, soketA, parçaB, soketB] (gövdedeki parça sırası). */
export const PlanEdge = z.tuple([int().min(0).max(299), int().min(0).max(31), int().min(0).max(299), int().min(0).max(31)]);
export const PlanModule = z.tuple([z.array(PlanPartRow).max(300), z.array(PlanEdge).max(1200)]);

/**
 * Taşınabilir plan gövdesi (docs/14 §3.18.2): alan adsız konumlu dizi; kodlama kanoniktir
 * (aynı yaratım -> aynı bayt). Kimlikler metindir; plan kendi kendine yeter.
 * [formatVer, contentVer, ad, amblem, varlıklar, parçalar, modüller, kenarlar, çizimler, türediği].
 * Modül i yalnızca kendisinden küçük indeksli modüllere başvurabilir (döngü yapısal olarak imkânsız).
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
  /** İçerik özeti (varlık + parça + modül + kenar + çizim), SHA-256 ilk 16 bayt, hex. */
  hash: z.string().regex(/^[0-9a-f]{32}$/),
  origin: z.discriminatedUnion("kind", [
    z.looseObject({ kind: z.literal("self"), creation: Uid }),
    z.looseObject({ kind: z.literal("import"), importedAtPlayMs: GameMs, from: z.tuple([int().min(0).max(4095), int().min(0).max(4095), int().min(0).max(4095)]).optional() }),
    z.looseObject({ kind: z.literal("builtin"), id: ContentId }),
  ]),
  nameStatus: NameStatus,
  visibility: Visibility,
  publish: Publish,
  /** Desteksiz parça içeriyor mu (yalnızca kendi kaydında bilinir; içe aktarılanda kurulunca anlaşılır). */
  draft: z.boolean().optional(),
  /** Miras mesh veya yer tutucuya düşen parça sayısı (sessiz silme yok). */
  legacy: count(),
  body: PlanBody,
  favorite: z.boolean().optional(),
  shelf: int().min(0).max(29).optional(),
  savedAtPlayMs: GameMs,
});
export type Blueprint = z.infer<typeof Blueprint>;

/** Resim Tahtası çizimi (docs/14 §3.8): 64x64 palet indeksli, RLE + deflate + base64. */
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

/** Karakter renk dizini: boyanabilir palet hücresi 0..63 (docs/13 §3.9). */
const CharColor = int().min(0).max(63);
/** Kıyafet (docs/47 §4.2.3): parçalar idTable indeksi (defIx), renkler yuva başına 1..3 kanal. */
export const Outfit = z.looseObject({
  name: z.string().max(24).optional(),
  emblem: Emblem.optional(),
  parts: z.partialRecord(Slot, int().min(0)),
  colors: z.partialRecord(Slot, z.array(CharColor).min(1).max(3)),
  print: z.looseObject({ slot: Slot, drawingId: Uid }).optional(),
});
export type Outfit = z.infer<typeof Outfit>;
/** Kıyafet yuvası tavanı (Ev L5 10 + Ada Kulübü 3; docs/12 §3.3). */
export const OUTFIT_SLOTS_MAX = 13;

/**
 * Karakter dalı (docs/47 §4.2.3). Alanlar isteğe bağlıdır: ilk profilde boş nesne gelir, eksik
 * alan varsayılanıyla okunur (beden: varsayılan ten; kıyafet: boş -> derleyici zorunlu yuvaları
 * varsayılan parçayla doldurur). `affinities` yaşam sistemiyle ortaktır: Record<AffinityId, {level, xp}>.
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
/**
 * Ada Defteri durumu (docs/47 §4.2.11, docs/26 §4). "Sayfa tamam mı" saklanmaz, `found`tan
 * hesaplanır. Alanlar isteğe bağlıdır: boş dal `{}` geçerli yeni oyundur. `found` ve
 * `pagesClaimed` idTable indeksleri (sıralı); `achievements` başarım indeksi -> alınmış kademe;
 * `counters` "farklı" olmayan sayaçlar (hedef türü -> adet); `portfolio` yalnızca yaratım
 * başvurusu tutar (yaratımın kendisi `creations` dalında).
 */
export const CollectionState = z.looseObject({
  found: z.array(int().min(0)).optional(),
  pagesClaimed: z.array(int().min(0)).optional(),
  achievements: z.record(z.string(), int().min(0).max(3)).optional(),
  counters: CountMap.optional(),
  /** "Farklı" başarım kümeleri (fotoğraf konusu, kıyafet yuvası, davranış...): tür -> görülen anahtarlar (docs/26 §3.6). */
  seen: z.record(z.string(), z.array(z.string().min(1).max(64)).max(200)).optional(),
  portfolio: z.looseObject({ uids: z.array(Uid), finished: count() }).optional(),
});
export type CollectionState = z.infer<typeof CollectionState>;

/**
 * Evcil hayvan durumu (docs/47 §4.2.12, docs/21 §4). Tür tanımı başına bir kayıt: dost
 * olunmadan önce yol sayaçlarını, sonra hayvanı taşır. Sayaçlar yalnız artar (küsme/kaçma
 * yok); açlık/mutluluk alanı yoktur. Konum ve anlık davranış kaydedilmez (kipten hesaplanır).
 * `pathSeq`/`bondSeq`: son sayılan etkileşimin eylem sayacı (saat değil, K15).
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
 * Etkinlik durumu (docs/47 §4.2.11 EventState, docs/28 §4). Örnek anahtarı `etkinlik@yıl`
 * (pencerenin başladığı yıl); ANI'ya geçen örnek mandallıdır, saat geri alınsa da yeniden ETKİN
 * olmaz ve jeton çevrimi bir kez yapılır. Jeton bakiyesi `wallet.currencies`'tedir (plan §7.3);
 * zincir ilerlemesi görev dalındadır. Alanlar isteğe bağlıdır: boş dal `{}` geçerli yeni oyundur.
 */
export const EventInstance = z.looseObject({
  defIx: int().min(0),
  year: int().min(2000).max(2200),
  state: z.enum(["active", "memory"]),
  /** Bu örnekte jetonla alınan dükkân ürünleri (idTable, sıralı). */
  shop: z.array(int().min(0)).max(32),
  /** Etkinliğin adaya koyduğu geçici nesneler (jeton noktası, geçici süs); bitişte kalkar. */
  placed: z.array(Uid).max(16).optional(),
  converted: z.boolean(),
  /** Bitişte Sikke'ye çevrilen jeton (özet kartı için). */
  tokensConverted: count().optional(),
  hidden: z.boolean().optional(),
});
export type EventInstance = z.infer<typeof EventInstance>;

export const EventsState = z.looseObject({
  instances: z.array(EventInstance).max(64).optional(),
  /** Anı Dükkânı'ndan alınan ürünler (idTable, sıralı). */
  memory: z.array(int().min(0)).max(256).optional(),
  /** Haftalık yaratıcı tema: işaretlenen tema anahtarları (tema başına bir ödül). */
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
  /** Dünya anlık durumu (docs/47 WorldState, docs/08 §3.12); `anchorMs` = `meta.clock`'un yazıldığı oyun saati. */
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
