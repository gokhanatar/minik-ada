import { z } from "zod";
import { ContentId } from "./ids";
import { ColorIx, count, Deg, int, U, Vec3U } from "./units";

/**
 * Content models (docs/47 §3.3–3.6, §4.1). Read-only; `pnpm content:build` validates.
 * Phase 2 scope: common fields, condition language, cost/reward, space definition, Item, Decoration,
 * Building, Recipe, Resource, Currency. Other models are added in their phase.
 */

const LocKey = z.string().regex(/^[a-z0-9_.]+$/);
const Tag = z.string().regex(/^[a-z][a-z0-9_]*$/);

export const AffinityId = z.enum(["curious", "creative", "sporty", "musical", "explorer", "collector", "builder", "foodie", "scientist", "artist"]);

export const Size3U = z.tuple([U.min(1), U.min(1), U.min(1)]);
export const Aabb = z.object({ min: Vec3U, size: Size3U });
export const Obb = z.object({ c: Vec3U, half: Size3U, yaw: Deg });
export const Box = z.union([Aabb, Obb]);

const RemapTransform = z.object({
  offset: Vec3U.optional(),
  yawAdd: Deg.optional(),
  scaleQ: z.tuple([int(), int(), int()]).optional(),
  colorMap: z.array(ColorIx).optional(),
});

/** Condition: pure predicate on state (docs/47 §3.4). Depth <= 3, children 1..8. */
export type Condition =
  | { type: "all"; of: Condition[] }
  | { type: "any"; of: Condition[] }
  | { type: "not"; of: Condition }
  | { type: "as_gte"; value: number }
  | { type: "building"; id: string; level?: number; spec?: string }
  | { type: "research"; id: string }
  | { type: "recipe_owned"; id: string }
  | { type: "quest_done"; id: string }
  | { type: "collection_page"; id: string; page: number }
  | { type: "affinity_gte"; affinity: z.infer<typeof AffinityId>; value: number }
  | { type: "parcels_gte"; value: number }
  /** Progress score: Effort Points total + CP / 5 (docs/24 §3.12 intermediate unlocks). */
  | { type: "progress_gte"; value: number }
  | { type: "placed"; tag?: string; id?: string; count: number; zoneTag?: string; skipBuildings?: boolean; skipGather?: boolean }
  | { type: "creations_gte"; value: number; minParts?: number }
  | { type: "pet_owned"; id: string }
  | { type: "entitlement"; id: string }
  | { type: "flag"; key: string }
  | { type: "day_phase"; phase: "sunrise" | "day" | "sunset" | "night" }
  | { type: "weather"; kind: "clear" | "rain" | "snow" | "fog" }
  | { type: "season"; season: "spring" | "summer" | "autumn" | "winter" }
  | { type: "event_active"; id: string; memory?: boolean };

export const Condition: z.ZodType<Condition> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.object({ type: z.literal("all"), of: z.array(Condition).min(1).max(8) }),
    z.object({ type: z.literal("any"), of: z.array(Condition).min(1).max(8) }),
    z.object({ type: z.literal("not"), of: Condition }),
    z.object({ type: z.literal("as_gte"), value: int().min(1).max(40) }),
    z.object({ type: z.literal("building"), id: ContentId, level: int().min(1).max(7).optional(), spec: z.string().optional() }),
    z.object({ type: z.literal("research"), id: ContentId }),
    z.object({ type: z.literal("recipe_owned"), id: ContentId }),
    z.object({ type: z.literal("quest_done"), id: ContentId }),
    z.object({ type: z.literal("collection_page"), id: ContentId, page: int().min(0) }),
    z.object({ type: z.literal("affinity_gte"), affinity: AffinityId, value: int().min(1).max(10) }),
    z.object({ type: z.literal("parcels_gte"), value: int().min(1) }),
    z.object({ type: z.literal("progress_gte"), value: int().min(1) }),
    z.object({ type: z.literal("placed"), tag: Tag.optional(), id: ContentId.optional(), count: int().min(1), zoneTag: Tag.optional(), skipBuildings: z.boolean().optional(), skipGather: z.boolean().optional() }),
    z.object({ type: z.literal("creations_gte"), value: int().min(1), minParts: int().min(1).optional() }),
    z.object({ type: z.literal("pet_owned"), id: ContentId }),
    z.object({ type: z.literal("entitlement"), id: ContentId }),
    z.object({ type: z.literal("flag"), key: z.string() }),
    z.object({ type: z.literal("day_phase"), phase: z.enum(["sunrise", "day", "sunset", "night"]) }),
    z.object({ type: z.literal("weather"), kind: z.enum(["clear", "rain", "snow", "fog"]) }),
    z.object({ type: z.literal("season"), season: z.enum(["spring", "summer", "autumn", "winter"]) }),
    /** `memory: true`: the event is in ACTIVE or MEMORY (ended) state; this is how the memory chain opens (docs/28 §3.3-4). */
    z.object({ type: z.literal("event_active"), id: ContentId, memory: z.boolean().optional() }),
  ]),
) as z.ZodType<Condition>;

export const ContentBase = z.object({
  id: ContentId,
  ver: int().min(1),
  since: z.string().regex(/^\d+\.\d+\.\d+$/),
  pack: z.string().regex(/^[a-z][a-z0-9_]*$/),
  tags: z.array(Tag).min(1).max(16),
  nameKey: LocKey,
  descKey: LocKey.optional(),
  unlock: Condition.optional(),
  origin: z.enum(["base", "research", "quest", "event", "collection", "paid"]),
  deprecated: z.boolean().optional(),
  remapTo: z.object({ id: ContentId, transform: RemapTransform.optional() }).optional(),
  legacyMesh: z.boolean().optional(),
});

const Amount = z.object({ id: ContentId, n: count().min(1) });
export const Cost = z.object({ currencies: z.array(Amount).optional(), materials: z.array(Amount).optional() });
export type Cost = z.infer<typeof Cost>;

export const Reward = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("currency"), id: ContentId, n: count().min(1) }),
  z.object({ kind: z.literal("material"), id: ContentId, n: count().min(1) }),
  z.object({ kind: z.literal("recipe"), id: ContentId }),
  z.object({ kind: z.literal("item"), id: ContentId }),
  z.object({ kind: z.literal("cpart"), id: ContentId }),
  z.object({ kind: z.literal("pet"), id: ContentId }),
  z.object({ kind: z.literal("cp"), n: count().min(1) }),
  z.object({ kind: z.literal("affinity_xp"), affinity: AffinityId, n: count().min(1) }),
  z.object({ kind: z.literal("emblem"), id: ContentId }),
  z.object({ kind: z.literal("card"), id: ContentId }),
]);
export type Reward = z.infer<typeof Reward>;

/** docs/15 §3.7.2 types; `post` (= peg) and `hinge` (Animate open/close hinge) stay as legacy names. */
export const SocketType = z.enum(["flat", "edge", "peg", "hole", "rail", "frame", "insert", "ridge", "eave", "hang", "hook", "axle", "hub", "magic", "post", "hinge"]);
const Unit3 = z.tuple([int().min(-1).max(1), int().min(-1).max(1), int().min(-1).max(1)]);
export const Socket = z.object({ id: z.string().min(1), type: SocketType, pos: Vec3U, normal: Unit3, gender: z.enum(["plug", "hole", "flat"]).optional() });
export const InteractionPoint = z.object({
  id: z.string().min(1),
  kind: z.enum(["sit", "use", "sleep", "read", "eat", "play", "look", "stand"]),
  pos: Vec3U,
  yaw: Deg,
  animKey: z.string(),
  for: z.array(z.enum(["player", "npc", "pet"])).min(1),
});

export const OverlapClass = z.enum(["building", "solid", "linear", "deco", "small", "plant", "flat", "hanging", "fx", "structure", "ghost"]);
export type OverlapClass = z.infer<typeof OverlapClass>;

export const Spatial = z.object({
  footprint: z.object({
    w: int().min(1).max(16),
    d: int().min(1).max(16),
    mask: z.array(z.string().regex(/^[01]+$/)).optional(),
    /** Smallest corner of the grid relative to the pivot (U); if absent the footprint is centred on the pivot. */
    origin: z.tuple([U, U]).optional(),
  }),
  collision: z.array(Box).min(1).max(4),
  visualBounds: Aabb,
  height: U.min(1),
  placementRule: z.enum(["ground", "surface", "wall", "water", "ceiling", "free"]),
  layer: int().min(0).max(3),
  rotation: z.object({ step: z.union([z.literal(90), z.literal(45), z.literal(15), z.literal(1)]), axes: z.enum(["yaw", "yaw+tilt"]) }),
  scaleClass: z.enum(["FREE", "LIMITED", "FIXED"]),
  overlapClass: OverlapClass,
  selfSupported: z.boolean().optional(),
  sockets: z.array(Socket).max(24).optional(),
  interactionPoints: z.array(InteractionPoint).max(8).optional(),
  surfaces: z.array(Aabb).optional(),
  door: z.object({ pos: Vec3U, yaw: Deg }).optional(),
  light: z.object({ color: ColorIx, radiusU: U.min(1), nightOnly: z.boolean() }).optional(),
  cost: int().min(1).max(200),
});
export type Spatial = z.infer<typeof Spatial>;

const Geo = z.object({ recipe: z.string().regex(/^[a-z][a-z0-9_.]*$/), params: z.record(z.string(), int()).optional() });

const Handle = z.object({
  id: z.string(),
  kind: z.enum(["length", "width", "height", "bend", "taper", "round", "pitch", "span", "steps"]),
  min: int(),
  max: int(),
  step: int().min(1),
  default: int(),
});

const Material = z.enum(["wood", "stone", "metal", "fabric", "glass", "clay", "plant", "paper"]);

/**
 * Resource node (docs/23 §3.3): an object that gives materials when tapped. `regen` = Effort Points
 * cost of 1 charge (docs/24 §3.8 `T[r]`); refills with play, not with the clock (K15).
 */
export const Gather = z.object({ res: ContentId, yield: int().min(1).max(10), max: int().min(1).max(20), regen: int().min(1).max(100) });
export type Gather = z.infer<typeof Gather>;

const ItemFields = {
  category: Tag,
  family: Tag.optional(),
  geo: Geo.optional(),
  spatial: Spatial.optional(),
  free: z.boolean().optional(),
  recipe: ContentId.optional(),
  colorChannels: int().min(0).max(3),
  defaultColors: z.array(ColorIx).max(3),
  /** Variant family: this definition is an option of the `variantOf` definition (under one tile in the catalogue, family ID in the collection). */
  variantOf: ContentId.optional(),
  /** Tone columns the mesh was actually baked with; if the variant is coloured it differs from `defaultColors` (recolouring starts from this column). */
  bakedColors: z.array(ColorIx).max(3).optional(),
  patternSlots: int().min(0).max(1).optional(),
  handles: z.array(Handle).max(6).optional(),
  behaviors: z.array(ContentId).optional(),
  openable: z.boolean().optional(),
  sourceBlueprint: z.string().optional(),
  /**
   * "Open and modify" source plan (docs/14 §3.11): portable plan body (`PlanBody`, save-root.ts);
   * loose here to avoid a circular import, the format is validated by `validate.ts` (V-P12) and `creation.fromPlan`.
   * Built from structure parts, <= 40 parts, no modules; requires `openable: true`.
   */
  sourcePlan: z.array(z.unknown()).length(10).optional(),
  material: Material,
  sizeClass: z.enum(["small", "medium", "large"]),
};

export const Item = ContentBase.extend({ kind: z.enum(["part", "token"]), ...ItemFields });
export type Item = z.infer<typeof Item>;

export const Decoration = ContentBase.extend({
  kind: z.literal("decoration"),
  ...ItemFields,
  spatial: Spatial,
  recipe: ContentId,
  cpValue: int().min(0).max(100),
  theme: z.array(Tag).optional(),
  linear: z.object({ kind: z.enum(["fence", "wall", "path", "hedge"]), autoCorner: z.boolean(), pieceLenU: U.min(1) }).optional(),
  /** Non-linear arrayable decor for array mode (line-drag): flower row, spaced lamps. */
  line: z.object({ spacingU: U.min(1).max(256) }).optional(),
  brush: z.object({ density: int().min(1), jitterU: U.min(0) }).optional(),
  seasonal: z.array(z.enum(["spring", "summer", "autumn", "winter"])).optional(),
  ambient: z.object({ animKey: z.string(), soundKey: z.string().optional() }).optional(),
  gather: Gather.optional(),
});
export type Decoration = z.infer<typeof Decoration>;

export const Unlock = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("action"), key: z.string() }),
  z.object({ kind: z.literal("recipe"), id: ContentId }),
  z.object({ kind: z.literal("tool"), key: z.string() }),
  z.object({ kind: z.literal("family"), key: z.string() }),
  z.object({ kind: z.literal("item"), id: ContentId }),
  z.object({ kind: z.literal("feature"), key: z.string() }),
]);

export const BuildingLevel = z.object({
  level: int().min(1).max(7),
  geo: Geo,
  spatial: Spatial,
  cost: Cost,
  requires: Condition.optional(),
  unlocks: z.array(Unlock).min(1),
  capacity: z.record(z.string(), int()).optional(),
  cpValue: int().min(0),
  needsSpec: z.boolean().optional(),
  /** The building's resource nodes (docs/23 §3.3): slot count per type. */
  gather: z.array(Gather.extend({ slots: int().min(1).max(16) })).max(6).optional(),
});

export const Building = ContentBase.extend({
  domain: z.enum(["home", "nature", "knowledge", "art", "motion", "community"]),
  role: z.string(),
  maxCount: z.literal(1),
  levels: z.array(BuildingLevel).min(1).max(7),
  specializations: z
    .array(z.object({ key: z.string(), nameKey: LocKey, geoParams: z.record(z.string(), int()), recipes: z.array(ContentId), families: z.array(z.string()).optional(), switchCost: Cost }))
    .optional(),
  skins: z.array(ContentId).optional(),
  resident: ContentId.optional(),
  affinity: AffinityId.optional(),
});
export type Building = z.infer<typeof Building>;

export const Recipe = ContentBase.extend({
  station: z.union([ContentId, z.literal("none")]),
  stationLevel: int().min(1).max(7).optional(),
  spec: z.string().optional(),
  inputs: z.array(Amount).max(4),
  coin: count().optional(),
  inspire: count().optional(),
  output: z.object({ kind: z.enum(["placeable", "cpart", "resource"]), id: ContentId, n: count().min(1) }),
  consume: z.enum(["per_copy", "once"]),
  refund: z.literal(100),
});
export type Recipe = z.infer<typeof Recipe>;

export const Resource = ContentBase.extend({
  class: z.enum(["raw", "processed"]),
  /** Storehouse L0..L5 cap (docs/24 §3.9 authoritative table; not linear). */
  caps: z.array(count()).length(6),
  sellCoin: count(),
  buyCoin: count().optional(),
  buyLimitPerCycle: count().optional(),
  nodes: z.array(z.string()).optional(),
  geo: Geo,
});
export type Resource = z.infer<typeof Resource>;

export const Currency = ContentBase.extend({
  role: z.enum(["soft", "unlock", "premium", "event"]),
  cap: z.object({ base: count(), byBuildingLevel: z.object({ building: ContentId, caps: z.array(count()) }).optional() }).optional(),
  module: z.literal("wallet"),
  purchasable: z.boolean(),
  expiresWithEvent: ContentId.optional(),
  convertOnExpire: z.object({ to: ContentId, rateNum: int().min(1), rateDen: int().min(1) }).optional(),
  hudVisible: z.enum(["always", "shop_only", "event_only"]),
});
export type Currency = z.infer<typeof Currency>;

/** Single-goal counter cap (docs/47 §8; grind ban, plan §3.10). */
export const OBJECTIVE_MAX_COUNT = 30;

export const ObjectiveType = z.enum([
  "place", "remove_to_storage", "craft", "gather", "build", "upgrade",
  "unlock_parcel", "research", "creation_finish", "creation_place", "blueprint_save",
  "blueprint_build", "photo_take", "share_card", "outfit_change", "activity_do",
  "npc_request_done", "pet_interact", "discovery_find", "paint_terrain", "zone_label",
  "drawing_make", "behavior_attach", "visit_island", "sell", "spend", "earn", "minigame_play",
]);

/** Event-counting goal (docs/47 §3.4). `state` = current state on the island, `event` = actions after it is offered. */
export const Objective = z.object({
  type: ObjectiveType,
  count: int().min(1).max(OBJECTIVE_MAX_COUNT),
  mode: z.enum(["event", "state"]).default("event"),
  id: ContentId.optional(),
  tag: Tag.optional(),
  where: Condition.optional(),
  distinct: z.boolean().optional(),
});
export type Objective = z.infer<typeof Objective>;

export const Quest = ContentBase.extend({
  kind: z.enum(["tutorial", "story", "building", "collection", "explore", "craft", "social", "creative", "season", "daily"]),
  giver: ContentId.optional(),
  steps: z
    .array(z.object({ id: z.string().min(1), objectives: z.array(Objective).min(1).max(4), rewards: z.array(Reward).optional(), hint: z.object({ camTarget: z.string().optional(), ghostKey: z.string().optional() }).optional() }))
    .min(1)
    .max(5),
  onStart: z.array(Reward).optional(),
  rewards: z.array(Reward),
  repeat: z.enum(["once", "pool"]),
  optional: z.literal(true),
  /** Tutorial: skippable, the reward is still given when skipped (docs/27 §3.8). */
  skippable: z.boolean().optional(),
  priority: int().min(0).max(100),
  picture: z.object({ target: z.string(), rewardIcon: z.string() }),
});
export type Quest = z.infer<typeof Quest>;

/**
 * NPC (docs/47 §4.1.12, docs/20). Appearance is seed + palette index until the character
 * part system (docs/13) arrives. The schedule is the 8-slice weighted target table in docs/20 §3.3.
 * Request and story steps are pictorial: `picture` is the render of the requested thing, `pictogram` the condition picture;
 * text is only a secondary label key (K18).
 */
export const NpcWant = z.enum(["sit", "use", "sleep", "read", "eat", "play", "look", "stand", "own_building", "view_water", "wander"]);
export const NpcPictogram = z.enum(["water", "home", "npc", "hand", "together", "camera", "sparkle", "flower", "note"]);
const NpcNear = z.object({ kind: z.enum(["shore", "home"]), within: int().min(1).max(8) });

export const NpcRequest = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9_]{1,31}$/),
    picture: ContentId,
    pictogram: NpcPictogram.optional(),
    objectives: z.array(Objective).max(3),
    give: z.array(Amount).max(3).optional(),
    near: NpcNear.optional(),
    weight: int().min(1).max(100),
    /** Coins multiplier in percent (docs/20 §3.5: 0.8–1.5). */
    coinMul: int().min(80).max(150).optional(),
    minAs: int().min(1).max(40).optional(),
    rewards: z.array(Reward).max(3).optional(),
    labelKey: LocKey,
  })
  .refine((r) => r.objectives.length > 0 || (r.give?.length ?? 0) > 0, { message: "istek en az bir hedef ya da verme ister" });
export type NpcRequest = z.infer<typeof NpcRequest>;

export const NpcStoryStep = z.object({
  quest: ContentId.optional(),
  gate: z.object({
    friendship: count().optional(),
    homeLevel: int().min(1).max(7).optional(),
    requests: count().optional(),
    condition: Condition.optional(),
  }),
  objectives: z.array(Objective).max(3).optional(),
  give: z.array(Amount).max(3).optional(),
  near: NpcNear.optional(),
  picture: ContentId,
  pictogram: NpcPictogram.optional(),
  rewards: z.array(Reward).max(4),
  labelKey: LocKey,
});
export type NpcStoryStep = z.infer<typeof NpcStoryStep>;

export const Npc = ContentBase.extend({
  role: z.enum(["visitor", "merchant", "master", "artist", "scientist", "musician", "explorer", "child", "guest"]),
  kind: z.enum(["resident", "visitor"]),
  appearance: z.object({
    appearanceSeed: int().min(0).max(2 ** 32 - 1),
    palette: z.array(ColorIx).min(1).max(8),
    scale: int().min(50).max(120).optional(),
  }),
  home: ContentId.optional(),
  schedule: z
    .array(z.object({ slot: int().min(0).max(7), targets: z.array(z.object({ want: NpcWant, tag: Tag.optional(), w: int().min(1).max(10) })).min(1).max(6) }))
    .min(1)
    .max(8),
  requests: z.array(NpcRequest).max(24).optional(),
  recipePool: z.array(ContentId).max(12).optional(),
  story: z.array(NpcStoryStep).length(5).optional(),
  keepsake: ContentId.optional(),
  voice: z.string().regex(/^[a-z][a-z0-9_.]*$/),
  arrival: z.enum(["boat", "walk", "balloon"]),
}).superRefine((n, ctx) => {
  if (n.kind === "resident" && !n.home) ctx.addIssue({ code: "custom", message: "sakin bir binaya bağlıdır (home)" });
  if (n.kind === "visitor" && n.story) ctx.addIssue({ code: "custom", message: "ziyaretçinin öyküsü olmaz" });
  const slots = n.schedule.map((s) => s.slot);
  if (new Set(slots).size !== slots.length) ctx.addIssue({ code: "custom", message: "program dilimi iki kez tanımlı" });
  const ids = (n.requests ?? []).map((r) => r.id);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "istek kimliği iki kez tanımlı" });
});
export type Npc = z.infer<typeof Npc>;

/** Library research node (docs/47 §4.1.8, docs/65). Cost is Inspiration only. */
export const ResearchBranch = z.enum(["yapi", "editor", "renk", "arazi", "doga", "yasam"]);
export const Research = ContentBase.extend({
  branch: ResearchBranch,
  tier: int().min(1).max(7),
  /** Side node (docs/65 §3.3 "Y"): not the spine, never a prerequisite of anything. */
  side: z.boolean().optional(),
  requires: z.array(ContentId).max(4),
  minAs: int().min(1).max(40),
  cost: z.object({ inspire: count().min(1) }),
  unlocks: z.array(Unlock).min(1),
  editorTier: z.enum(["easy", "free", "master"]).optional(),
});
export type Research = z.infer<typeof Research>;

/** Character part slot (docs/47 §4.1.4; 19 slots). */
export const Slot = z.enum(["hair", "beard", "brow", "eyes", "face", "skin", "top", "jacket", "bottom", "shoes", "hat", "glasses", "earring", "necklace", "wrist", "bag", "mask", "back", "effect"]);
export type Slot = z.infer<typeof Slot>;
export const AnchorFrame = z.enum(["headTop", "forehead", "noseBridge", "ear_l", "ear_r", "neck", "shoulder_l", "shoulder_r", "back", "waist", "wrist_l", "wrist_r", "hand_l", "hand_r", "foot_l", "foot_r"]);
const CPartParams = z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/), int());
const SLOT_LAYER: Record<Slot, number> = { skin: 0, eyes: 0, brow: 0, face: 0, beard: 1, top: 2, bottom: 2, shoes: 2, jacket: 4, hair: 6, hat: 6, glasses: 6, earring: 6, necklace: 6, wrist: 6, bag: 6, mask: 6, back: 6, effect: 6 };
const SLOT_FIT: Partial<Record<Slot, "shell" | "anchor" | "volume">> = { top: "shell", bottom: "shell", shoes: "shell", jacket: "shell", hair: "volume", beard: "volume", hat: "anchor", glasses: "anchor", earring: "anchor", necklace: "anchor", wrist: "anchor", bag: "anchor", mask: "anchor", back: "anchor", effect: "anchor" };
/** Character part (docs/47 §4.1.4, docs/13 §4). Recipe parameters generated from the size table. */
export const CharacterPart = ContentBase.extend({
  slot: Slot,
  layer: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(4), z.literal(6)]),
  covers: int().min(0).max(2 ** 32 - 1),
  needs: int().min(0).max(2 ** 32 - 1),
  occupies: int().min(0).max(2 ** 32 - 1).optional(),
  hidesSlots: z.array(Slot).max(8),
  compressSlots: z.array(Slot).max(8).optional(),
  fit: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("shell"), cut: CPartParams }),
    z.object({ kind: z.literal("anchor"), frames: z.array(AnchorFrame).min(1).max(4), contact: z.string().regex(/^[a-z_]+$/), params: CPartParams.optional() }),
    z.object({ kind: z.literal("volume"), recipe: z.string().regex(/^[a-z][a-z0-9_.]*$/), params: CPartParams.optional() }),
  ]),
  rigid: z.boolean().optional(),
  colorChannels: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  defaultColors: z.array(int().min(0).max(63)).min(1).max(3),
  printSlot: z.boolean().optional(),
  rigVersion: int().min(1),
  for: z.array(z.enum(["player", "npc"])).min(1),
  recipe: ContentId.optional(),
}).superRefine((d, ctx) => {
  if (d.defaultColors.length !== d.colorChannels) ctx.addIssue({ code: "custom", message: "defaultColors uzunluğu colorChannels'a eşit olmalı" });
  if (SLOT_LAYER[d.slot] !== d.layer) ctx.addIssue({ code: "custom", message: `katman yuvaya uymuyor (${d.slot} -> ${SLOT_LAYER[d.slot]})` });
  const fit = SLOT_FIT[d.slot];
  if (fit && fit !== d.fit.kind) ctx.addIssue({ code: "custom", message: `fit.kind yuvaya uymuyor (${d.slot} -> ${fit})` });
  if (d.hidesSlots.includes(d.slot)) ctx.addIssue({ code: "custom", message: "parça kendi yuvasını gizleyemez" });
  if (!d.id.startsWith(`cpart.${d.slot}.`)) ctx.addIssue({ code: "custom", message: "kimlik cpart.<yuva>.<ad>_nn biçiminde olmalı" });
});
export type CharacterPart = z.infer<typeof CharacterPart>;
/**
 * Island Notebook page (docs/26 §3.4, §4). docs/47 §4.1.13 foresees many pages per definition; here,
 * as in docs/26, definition = page (`col.<kategori>.<isim>_nn`): new content is not added to an
 * existing page, it opens a new page with a new ID (§3.8). A page that is not `frozen` is a draft: since its
 * entries may change it cannot carry a reward and cannot be claimed (validator V-K04).
 */
export const CollectionKind = z.enum([
  "furniture", "decor", "clothing", "hair", "pet", "building", "material", "theme",
  "music", "discovery", "sea", "seed", "recipe", "card", "creation", "pack",
]);
export type CollectionKind = z.infer<typeof CollectionKind>;
/** Maximum stickers per page (docs/26 §3.1). */
export const COLLECTION_PAGE_MAX = 24;

export const Collection = ContentBase.extend({
  kind: CollectionKind,
  entries: z
    .array(z.object({ ref: ContentId, hint: z.object({ icons: z.array(z.string().regex(/^[a-z][a-z0-9_.]*$/)).min(1).max(3) }).optional() }))
    .max(COLLECTION_PAGE_MAX),
  rewards: z.array(Reward).max(4),
  frozen: z.boolean(),
  /** Creations portfolio: entries come from player state, no reward (docs/26 §3.5). */
  dynamic: z.literal("player_creations").optional(),
});
export type Collection = z.infer<typeof Collection>;

/** Achievement counter threshold cap (highest threshold in the docs/26 §3.6 table; daily 30 days, A11). */
export const ACHIEVEMENT_AT_MAX = 60;

/** Achievement family (docs/26 §3.6): 3 tiers, Pearls only; the counter is a goal type (docs/47 §3.4). */
export const Achievement = ContentBase.extend({
  counter: z.object({ type: ObjectiveType, distinct: z.boolean(), tag: Tag.optional() }),
  tiers: z.array(z.object({ at: int().min(1).max(ACHIEVEMENT_AT_MAX), inci: count().min(1).max(5) })).length(3),
});
export type Achievement = z.infer<typeof Achievement>;

/**
 * Store product (docs/47 §4.1.15, docs/25 §3.3, §4). In 1.0 only non-consumable products; the product
 * ID is the same in both stores and equals the definition ID. The schema has no reward type that gives
 * Coins/materials/Inspiration/CP/Pearls (money does not buy progress, docs/25 §1). Price is not embedded in code/content:
 * only the tier; the screen shows the store's local price.
 */
export const PRICE_TIERS = ["K1", "K2", "K3", "K4", "K5", "K6", "K7"] as const;
export const PurchaseGrant = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("recipe"), id: ContentId }),
  z.object({ kind: z.literal("item"), id: ContentId }),
  z.object({ kind: z.literal("cpart"), id: ContentId }),
  z.object({ kind: z.literal("emblem"), id: ContentId }),
  z.object({ kind: z.literal("card"), id: ContentId }),
  z.object({ kind: z.literal("skin"), id: ContentId }),
]);
export type PurchaseGrant = z.infer<typeof PurchaseGrant>;
export const Purchase = ContentBase.extend({
  productId: ContentId,
  type: z.literal("non_consumable"),
  section: z.enum(["cosmetic", "decor", "outfit", "skin", "creator", "bundle"]),
  /** Full content list; shown as is on the store page. Fills as content is produced. */
  grants: z.array(PurchaseGrant).max(40),
  /** Gift copies per object in decor/part packs (docs/25 §3.3-3). */
  giftCopies: int().min(0).max(2),
  oneTime: z.boolean().optional(),
  priceTier: z.enum(PRICE_TIERS),
  parentGate: z.literal(true),
  familyShareable: z.boolean(),
  /** Refund: what is placed/worn stays in place, no new copy can be produced (docs/25 §3.8). */
  refundPolicy: z.literal("keep_placed"),
});
export type Purchase = z.infer<typeof Purchase>;

/**
 * Pet species (docs/47 §4.1.11, docs/21). No gambling: every animal comes through a friendship path
 * visible from start to end; steps are total-counter goals ("in a row" cannot be expressed, K15).
 * If `paid` is set the animal has a direct price and no path (the friend arrives when bought).
 * There is deliberately no care/hunger/happiness field.
 */
export const PET_SLOTS = ["neck", "head", "back"] as const;
export const PetSlot = z.enum(PET_SLOTS);
export type PetSlot = z.infer<typeof PetSlot>;
/** Number of path stages (Trace, Approach, Friend; docs/21 §3.2). */
export const PET_PATH_STEPS = 3;

export const Pet = ContentBase.extend({
  species: Tag,
  /** Species body proxy and frame set (docs/21 §3.6); rendering is in the character system. */
  proxy: z.string().regex(/^[a-z][a-z0-9_]*$/),
  friendship: z.object({
    steps: z.array(z.object({ objectives: z.array(Objective).min(1).max(3), picture: ContentId })).max(PET_PATH_STEPS),
  }),
  paid: ContentId.optional(),
  /** Movement: speed in tenths of a cell/s (cat 14 = 1.4 cells/s). */
  move: z.object({ mode: z.enum(["walk", "fly", "swim"]), speed: int().min(1).max(40) }),
  /** Point-of-interest tags (decor tag or `pet` interaction point type). */
  interests: z.array(Tag).min(1).max(8),
  behaviors: z.array(z.enum(["follow", "sleep", "play", "sit", "explore"])).min(1).max(5),
  accessorySlots: z.array(PetSlot).max(PET_SLOTS.length),
  colorChannels: int().min(1).max(3),
  defaultColors: z.array(ColorIx).min(1).max(3),
}).superRefine((p, ctx) => {
  const steps = p.friendship.steps.length;
  if (p.paid && steps > 0) ctx.addIssue({ code: "custom", message: "ücretli hayvanın dostluk yolu olmaz" });
  if (!p.paid && steps !== PET_PATH_STEPS) ctx.addIssue({ code: "custom", message: `dostluk yolu ${PET_PATH_STEPS} aşamalıdır` });
  if (new Set(p.accessorySlots).size !== p.accessorySlots.length) ctx.addIssue({ code: "custom", message: "kozmetik yuvası iki kez" });
});
export type Pet = z.infer<typeof Pet>;

/**
 * Event pack (docs/47 §4.1.10, docs/28 §3.2). The code knows no event names; everything is read from
 * this record. The window is the device's local calendar date (the only real-clock field, K15 exception): start
 * month/day + day count, both ends included, may span a year change. There are no duration/countdown/streak fields.
 * `creative_week` (weekly creative theme) is not a pack but an embedded list: only `weeklyThemes`.
 * The token -> Coins rate is in the token's `Currency.convertOnExpire` field (`r5(oran * g(AS))`).
 */
export const EVENT_TEMPLATES = ["season", "festival", "creative_week"] as const;
const AssetKey = z.string().regex(/^[a-z][a-z0-9_.]*$/);
const Rate = z.object({ rateNum: int().min(1).max(100), rateDen: int().min(1).max(100) });
export const EventWindow = z.object({
  startMonth: int().min(1).max(12),
  startDay: int().min(1).max(31),
  days: int().min(1).max(366),
  repeatYearly: z.literal(true),
  /** In the southern hemisphere the window shifts by 6 months (docs/47 §8 item 10). */
  hemisphereFlip: z.boolean().optional(),
});
export type EventWindow = z.infer<typeof EventWindow>;

export const EventDef = ContentBase.extend({
  template: z.enum(EVENT_TEMPLATES),
  window: EventWindow.optional(),
  /** Lowest AS for the event to open (>= 5 so as not to interrupt the tutorial). */
  minAs: int().min(1).max(40).optional(),
  /** First release year: earlier windows are ignored (they do not drop into the Memory Shop). */
  firstYear: int().min(2020).max(2200).optional(),
  theme: z.object({ look: z.enum(["spring", "summer", "autumn", "winter"]).optional(), music: AssetKey.optional(), particles: AssetKey.optional() }).optional(),
  token: z.object({ currency: ContentId }).optional(),
  /** Temporary token nodes that appear on the island (`gather` decor refilled with EP); removed at the end. */
  tokenNodes: z.array(z.object({ id: ContentId, count: int().min(1).max(6) })).max(2).optional(),
  questChain: z.array(ContentId).max(8).default([]),
  photoQuest: ContentId.optional(),
  /** Event stall: the gate of the shop and the chain; stays as a "memory" decor at the end. */
  stall: ContentId.optional(),
  /** Token-priced shop: product = recipe + gift copy (docs/28 §3.5). */
  shop: z.array(z.object({ id: ContentId, price: count().min(1).max(200), giftCopies: int().min(0).max(2) })).max(16).default([]),
  /** Island decorations that remove themselves outside the window (they do not touch objects the player placed). */
  tempDecor: z.array(z.object({ id: ContentId, count: int().min(1).max(6) })).max(4).optional(),
  collectionPage: ContentId.optional(),
  /** Memory Shop Coins price: token price x `r5(oran * g(AS))` (docs/28 §3.8). */
  memoryShop: Rate.optional(),
  weeklyThemes: z.array(z.object({ key: z.string().regex(/^[a-z][a-z0-9_]{1,31}$/), picture: AssetKey })).max(64).optional(),
  /** Weekly theme reward: `r5(coinK * g(AS))` Coins + CP (docs/28 §3.7). */
  weeklyReward: z.object({ coinK: int().min(1).max(100), cp: int().min(0).max(100) }).optional(),
}).superRefine((e, ctx) => {
  const need = (ok: boolean, message: string) => {
    if (!ok) ctx.addIssue({ code: "custom", message });
  };
  if (e.template === "creative_week") {
    need((e.weeklyThemes?.length ?? 0) > 0 && !!e.weeklyReward, "creative_week weeklyThemes + weeklyReward ister");
    need(!e.window && !e.token && e.shop.length === 0 && e.questChain.length === 0, "creative_week pencere, jeton, dükkân ve zincir taşımaz");
    return;
  }
  need(!!e.window && e.minAs !== undefined && e.firstYear !== undefined, "mevsim/festival window + minAs + firstYear ister");
  need(!!e.token && !!e.stall && !!e.collectionPage && !!e.memoryShop, "mevsim/festival token + stall + collectionPage + memoryShop ister");
  need(e.questChain.length > 0 && e.shop.length > 0, "mevsim/festival zincir ve dükkân ister");
  need(!e.weeklyThemes && !e.weeklyReward, "haftalık tema yalnızca creative_week");
});
export type EventDef = z.infer<typeof EventDef>;

/**
 * Tutorial step (docs/61 §4, docs/66 İP-14). Text-free (K18): no name/description key.
 * State is kept in player flags (`<id>.done`, `<id>.skip`); conditions use the existing
 * condition language (docs/47 §3.4).
 */
const TutEvent = z.string().regex(/^[a-z][A-Za-z0-9_.:]{1,47}$/);
export const TUT_SPAWN_KINDS = ["bottle", "ring", "chest", "gift_box", "invite_bottle"] as const;
export const TUT_HINT_KINDS = ["object_wiggle", "ghost_finger", "character_point", "camera_nudge", "offer_do_it_for_me"] as const;
export const TutHint = z.object({
  afterIdleSec: int().min(0).max(120),
  kind: z.enum(TUT_HINT_KINDS),
  gesture: z.enum(["tap", "drag", "pinch", "tap_then_drag"]).optional(),
  /** Target: world object (`prop`) or UI element (`ui:<anahtar>`). */
  target: z.string().regex(/^[a-z][a-z0-9_.:]*$/).optional(),
  voice: z.string().regex(/^[a-z0-9_.]+$/).optional(),
});
export const Tutorial = z.object({
  id: ContentId,
  ver: int().min(1),
  since: z.string().regex(/^\d+\.\d+\.\d+$/),
  pack: z.string().regex(/^[a-z][a-z0-9_]*$/),
  tags: z.array(Tag).min(1).max(16),
  block: z.enum(["A", "B", "C", "D", "E", "F"]),
  /** Target pace (seconds; not a rule, docs/61 §1). */
  targetSec: int().min(0).max(3600),
  /** `reactive`: never the next step; appears by itself only on the `startOn` event (invalid placement hint). */
  mode: z.enum(["sequence", "reactive"]).default("sequence"),
  /**
   * `core`: short guided core (sequential, ~8-10 min; when done the whole basic HUD opens).
   * `context`: one-time contextual hint + optional quest when the player reaches that place/feature;
   * never mandatory, playing out of order does not make you skip them (docs/61 §0).
   */
  tier: z.enum(["core", "context"]).default("core"),
  startWhen: Condition.optional(),
  /** State-based completion: if the player does it before the hint, the step ends silently. */
  doneWhen: Condition.optional(),
  /** Event-based completion (store event, `panel:<kimlik>` or `tut.*` game event); counted only while the step is eligible. */
  doneOn: z.array(TutEvent).max(6).optional(),
  startOn: z.array(TutEvent).max(4).optional(),
  /** If the required capability is missing the step is skipped (e.g. the creation editor panel is not registered). */
  needs: z.array(z.enum(["editor", "sample_island"])).max(2).optional(),
  spawn: z.object({ kind: z.enum(TUT_SPAWN_KINDS), asset: ContentId.optional(), at: z.string().regex(/^[a-z][a-z0-9_]*$/) }).optional(),
  /** HUD elements: enter the queue (at most 1 at a time, >= 20 s apart). */
  reveals: z.array(z.string().regex(/^hud\.[a-z0-9_]+$/)).max(4).default([]),
  /** The step's primary element: appears at once without waiting for the queue gap (without it the step does not progress). */
  revealNow: z.array(z.string().regex(/^hud\.[a-z0-9_]+$/)).max(1).default([]),
  hints: z.array(TutHint).max(5),
  balloon: z.object({ image: ContentId, of: int().min(1).max(5).optional() }).optional(),
  celebration: z.string().regex(/^[a-z0-9_.]+$/).optional(),
  /** Reward given once when the step is finished (docs/61 §3.6); other rewards come from their own action. */
  reward: z.object({ cp: count().optional(), coins: count().optional() }).optional(),
  skippable: z.literal(true),
  maxInputBlockMs: int().min(0).max(3000),
  network: z.literal(false),
});
export type Tutorial = z.infer<typeof Tutorial>;

/** Schema by ID prefix (the compiler uses this). */
export const SCHEMA_BY_PREFIX = {
  part: Item,
  item: Item,
  deco: Decoration,
  bld: Building,
  rcp: Recipe,
  res: Resource,
  cur: Currency,
  qst: Quest,
  npc: Npc,
  research: Research,
  cpart: CharacterPart,
  col: Collection,
  ach: Achievement,
  iap: Purchase,
  pet: Pet,
  evt: EventDef,
  tut: Tutorial,
} as const;
