# 47 — Data Models

> Scope: 1.0 = all content and player state schemas in this file (with Zod, under `packages/content/schema`). 1.1–1.2 = `BuildingLevel` L6–7, the 300-part budget, and the uses of `Drawing` expand; the schema does not change. Online (1.5+) = the `Friend`, `Visit`, `Reaction`, `visibility`, `nameStatus`, `sync`, `integrity` fields get filled (defined in 1.0 with empty/local values). 2.0 = `islands[]` takes more than one element, and the parcel range grows.

## 1. Goal and principles

1. **Two separate worlds:** *content* (read-only, versioned, shipped in the app bundle) and *player state* (lives in the save file, changes only through commands). Player state refers to content only by **ID**; content fields are not copied.
2. **Single schema source:** every model is a Zod schema; the TypeScript type is derived from the schema (`z.infer`). Hand-written parallel types are forbidden.
3. **Integers everywhere (K8):** position, size, angle, scale, color and quantity are integers. No saved field holds a floating-point value. `NaN`, negative scale and infinite values cannot be expressed in the schema.
4. **IDs are permanent:** a content ID is never reused and never deleted (`deprecated` + `remapTo`).
5. **Ready for online:** fields needed in 1.5 are already in the schema; in 1.0 they hold local/empty values. Carrying an empty field now is preferred over adding a field later (lower migration risk).
6. **No timer fields (K15):** no model has a `finishAt`, `readyAt`, `cooldown` or `timer` field. The content validator forbids these names (docs/48 rule V-S07).
7. **Unknown fields are preserved:** the loader does not drop fields it does not recognize (`passthrough`) and puts them back when rewriting. A field written by a newer version is not lost in an older one.

## 2. Decisions

| Decision | Counterpart in this file |
|---|---|
| K0, K10, K11, K12 | `Friend`, `Visit`, `Reaction`, `sync`, `integrity`, `wallet` fields are defined; Local/Null values in 1.0 (§3.9) |
| K3 | `Island.level` (Island Level, AS) + `Character.affinities` (10 Affinities). There is no "player level" field |
| K4 | `Currency` has only 3 permanent units (Coins (Sikke), Inspiration, Pearls) + event tokens; materials are `Resource` |
| K6, K7 | `Creation.parts` + `Creation.graph`; no free-form mesh field |
| K8 | §3.1 base types: `U`, `Deg`, `Tilt`, `ScaleQ` |
| K9 | State changes only through commands (docs/46); models have no fields that "change by themselves" |
| K13, K19 | Asset field `geo` (recipe reference); `iconKey` only on action/state icons; object icons are generated from the model (docs/48) |
| K15 | No time fields; `BuildingState{level, spec}` contains no timer field (closed at G0, plan §7.3) |
| K17, K18 | All visible text goes through `nameKey`/`descKey`; on every nameable player object, an `emblem` (3 pictograms) can stand in for text |
| K20 | Basic building parts with `Item.free = true` carry no cost; the schema forbids the `recipe` field when `free` is set |

## 3. Rules and flows

### 3.1 Base types

```ts
// All integers. In Zod: z.number().int() + range.
type U       = number;  // sub-unit. 1 cell = 16 U, 1 U = 1/16 m. Range: -32768..32767 (int16)
type CellI   = number;  // cell index, signed. cell = floor(U / 16)
type ParcelI = number;  // parcel index, signed. parcel = floor(cell / 8)
type Deg     = number;  // 0..359, 1-degree steps (yaw)
type Tilt    = 0|1|2|3|4|5; // which local axis points up: 0=+Y (upright), 1=-Y, 2=+X, 3=-X, 4=+Z, 5=-Z
type ScaleQ  = number;  // scale in quarter steps: 1..12 -> 0.25..3.00. 4 = 1.0
type Level   = -1|0|1|2|3; // terrain height level (-1 water)
type ColorIx = number;  // 0..255, palette atlas row/column index (docs/35)
type Count   = number;  // 0..2^31-1
type Uid     = number;  // uint32, unique within player state, never reused
type ContentId = string; // `domain.category.name_nn`
type LocKey  = string;  // localization key
type Vec3U   = [x: U, y: U, z: U];          // y up
type Size3U  = [w: U, h: U, d: U];          // all >= 1
type Aabb    = { min: Vec3U; size: Size3U };
type Obb     = { c: Vec3U; half: Size3U; yaw: Deg };
type Box     = Aabb | Obb;
type GameMs  = number;  // in-game play time (ms, integer); not the real clock
type WallMs  = number;  // real clock, Unix ms; only for information/event windows/backup names
```

Coordinate frame:

| Topic | Rule |
|---|---|
| Axes | x = east, z = south, y = up (same as Babylon's left-handed, y-up frame) |
| Origin | The shared corner of the 4 starting parcels (0,0). Parcel indices are **signed** |
| 1.0 parcel range | `px, pz` -3..2 (6x6 parcels = 48x48 cells) |
| 2.0 parcel range | `px, pz` -6..5 (96x96 cells). The int16 U range is sufficient (-768..767) |
| Object position | pivot = base center (docs/48). `pos` is that point's U coordinate |
| Rotation | `yaw` in integer degrees; `tilt` is non-zero only on primitive parts with `rotation.axes = "yaw+tilt"` |
| Scale | `ScaleQ` per axis; if `scaleClass` is LIMITED all three axes must be equal; if FIXED all are 4 |
| Height | `pos.y` is an absolute U independent of the terrain base. Terrain level height is `TERRAIN_STEP_U` (docs/17) |

Derived (unsaved) values: the world matrix, footprint cells, world-space collision boxes, chunk membership. These are recomputed with integer arithmetic on every load, so the save can never hold inconsistent duplicate information.

### 3.2 IDs and namespaces

Format: `domain.category.name_nn`. Regular expression: `^[a-z][a-z0-9]{1,7}\.[a-z][a-z0-9]{1,15}\.[a-z][a-z0-9_]{1,31}_[0-9]{2}$` (ASCII lowercase only).

| Domain prefix | Model | Example |
|---|---|---|
| `part` | Item (building part) | `part.basic.block_01` |
| `deco` | Decoration | `deco.garden.bench_01` |
| `item` | Item (other: tools, records, seeds) | `item.music.record_03` |
| `bld` | Building | `bld.home.workshop_01` |
| `cpart` | CharacterPart | `cpart.hat.straw_01` |
| `rcp` | Recipe | `rcp.deco.bench_01` |
| `res` | Resource | `res.raw.wood_01` |
| `cur` | Currency | `cur.soft.sikke_01` |
| `research` | Research | `research.editor.serbest_dondurme_01` (format `research.<branch>.<name>_nn`; tree in `docs/65`) |
| `qst` | Quest | `qst.story.bottle_01` |
| `evt` | Event | `evt.season.spring_01` |
| `pet` | Pet | `pet.cat.tabby_01` |
| `npc` | NPC | `npc.visitor.sailor_01` |
| `col` | Collection | `col.deco.garden_01` |
| `thm` | Theme | `thm.biome.tropic_01` |
| `iap` | Purchase | `iap.pack.founder_01` |
| `beh` | Animate behavior | `beh.motion.spin_01` |
| `pat` | Pattern | `pat.basic.stripe_01` |
| `emb` | Emblem pictogram | `emb.nature.sea_01` |
| `card` | Inspiration card | `card.idea.bridge_01` |
| `disc` | Discovery | `disc.night.firefly_01` |
| `ach` | Achievement | `ach.create.first_01` |
| `ex` | Bundled sample island | `ex.island.cozy_01` |

Player-side IDs are not content IDs: `Uid` (uint32 counter, `SaveRoot.meta.nextUid`), `playerId`/`deviceId` (UUID v4), `creationId`/`blueprintId`/`drawingId` (`Uid`-based; on export they become globally unique together with the `playerId`: `<playerId>:<uid>`).

### 3.3 Common content fields

```ts
interface ContentBase {
  id: ContentId;            // permanent, unique
  ver: number;              // int >= 1; incremented whenever the definition's behavior/shape changes
  since: string;            // content semver; the release it first appeared in ("1.0.0")
  pack: string;             // pack name ("core", "evt_spring", "iap_founder")
  tags: string[];           // lowercase ASCII; search, condition language, filters. 1..16 entries
  nameKey: LocKey;          // `item.<id>.name`
  descKey?: LocKey;         // optional; should be unnecessary in the text-free build
  unlock?: Condition;       // if absent, available from the start
  origin: "base" | "research" | "quest" | "event" | "collection" | "paid";
  deprecated?: boolean;     // if true, hidden from new placement/production lists
  remapTo?: { id: ContentId; transform?: RemapTransform }; // required if deprecated, unless legacyMesh:true
  legacyMesh?: boolean;     // the asset file stays in the bundle and the appearance is preserved
}
interface RemapTransform { offset?: Vec3U; yawAdd?: Deg; scaleQ?: [ScaleQ,ScaleQ,ScaleQ]; colorMap?: number[] }
```

Rules: `id` never changes; `ver` only increases; a `remapTo` chain may not contain a loop and must reach a live definition within at most 4 steps; a definition that is `deprecated` with both `remapTo` and `legacyMesh` empty fails validation.

### 3.4 Data-defined condition language

There are two separate structures; they are not mixed.

**Condition** = a pure predicate over state (unlocks, visibility, store eligibility). No side effects, no counters.

```ts
type Condition =
  | { type: "all"; of: Condition[] }                 // 1..8 children, depth <= 3
  | { type: "any"; of: Condition[] }
  | { type: "not"; of: Condition }
  | { type: "as_gte"; value: number }                // Island Level >=
  | { type: "building"; id: ContentId; level?: number; spec?: string } // building built and level >=
  | { type: "research"; id: ContentId }              // research completed
  | { type: "recipe_owned"; id: ContentId }
  | { type: "quest_done"; id: ContentId }
  | { type: "collection_page"; id: ContentId; page: number }
  | { type: "affinity_gte"; affinity: AffinityId; value: number }   // 1..10
  | { type: "parcels_gte"; value: number }
  | { type: "progress_gte"; value: number }         // Effort Points total + floor(CP / 5) >=; decor variant locks only (intermediate unlocks, docs/24 §3.12)
  | { type: "placed"; tag?: string; id?: ContentId; count: number; zoneTag?: string } // currently standing on the island
  | { type: "creations_gte"; value: number; minParts?: number }
  | { type: "pet_owned"; id: ContentId }
  | { type: "entitlement"; id: ContentId }           // Purchase ID
  | { type: "flag"; key: string }                    // feature flag
  | { type: "day_phase"; phase: "sunrise"|"day"|"sunset"|"night" }  // in-game phase
  | { type: "weather"; kind: "clear"|"rain"|"snow"|"fog" }
  | { type: "season"; season: "spring"|"summer"|"autumn"|"winter" }
  | { type: "event_active"; id: ContentId };
```

**Objective** = a goal that counts events (quests, events, achievements, pet friendship). The counter is kept in `QuestState.progress`.

```ts
interface Objective {
  type: ObjectiveType;
  count: number;                 // 1..OBJECTIVE_MAX_COUNT
  mode: "event" | "state";      // event = count actions that happen from now on; state = measure the island's current state
  id?: ContentId; tag?: string; // filter; if neither is set, everything of the type counts
  where?: Condition;             // extra context (e.g. while it is night)
  distinct?: boolean;            // the same ID counts once (variety)
}
type ObjectiveType =
  | "place" | "remove_to_storage" | "craft" | "gather" | "build" | "upgrade"
  | "unlock_parcel" | "research" | "creation_finish" | "creation_place" | "blueprint_save"
  | "blueprint_build" | "photo_take" | "share_card" | "outfit_change" | "activity_do"
  | "npc_request_done" | "pet_interact" | "discovery_find" | "paint_terrain" | "zone_label"
  | "drawing_make" | "behavior_attach" | "visit_island" | "sell" | "spend" | "earn";
```

Prohibitions (validator, docs/48): there are no conditions tied to the real clock or calendar (apart from `Event.window`); "consecutive days" (streaks) cannot be expressed, and the language deliberately has no construct for it; `count` is capped at `OBJECTIVE_MAX_COUNT` (no grinding, plan §3.10); for `mode:"state"` objectives, undoing also rolls progress back (this is measurement, not a penalty).

Evaluation: `evalCondition(state, content, cond) -> boolean` is a pure function; `Objective` progress is a reducer fed from the event bus (docs/46 §3.5). An unknown `type` = condition `false`, the objective does not advance, `condition_unknown_type` is written to the diagnostics log; no crash.

### 3.5 Cost and reward

```ts
interface Cost {
  currencies?: { id: ContentId; n: Count }[];   // Coins, Inspiration, Pearls, event tokens only
  materials?:  { id: ContentId; n: Count }[];   // Resource
}
type Reward =
  | { kind: "currency"; id: ContentId; n: Count }
  | { kind: "material"; id: ContentId; n: Count }
  | { kind: "recipe";   id: ContentId }
  | { kind: "item";     id: ContentId }          // single unlock that needs no recipe (cosmetic, record)
  | { kind: "cpart";    id: ContentId }
  | { kind: "pet";      id: ContentId }
  | { kind: "cp";       n: Count }
  | { kind: "affinity_xp"; affinity: AffinityId; n: Count }
  | { kind: "emblem";   id: ContentId }
  | { kind: "card";     id: ContentId };
```

Rules: Pearls may appear in a `Cost` only on definitions whose `origin` is cosmetic; no `Reward`/`Recipe` may be defined that converts Pearls into Coins (validator V-E03). Reward delivery is idempotent: every delivery is written into the `Inventory.grants` set with a `grantKey` (source ID + step).

### 3.6 Spatial definition (mandatory on every placeable definition)

The schema from plan §4.2. `Item`, `Decoration` and `BuildingLevel` carry this block.

```ts
interface Spatial {
  footprint: { w: number; d: number; mask?: string[] }; // cells; mask rows of "1"/"0", length w, d rows
  collision: Box[];                  // 1..4 boxes, local space, U
  visualBounds: Aabb;                // render bounds; encloses collision
  height: U;                         // base to top
  placementRule: "ground" | "surface" | "wall" | "water" | "ceiling" | "free";
  layer: 0 | 1 | 2 | 3;              // 0 ground cover, 1 rug, 2 object, 3 hanging
  rotation: { step: 90 | 45 | 15 | 1; axes: "yaw" | "yaw+tilt" };
  scaleClass: "FREE" | "LIMITED" | "FIXED";
  overlapClass: "building" | "solid" | "linear" | "deco" | "small" | "plant" | "flat" | "hanging" | "fx" | "structure" | "ghost";
                                     // SINGLE SOURCE OF TRUTH: island classes in docs/16 §3.3, editor classes (structure, ghost) in docs/15;
                                     // overlap matrix in content/rules/overlap-matrix.json
  selfSupported?: boolean;           // balloon, cloud, hanging lantern
  sockets?: Socket[];                // 0..24
  interactionPoints?: InteractionPoint[]; // 0..8
  surfaces?: Aabb[];                 // flat surfaces objects can be placed on (table top)
  door?: { pos: Vec3U; yaw: Deg };   // building entry point; the BLOCKED check uses this
  light?: { color: ColorIx; radiusU: U; nightOnly: boolean }; // counts toward the night light budget
  cost: number;                      // Detail Points, 1..DETAIL_COST_MAX; computed by the compiler, never written by hand
}
interface Socket { id: string; type: SocketType; pos: Vec3U; normal: [number, number, number]; // -1|0|1
                   gender?: "plug" | "hole" | "flat"; }
type SocketType = "flat" | "edge" | "post" | "hole" | "hinge" | "rail" | "hang";
interface InteractionPoint { id: string; kind: "sit" | "use" | "sleep" | "read" | "eat" | "play" | "look" | "stand";
                             pos: Vec3U; yaw: Deg; animKey: string; for: ("player"|"npc"|"pet")[]; }
```

Relation to scale: on a `FREE`/`LIMITED` object, the `collision`, `sockets` and `interactionPoints` positions are multiplied by `ScaleQ/4` at runtime and **rounded down**; the footprint is rounded **up** (plan §4.6). An object with interaction points must be `FIXED` (validator V-P06).

### 3.7 Separation of content and player state

| Question | Content | Player state |
|---|---|---|
| Where does it live | `content/` JSON + `assets/` recipes; compiled into the bundle | the `snap-*.mks` save file (docs/39) |
| Who changes it | Developer + content compiler | Commands only (docs/46) |
| Version | `contentVersion` (semver) + per-definition `ver` | `saveVersion` (integer) |
| Compatibility tool | `remapTo`, `legacyMesh` | `migrations[n -> n+1]` |
| Validation | `pnpm content:build` (docs/48) | Load schema + plausibility check (docs/39) |
| Reference direction | Content knows nothing about player state | State refers to content by `ContentId` |
| Missing reference | Build error | Placeholder or quarantine; never a crash |

To avoid repeating content IDs in the save file, an **ID table** is used: `SaveRoot.idTable: ContentId[]`; objects refer to the table by index (`defIx`). The table only grows; unused entries can be cleaned up on rewrite.

### 3.8 Relationship map

```
Currency, Resource  <- Cost/Reward <- Recipe, BuildingLevel, Quest, Event, Collection, Purchase
Recipe      -> inputs: Resource[]           -> output: Item | Decoration | CharacterPart | Resource
Building    -> levels: BuildingLevel[]      -> each level: Spatial + unlocks + Cost
BuildingLevel.unlocks -> Recipe | Research | editor tool | capacity | action
Research    -> unlocks: Item family | editor tool | Recipe
Quest/Event/Pet.friendship/Achievement -> Objective[] -> (event bus)
Collection  -> pages[] -> entries: ContentId[]
Theme       -> asset swap table (ground, trees, water, sky)
Purchase    -> grants: Reward[] ; store product ID (identical in both stores)
NPC         -> appearance: CharacterPart[] + seed ; requests: Objective

Player 1-1 Character, Inventory, Wallet
Player 1-n Island (1 in 1.0) ; Island 1-n IslandZone, IslandObject, BuildingState
IslandObject -> (Item | Decoration | Building) content  OR  Creation (player)
Creation    -> parts[] -> Item(part) | Creation (module, depth <= 3)
Blueprint   = a portable snapshot of a Creation with an embedded ID table
Drawing     <- Creation.parts[].drawing, Character.outfits[].print, alternative to Creation.emblem
Friend, Visit, Reaction -> playerId (another player) ; empty in 1.0
IslandSnapshot = Island + the Creations it uses + Character appearance ; export and visit payload
```

### 3.9 Fields already in place for online

| Field | Model | 1.0 value | 1.5+ meaning |
|---|---|---|---|
| `playerId` | Player | local UUID v4 | key bound to the account |
| `deviceId`, `seq` | SaveRoot.meta | local UUID, increasing counter | version vector component |
| `sync.vector` | SaveRoot.meta | `{[deviceId]: seq}` with a single entry | multi-device conflict detection |
| `sync.lastUploadedSeq` | SaveRoot.meta | `null` | last uploaded snapshot |
| `integrity` | SaveRoot.meta | chain digest + counters are written | input to the server plausibility check |
| `wallet.authority` | Wallet | `"local"` | `"server"` |
| `wallet.ledger` | Wallet | last 200 transactions | server reconciliation |
| `nameStatus` | Creation, Island, Blueprint | `"local_ok"` or `"local_blocked"` | `pending/approved/rejected/hidden` |
| `visibility` | Island, Creation, Blueprint | `"private"` | `friends/public` |
| `publish` | Creation, Blueprint | `null` | publication ID, date, report count |
| `friends[]`, `visits[]`, `reactions[]` | SaveRoot.social | empty array | populated |
| `account` | Player | `{ kind: "local" }` | `guest/linked`, age band, parental consent |
| `relaxations` | Player.settings | on device; empty array = full protection (Kid Mode is the default state, K14) | synced with the parent account; also enforced server-side |
| `origin` | Blueprint | `{ kind: "self" }` or `{ kind: "import", authorTag }` | author `playerId`, publication ID |
| `entitlements[].source` | Wallet | `"store"` | `"store" \| "server" \| "club"` |
| `remoteContent.manifestHash` | SaveRoot.meta | bundled manifest digest | CDN manifest digest |

## 4. Data

For each model: schema draft, example JSON, relationships. Field names are in English, with descriptions in comments. `?` marks an optional field.

### 4.1 Content models (read-only)

#### 4.1.1 Item

The base for everything ownable/placeable in the catalog. Building parts (`kind:"part"`) and non-placeable single items (`kind:"token"`: records, seeds, frames) use this model. `Decoration` extends it (4.1.2).

```ts
interface Item extends ContentBase {
  kind: "part" | "decoration" | "token";
  category: string;                 // catalog category key ("basic", "roof", "garden")
  family?: string;                  // part family; research unlocks families ("curved", "arch")
  geo?: { recipe: string; params?: Record<string, number> }; // assets/src/<id>.geo.ts + parameter set
  spatial?: Spatial;                // required unless kind == token
  free?: boolean;                   // K20: basic part; costs no materials. If true, recipe is forbidden
  recipe?: ContentId;               // Recipe ID; required unless free or token
  colorChannels: 0 | 1 | 2 | 3;     // number of paintable channels
  defaultColors: ColorIx[];         // length = colorChannels
  patternSlots?: 0 | 1;             // whether a pattern can be applied
  handles?: Handle[];               // shape handles (0..6)
  behaviors?: ContentId[];          // attachable Animate behaviors (beh.*); if empty, all are forbidden
  openable?: boolean;               // "Open and modify": ships with its source Creation
  sourceBlueprint?: string;         // embedded Blueprint file path if openable
  material: "wood" | "stone" | "metal" | "fabric" | "glass" | "clay" | "plant" | "paper"; // placement sound
  sizeClass: "small" | "medium" | "large"; // triangle budget class and filter silhouette
}
interface Handle { id: string; kind: "length" | "width" | "height" | "bend" | "taper" | "round" | "pitch" | "span" | "steps";
                   min: number; max: number; step: number; default: number; } // all integers; unit defined in the recipe
```

```json
{
  "id": "part.basic.block_01", "ver": 1, "since": "1.0.0", "pack": "core",
  "tags": ["block", "basic", "primitive"], "nameKey": "item.part.basic.block_01.name",
  "origin": "base", "kind": "part", "category": "basic", "family": "primitive",
  "geo": { "recipe": "part.basic.block_01" },
  "free": true, "colorChannels": 1, "defaultColors": [18], "patternSlots": 1,
  "handles": [
    { "id": "round", "kind": "round", "min": 1, "max": 6, "step": 1, "default": 2 }
  ],
  "behaviors": ["beh.motion.spin_01", "beh.motion.bounce_01", "beh.light.blink_01"],
  "material": "clay", "sizeClass": "small",
  "spatial": {
    "footprint": { "w": 1, "d": 1 },
    "collision": [ { "min": [-8, 0, -8], "size": [16, 16, 16] } ],
    "visualBounds": { "min": [-8, 0, -8], "size": [16, 16, 16] },
    "height": 16, "placementRule": "free", "layer": 2,
    "rotation": { "step": 1, "axes": "yaw+tilt" }, "scaleClass": "FREE", "overlapClass": "solid",
    "sockets": [
      { "id": "top",    "type": "flat", "pos": [0, 16, 0], "normal": [0, 1, 0] },
      { "id": "bottom", "type": "flat", "pos": [0, 0, 0],  "normal": [0, -1, 0] },
      { "id": "e", "type": "flat", "pos": [8, 8, 0],  "normal": [1, 0, 0] },
      { "id": "w", "type": "flat", "pos": [-8, 8, 0], "normal": [-1, 0, 0] },
      { "id": "s", "type": "flat", "pos": [0, 8, 8],  "normal": [0, 0, 1] },
      { "id": "n", "type": "flat", "pos": [0, 8, -8], "normal": [0, 0, -1] }
    ],
    "cost": 1
  }
}
```

Relationships: `recipe` -> Recipe; `family` <- Research.unlocks; `behaviors` -> `beh.*`; on the player side, `Creation.parts[].defIx` and `IslandObject.defIx` point here.

#### 4.1.2 Decoration

The `kind:"decoration"` extension of `Item`. Ready-made objects placed directly on the island (bench, lamp, tree, fence, rug).

```ts
interface Decoration extends Item {
  kind: "decoration";
  spatial: Spatial;                   // required
  recipe: ContentId;                  // required (every copy of a decor item costs materials)
  cpValue: number;                    // CP granted on the first unique placement (0..CP_VALUE_MAX)
  theme?: string[];                   // theme tags ("japanese", "beach"); no hard-coded themes
  linear?: { kind: "fence" | "wall" | "path" | "hedge"; autoCorner: boolean; pieceLenU: U }; // line-drag
  brush?: { density: number; jitterU: U };   // area brush (1.1); counts as a single logical object
  seasonal?: ("spring"|"summer"|"autumn"|"winter")[];
  ambient?: { animKey: string; soundKey?: string }; // swaying leaves, water sound
}
```

```json
{
  "id": "deco.garden.bench_01", "ver": 2, "since": "1.0.0", "pack": "core",
  "tags": ["bench", "seat", "garden", "wood"], "nameKey": "item.deco.garden.bench_01.name",
  "origin": "base", "kind": "decoration", "category": "garden",
  "geo": { "recipe": "deco.garden.bench", "params": { "lengthU": 32, "legs": 2, "backrest": 1 } },
  "recipe": "rcp.deco.bench_01", "cpValue": 4, "theme": ["cozy", "park"],
  "colorChannels": 2, "defaultColors": [22, 9], "openable": true,
  "sourceBlueprint": "blueprints/deco.garden.bench_01.mbp",
  "material": "wood", "sizeClass": "small",
  "spatial": {
    "footprint": { "w": 2, "d": 1 },
    "collision": [ { "min": [-16, 0, -6], "size": [32, 8, 12] }, { "min": [-16, 8, 4], "size": [32, 10, 2] } ],
    "visualBounds": { "min": [-16, 0, -7], "size": [32, 18, 14] },
    "height": 18, "placementRule": "ground", "layer": 2,
    "rotation": { "step": 15, "axes": "yaw" }, "scaleClass": "FIXED", "overlapClass": "deco",
    "interactionPoints": [
      { "id": "seat_l", "kind": "sit", "pos": [-8, 8, 0], "yaw": 180, "animKey": "sit_bench", "for": ["player", "npc"] },
      { "id": "seat_r", "kind": "sit", "pos": [8, 8, 0],  "yaw": 180, "animKey": "sit_bench", "for": ["player", "npc"] }
    ],
    "cost": 3
  }
}
```

Relationships: `Collection.pages[].entries` lists decor items; `Quest` objectives match them by `tag` (`{type:"place", tag:"bench"}`); a `Theme` does not change decor, only the environment assets.

#### 4.1.3 Building and BuildingLevel

```ts
interface Building extends ContentBase {
  domain: "home" | "nature" | "knowledge" | "art" | "motion" | "community"; // 6 domains
  role: string;                       // function key ("crafting", "research", "storage")
  maxCount: 1;                        // 1.0: every building is unique
  levels: BuildingLevel[];            // 1.0: 5 entries; 1.1: 7
  specializations?: Specialization[]; // 2 options at L4
  skins?: ContentId[];                // level-independent exterior skins (item tokens)
  resident?: ContentId;               // the NPC the building attracts
  affinity?: AffinityId;              // the Affinity its activities feed
}
interface BuildingLevel {
  level: number;                      // 1..7
  geo: { recipe: string; params?: Record<string, number> }; // silhouette changes with level
  spatial: Spatial;                   // footprint may grow with level
  cost: Cost;                         // L1 = build cost
  requires?: Condition;               // AS + research requirement
  unlocks: Unlock[];                  // CANNOT BE EMPTY (V-B01); must contain at least one "action"
  capacity?: Record<string, number>;  // e.g. { "creation.maxParts": 80, "blueprint.shelf": 10 }
  cpValue: number;
  needsSpec?: boolean;                // if true, choosing a specialization is mandatory on upgrade (L4 only)
}
type Unlock =
  | { kind: "action"; key: string }        // new action ("craft", "copy", "mirror")
  | { kind: "recipe"; id: ContentId }
  | { kind: "tool";   key: string }        // editor tool
  | { kind: "family"; key: string }        // part family
  | { kind: "item";   id: ContentId }      // single decor/part unlock (e.g. research, docs/65)
  | { kind: "feature"; key: string };      // system ("blueprints", "market")
interface Specialization { key: string; nameKey: LocKey; geoParams: Record<string, number>;
                           recipes: ContentId[]; families?: string[]; switchCost: Cost; }
```

```json
{
  "id": "bld.home.workshop_01", "ver": 1, "since": "1.0.0", "pack": "core",
  "tags": ["building", "home", "craft"], "nameKey": "bld.home.workshop_01.name",
  "origin": "base", "unlock": { "type": "as_gte", "value": 4 },
  "domain": "home", "role": "crafting", "maxCount": 1, "affinity": "builder",
  "resident": "npc.master.carpenter_01",
  "levels": [
    { "level": 1, "geo": { "recipe": "bld.home.workshop", "params": { "stage": 1 } },
      "spatial": { "footprint": { "w": 3, "d": 2 },
        "collision": [ { "min": [-24, 0, -16], "size": [48, 20, 32] } ],
        "visualBounds": { "min": [-24, 0, -16], "size": [48, 24, 32] }, "height": 24,
        "placementRule": "ground", "layer": 2, "rotation": { "step": 90, "axes": "yaw" },
        "scaleClass": "FIXED", "overlapClass": "solid", "door": { "pos": [0, 0, 16], "yaw": 0 },
        "interactionPoints": [ { "id": "bench", "kind": "use", "pos": [0, 0, 20], "yaw": 180, "animKey": "craft", "for": ["player"] } ],
        "cost": 12 },
      "cost": { "currencies": [ { "id": "cur.soft.sikke_01", "n": 120 } ], "materials": [ { "id": "res.raw.wood_01", "n": 8 } ] },
      "unlocks": [ { "kind": "action", "key": "craft" }, { "kind": "feature", "key": "creation_editor" } ],
      "capacity": { "creation.maxParts": 40 }, "cpValue": 20 },
    { "level": 2, "geo": { "recipe": "bld.home.workshop", "params": { "stage": 2 } },
      "spatial": { "...": "same footprint as L1, new silhouette" },
      "cost": { "currencies": [ { "id": "cur.soft.sikke_01", "n": 192 } ], "materials": [ { "id": "res.raw.wood_01", "n": 12 }, { "id": "res.raw.stone_01", "n": 6 } ] },
      "requires": { "type": "as_gte", "value": 6 },
      "unlocks": [ { "kind": "tool", "key": "duplicate" }, { "kind": "tool", "key": "mirror" } ],
      "capacity": { "creation.maxParts": 80 }, "cpValue": 30 }
  ],
  "specializations": [
    { "key": "carpenter", "nameKey": "bld.home.workshop_01.spec.carpenter", "geoParams": { "spec": 1 },
      "recipes": ["rcp.part.carved_01"], "families": ["carved"],
      "switchCost": { "currencies": [ { "id": "cur.soft.sikke_01", "n": 500 } ] } },
    { "key": "smith", "nameKey": "bld.home.workshop_01.spec.smith", "geoParams": { "spec": 2 },
      "recipes": ["rcp.part.wrought_01"], "families": ["wrought"],
      "switchCost": { "currencies": [ { "id": "cur.soft.sikke_01", "n": 500 } ] } }
  ]
}
```

(The numbers in the example are finalized by docs/10-11 and the economy simulator; this is a schema example.)

Relationships: `BuildingLevel.cost` -> Currency/Resource; `unlocks` -> Recipe/tool/family; on the player side, `IslandObject` (the building object) + `BuildingState` (level, specialization). When the level changes, `IslandObject.defIx` stays the same and `BuildingState.level` changes; render builds the silhouette from `levels[level-1].geo`.

#### 4.1.4 CharacterPart

```ts
interface CharacterPart extends ContentBase {
  slot: Slot;                          // 19 slots
  layer: 0 | 1 | 2 | 4 | 6;            // shell thickness layer (plan §3.5.1): skin 0, inner 1, top/bottom 2, jacket 4, accessory 6
  covers: number;                      // region bitmask (covers), uint32
  needs: number;                       // regions that must stay visible (requires), uint32
  hidesSlots: Slot[];                  // slots hidden when this is worn
  compressSlots?: Slot[];              // slots that switch to a compressed variant instead of hiding (hat -> hair)
  fit:
    | { kind: "shell"; cut: Record<string, number> }              // cut parameters (collar, sleeve, hem length, looseness)
    | { kind: "anchor"; frames: AnchorFrame[]; contact: string }  // rigid/semi-rigid accessory
    | { kind: "volume"; recipe: string; params?: Record<string, number> }; // hair, beard
  rigid?: boolean;                     // true: rigid binding to a single bone (glasses, hat, watch)
  colorChannels: 1 | 2 | 3;
  defaultColors: ColorIx[];
  printSlot?: boolean;                 // takes a Drawing Board print (T-shirt)
  rigVersion: number;                  // shared skeleton version
  for: ("player" | "npc")[];
  recipe?: ContentId;                  // Tailor crafting
}
type Slot = "hair" | "beard" | "brow" | "eyes" | "face" | "skin" | "top" | "jacket" | "bottom" | "shoes"
          | "hat" | "glasses" | "earring" | "necklace" | "wrist" | "bag" | "mask" | "back" | "effect";
type AnchorFrame = "headTop" | "forehead" | "noseBridge" | "ear_l" | "ear_r" | "neck" | "shoulder_l" | "shoulder_r"
                 | "back" | "waist" | "wrist_l" | "wrist_r" | "hand_l" | "hand_r" | "foot_l" | "foot_r";
```

```json
{
  "id": "cpart.glasses.round_01", "ver": 1, "since": "1.0.0", "pack": "core",
  "tags": ["glasses", "round"], "nameKey": "cpart.glasses.round_01.name", "origin": "base",
  "slot": "glasses", "layer": 6, "covers": 16, "needs": 0, "hidesSlots": [],
  "fit": { "kind": "anchor", "frames": ["noseBridge", "ear_l", "ear_r"], "contact": "three_point" },
  "rigid": true, "colorChannels": 2, "defaultColors": [40, 3], "rigVersion": 1, "for": ["player", "npc"]
}
```

Relationships: `Character.outfits[].parts[slot]` -> CharacterPart; `NPC.appearance` uses the same model; fitting rules and the region bit table in docs/12-13; fitting test in docs/49 §3.10.

#### 4.1.5 Recipe

```ts
interface Recipe extends ContentBase {
  station: ContentId | "none";        // which building produces it; "none" = consumed at placement time
  stationLevel?: number;
  spec?: string;                      // specialization requirement
  inputs: { id: ContentId; n: Count }[];  // 1..4 Resources
  coin?: Count;                       // Coins cost
  inspire?: Count;                    // Inspiration cost (special recipes)
  output: { kind: "placeable" | "cpart" | "resource"; id: ContentId; n: Count };
  consume: "per_copy" | "once";       // per_copy: materials for every copy; once: produce once, permanent ownership (clothing)
  refund: 100;                        // refund percentage on removal; fixed at 100 in 1.0 (plan §3.8)
}
```

```json
{
  "id": "rcp.deco.bench_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["craft", "garden"],
  "nameKey": "rcp.deco.bench_01.name", "origin": "base",
  "unlock": { "type": "building", "id": "bld.home.workshop_01", "level": 1 },
  "station": "none", "inputs": [ { "id": "res.proc.plank_01", "n": 2 } ], "coin": 10,
  "output": { "kind": "placeable", "id": "deco.garden.bench_01", "n": 1 }, "consume": "per_copy", "refund": 100
}
```

Relationships: `Inventory.recipes` holds the IDs of owned recipes (the "owned recipe" model); decor items and special parts are not tracked as stock counts, the placement command applies the recipe and deducts the materials. There is no duration field (K15).

#### 4.1.6 Resource

```ts
interface Resource extends ContentBase {
  class: "raw" | "processed";          // raw: wood, stone, fiber, metal, crystal, clay; processed: plank, brick, fabric, glass
  baseCap: Count;                      // Storehouse L0 cap
  capPerDepotLevel: Count;             // extra cap per Storehouse level
  sellCoin: Count;                     // Market sell rate (low)
  buyCoin?: Count;                     // Coins -> material rate; if absent, cannot be bought
  buyLimitPerCycle?: Count;            // limit per in-game day cycle (see the note in §7)
  nodes?: string[];                    // resource node types it is gathered from
  geo: { recipe: string };             // icon and in-world appearance
}
```

```json
{
  "id": "res.raw.wood_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["raw", "wood"],
  "nameKey": "res.raw.wood_01.name", "origin": "base", "class": "raw",
  "baseCap": 40, "capPerDepotLevel": 40, "sellCoin": 2, "buyCoin": 6, "buyLimitPerCycle": 10,
  "nodes": ["tree"], "geo": { "recipe": "res.raw.wood" }
}
```

Relationships: the quantity in `Inventory.materials[id]`; `Recipe.inputs`, `Cost.materials`. Cap = `baseCap + capPerDepotLevel * depoSeviyesi` (Storehouse level). The list of 10 materials is in docs/23.

#### 4.1.7 Currency

```ts
interface Currency extends ContentBase {
  role: "soft" | "unlock" | "premium" | "event";
  cap?: { base: Count; byBuildingLevel?: { building: ContentId; caps: Count[] } }; // Inspiration: 100 -> 300 (Library L1-L5)
  module: "wallet";                    // all currencies live in Wallet.currencies (plan §7.3)
  purchasable: boolean;                // all false in 1.0
  convertTo?: never;                   // absent from the schema: Pearls -> Coins cannot be defined
  expiresWithEvent?: ContentId;        // token; converted to Coins when the event ends
  convertOnExpire?: { to: ContentId; rateNum: number; rateDen: number };
  hudVisible: "always" | "shop_only" | "event_only";
}
```

```json
[
  { "id": "cur.soft.sikke_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["currency"], "nameKey": "cur.soft.sikke_01.name",
    "origin": "base", "role": "soft", "module": "wallet", "purchasable": false, "hudVisible": "always" },
  { "id": "cur.unlock.ilham_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["currency"], "nameKey": "cur.unlock.ilham_01.name",
    "origin": "base", "role": "unlock", "module": "wallet", "purchasable": false, "hudVisible": "always",
    "cap": { "base": 100, "byBuildingLevel": { "building": "bld.knowledge.library_01", "caps": [120, 160, 200, 250, 300] } } },
  { "id": "cur.premium.inci_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["currency"], "nameKey": "cur.premium.inci_01.name",
    "origin": "base", "role": "premium", "module": "wallet", "purchasable": false, "hudVisible": "shop_only" }
]
```

Relationships: Coins, Inspiration, Pearls and event tokens live in `Wallet.currencies` (plan §7.3); in 1.5 only Pearls and entitlements become server-authoritative. An event token is defined through `Event.token` and converted when the event ends. The Inspiration cap depends on the Library level (docs/24 §3.6).

#### 4.1.8 Research

A node in the Library research tree. The full tree (6 branches, nodes, costs, prerequisites) is in `docs/65`.

```ts
interface Research extends ContentBase {
  branch: "yapi" | "editor" | "renk" | "arazi" | "doga" | "yasam"; // the 6 branches of docs/65 (building, editor, color, terrain, nature, life)
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7;    // tier; the Library level requirement is derived from it (I-V 1.0, VI 1.1, VII 1.2)
  requires: ContentId[];              // prerequisite nodes (the previous node in the same branch)
  minAs: number;                      // AS requirement
  cost: { inspire: Count };           // Inspiration only; tier costs in docs/24 §3.6
  unlocks: Unlock[];                  // tools, families, recipes; cannot unlock "power" or lock anything that exists (K20)
  editorTier?: "easy" | "free" | "master"; // the editor tier in which the unlocked tool appears
}
```

```json
{ "id": "research.editor.serbest_dondurme_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["research", "tool"],
  "nameKey": "research.editor.serbest_dondurme_01.name", "origin": "base", "branch": "editor", "tier": 2, "minAs": 9,
  "requires": ["research.editor.canlandirma_01"], "cost": { "inspire": 40 },
  "unlocks": [ { "kind": "tool", "key": "tilt" } ], "editorTier": "master" }
```

#### 4.1.9 Quest

```ts
interface Quest extends ContentBase {
  kind: "tutorial" | "story" | "building" | "collection" | "explore" | "craft" | "social" | "creative" | "season" | "daily";
  giver?: ContentId;                  // NPC
  steps: QuestStep[];                 // 1..5 (story: 5 steps per resident)
  rewards: Reward[];                  // final step reward
  repeat: "once" | "pool";            // pool: the 3-daily-suggestions pool; no streaks, no accumulation
  optional: true;                     // every quest can be skipped; no penalty for declining
  priority: number;                   // which one shows in the single HUD bubble (0..100)
  picture: { target: ContentId | string; rewardIcon: ContentId | string }; // illustrated quest bubble (K18)
}
interface QuestStep { id: string; objectives: Objective[]; hint?: { camTarget?: string; ghostKey?: string };
                      rewards?: Reward[]; }
```

```json
{
  "id": "qst.story.sailor_02", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["story", "cafe"],
  "nameKey": "qst.story.sailor_02.name", "origin": "base",
  "unlock": { "type": "all", "of": [ { "type": "building", "id": "bld.community.cafe_01" }, { "type": "quest_done", "id": "qst.story.sailor_01" } ] },
  "kind": "story", "giver": "npc.visitor.sailor_01", "repeat": "once", "optional": true, "priority": 60,
  "picture": { "target": "deco.garden.bench_01", "rewardIcon": "rcp.deco.lantern_01" },
  "steps": [
    { "id": "s1", "objectives": [ { "type": "place", "mode": "state", "tag": "bench", "count": 1,
        "where": { "type": "placed", "tag": "sea_view", "count": 1 } } ],
      "hint": { "ghostKey": "place_near_shore" } }
  ],
  "rewards": [ { "kind": "recipe", "id": "rcp.deco.lantern_01" }, { "kind": "currency", "id": "cur.soft.sikke_01", "n": 80 } ]
}
```

Relationships: `QuestState` on the player side; rewards are `Reward`; objectives are fed from the event bus.

#### 4.1.10 Event

```ts
interface Event extends ContentBase {
  template: "season" | "festival" | "creative_week";
  window: { startMonth: number; startDay: number; days: number; repeatYearly: boolean; hemisphereFlip?: boolean };
                                      // opens based on the device date; the only real-clock condition lives here
  theme?: ContentId;
  questChain: ContentId[];
  token?: { currency: ContentId; convertRateNum: number; convertRateDen: number };
  shop: { id: ContentId; cost: Cost }[];       // event shop
  tempDecor?: { id: ContentId; autoPlace?: boolean }[]; // temporary decor; removed at the end, never touches player objects
  photoTask?: Objective;
  collectionPage?: { collection: ContentId; page: number };
  memoryShop: true;                   // missed items come back in the Memento Shop (Anı Dükkânı); always true
  weeklyThemes?: { key: string; picture: string }[]; // creative_week
}
```

```json
{
  "id": "evt.season.spring_01", "ver": 1, "since": "1.0.0", "pack": "evt_spring", "tags": ["season", "spring"],
  "nameKey": "evt.season.spring_01.name", "origin": "event", "template": "season",
  "window": { "startMonth": 3, "startDay": 20, "days": 28, "repeatYearly": true, "hemisphereFlip": true },
  "questChain": ["qst.season.spring_01", "qst.season.spring_02", "qst.season.spring_03"],
  "token": { "currency": "cur.event.petal_01", "convertRateNum": 5, "convertRateDen": 1 },
  "shop": [ { "id": "deco.spring.blossom_01", "cost": { "currencies": [ { "id": "cur.event.petal_01", "n": 12 } ] } } ],
  "photoTask": { "type": "photo_take", "mode": "event", "tag": "blossom", "count": 1 },
  "collectionPage": { "collection": "col.season.spring_01", "page": 1 }, "memoryShop": true
}
```

Relationships: `EventState` (player) holds tokens and progress. In 1.5 the pack format arrives from the CDN with the same schema (docs/28, docs/48 §3.9).

#### 4.1.11 Pet

```ts
interface Pet extends ContentBase {
  species: "cat" | "dog" | "bird" | "rabbit" | "turtle" | "duck" | string;
  proxy: string;                      // species body proxy and frame set (docs/21)
  friendship: { steps: { objectives: Objective[]; picture: string }[] }; // visible, fixed path; no randomness
  paid?: ContentId;                   // Purchase; if present, it has a direct price
  behaviors: ("follow" | "sleep" | "play" | "sit" | "explore")[];
  accessorySlots: Slot[];             // pet cosmetics
  colorChannels: 1 | 2;
  defaultColors: ColorIx[];
}
```

```json
{
  "id": "pet.cat.tabby_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["pet", "cat"],
  "nameKey": "pet.cat.tabby_01.name", "origin": "quest", "species": "cat", "proxy": "cat_v1",
  "friendship": { "steps": [ { "picture": "res.food.fish_01",
      "objectives": [ { "type": "pet_interact", "mode": "event", "id": "pet.cat.tabby_01", "tag": "feed_fish", "count": 5 } ] } ] },
  "behaviors": ["follow", "sleep", "play"], "accessorySlots": ["hat", "necklace"],
  "colorChannels": 2, "defaultColors": [30, 4]
}
```

Relationships: `PetState`; at most 3 active pets (`Island.activePets`). No gambling: `friendship` is always a cumulative counter, never "in a row".

#### 4.1.12 NPC

```ts
interface NPC extends ContentBase {
  role: "visitor" | "merchant" | "master" | "artist" | "scientist" | "musician" | "explorer" | "child" | "guest";
  appearance: { parts: Partial<Record<Slot, ContentId>>; colors: Partial<Record<Slot, ColorIx[]>>; variationSeed?: number };
  home?: ContentId;                   // linked building
  schedule: { phase: "sunrise"|"day"|"sunset"|"night"; want: InteractionPoint["kind"]; tag?: string }[]; // schedule rows
  requests?: { id: string; objectives: Objective[]; rewards: Reward[]; picture: string; weight: number }[];
  story?: ContentId[];                // 5-step story quests
  voice: string;                      // mumble-language voice set
  arrival: "boat" | "walk" | "balloon";
}
```

```json
{
  "id": "npc.visitor.sailor_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["npc", "visitor"],
  "nameKey": "npc.visitor.sailor_01.name", "origin": "base",
  "unlock": { "type": "building", "id": "bld.community.cafe_01" }, "role": "visitor",
  "appearance": { "parts": { "hair": "cpart.hair.short_02", "top": "cpart.top.stripe_01", "hat": "cpart.hat.sailor_01" },
                  "colors": { "top": [14, 2] }, "variationSeed": 7 },
  "home": "bld.community.cafe_01",
  "schedule": [ { "phase": "day", "want": "sit", "tag": "cafe" }, { "phase": "sunset", "want": "look", "tag": "sea_view" } ],
  "requests": [ { "id": "r1", "picture": "deco.garden.bench_01", "weight": 10,
      "objectives": [ { "type": "place", "mode": "state", "tag": "bench", "count": 1 } ],
      "rewards": [ { "kind": "currency", "id": "cur.soft.sikke_01", "n": 40 } ] } ],
  "story": ["qst.story.sailor_01", "qst.story.sailor_02"], "voice": "mumble_low", "arrival": "boat"
}
```

Relationships: `NpcState` (friendship, story step, pending request); simulation model in docs/20.

#### 4.1.13 Collection

```ts
interface Collection extends ContentBase {
  kind: "furniture" | "decor" | "clothing" | "hair" | "pet" | "building" | "material" | "theme" | "music"
      | "discovery" | "achievement" | "creation";
  pages: { page: number; entries: ContentId[]; rewards: Reward[]; pictureKey: string }[];
  dynamic?: "player_creations";       // Creations page: entries come from player state
}
```

```json
{
  "id": "col.deco.garden_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["collection"],
  "nameKey": "col.deco.garden_01.name", "origin": "base", "kind": "decor",
  "pages": [ { "page": 1, "pictureKey": "col_garden_1",
      "entries": ["deco.garden.bench_01", "deco.garden.lamp_01", "deco.garden.fence_01", "deco.garden.pot_01"],
      "rewards": [ { "kind": "cp", "n": 25 }, { "kind": "currency", "id": "cur.premium.inci_01", "n": 5 },
                   { "kind": "cpart", "id": "cpart.hat.straw_01" } ] } ]
}
```

Relationships: the `CollectionState.found` set; the rule for when an entry counts as "found" depends on its kind (placed, produced, discovered), docs/26.

#### 4.1.14 Theme

```ts
interface Theme extends ContentBase {
  swaps: { ground: Record<string, string>; tree: Record<string, string>; water: string; sky: string; fogColor: ColorIx };
  lut: Record<"sunrise"|"day"|"sunset"|"night", string>; // color curve key
  ambience: { musicLayer: string; ambientKey: string };
  paid?: ContentId;
  perParcel: true;                    // can be applied per parcel
}
```

```json
{ "id": "thm.biome.tropic_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["theme", "tropic"],
  "nameKey": "thm.biome.tropic_01.name", "origin": "base",
  "swaps": { "ground": { "grass": "grass_tropic", "sand": "sand_white" }, "tree": { "tree_generic": "palm" },
             "water": "water_turquoise", "sky": "sky_tropic", "fogColor": 61 },
  "lut": { "sunrise": "lut_tropic_a", "day": "lut_tropic_b", "sunset": "lut_tropic_c", "night": "lut_tropic_d" },
  "ambience": { "musicLayer": "layer_tropic", "ambientKey": "amb_waves" }, "perParcel": true }
```

Relationships: `Island.parcels[].theme`. A theme does not touch placement or progression; it is only an asset swap table.

#### 4.1.15 Purchase

```ts
interface Purchase extends ContentBase {
  productId: string;                  // identical in both stores ("iap.pack.founder_01")
  type: "non_consumable";             // the only value in 1.0; "consumable" | "subscription" in 1.5+
  grants: Reward[];                   // full contents list; shown as-is in the store
  section: "cosmetic" | "decor" | "theme" | "pet" | "creator" | "bundle" | "season" | "ticket";
  oneTime?: boolean;                  // Founder's Pack
  priceTier: string;                  // store price tier; the actual price is read from the store
  parentGate: true;                   // always true
  refundPolicy: "keep_placed" | "revoke_unplaced"; // on refund (plan item 72)
}
```

```json
{ "id": "iap.pack.founder_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["iap", "bundle"],
  "nameKey": "iap.pack.founder_01.name", "origin": "paid", "productId": "iap.pack.founder_01",
  "type": "non_consumable", "section": "bundle", "oneTime": true, "priceTier": "tier_5", "parentGate": true,
  "refundPolicy": "keep_placed",
  "grants": [ { "kind": "recipe", "id": "rcp.deco.founder_statue_01" }, { "kind": "cpart", "id": "cpart.hat.founder_01" },
              { "kind": "pet", "id": "pet.bird.canary_01" } ] }
```

Relationships: `Wallet.entitlements[]` and `PurchaseRecord`. `currency` (including Pearls) inside `grants` is forbidden in 1.0: there are no consumable products (V-E05).

### 4.2 Player state models

#### 4.2.1 SaveRoot (root of the save payload)

```ts
interface SaveRoot {
  meta: {
    saveVersion: number; contentVersion: string; appBuild: number;
    playerId: string; deviceId: string; deviceHistory: string[];   // previous deviceIds (restore from OS backup)
    playerHistory?: string[];       // previous playerIds changed by import (docs/39 §3.10)
    seq: number;                    // last applied command sequence
    nextUid: Uid;
    createdAt: WallMs; writtenAt: WallMs; playTimeMs: GameMs;
    sync: { vector: Record<string, number>; lastUploadedSeq: number | null };
    integrity: { prevHash: string; commandCount: number; earned: Record<string, number>; spent: Record<string, number>;
                 tampered?: boolean;       // HMAC did not match (docs/39 §3.2.2); no enforcement in 1.0
                 debugTouched?: boolean }; // save has seen a debug.* command (docs/51 §3.6)
    remoteContent: { manifestHash: string };
    rng: { seed: number; counter: number };                        // deterministic randomness state
    clock: { cycleMs: GameMs; dayCount: number; phaseOverride?: string; weatherOverride?: string }; // Sky Dial
  };
  idTable: ContentId[];
  player: Player; character: Character; inventory: Inventory; wallet: Wallet;
  islands: Island[];                // 1.0: length 1
  creations: Creation[]; blueprints: Blueprint[]; drawings: Drawing[]; palettes: Palette[];
  buildings: BuildingState[]; world: WorldState;
  quests: QuestState; collections: CollectionState; research: { done: number[] /* defIx */ };
  pets: PetState[]; npcs: NpcState[]; events: EventState[];
  social: { friends: Friend[]; visits: Visit[]; reactions: Reaction[]; blocked: string[] };
  purchases: PurchaseRecord[];
  trash: TrashEntry[];              // Recycle Bin (at most 200)
  undo: UndoEntry[];                // last 20 steps (docs/39, docs/46)
  journal: LogEntry[];              // Island Diary page records (photo file references)
  quarantine: QuarantineEntry[];    // docs/39 §3.8
  stats: Record<string, number>;    // achievement counters
}
```

The section order is fixed (for byte-identical rewrites, docs/39 §3.2).

#### 4.2.2 Player

```ts
interface Player {
  id: string;                       // = meta.playerId
  account: { kind: "local" } | { kind: "guest"; uid: string } | { kind: "linked"; uid: string; ageBand: "child" | "teen" | "adult" };
  displayName?: { text?: string; emblem: [number, number, number]; status: NameStatus }; // emblem: emb.* defIx
  settings: {
    locale: string; labels: boolean; voiceGuide: boolean;
    relaxations: ("freeTextNames" | "shareSheet" | "importExport")[]; // K14: Kid Mode is the default; relaxed item by item through the parent gate, reset with a single tap
    handed: "left" | "right"; textScale: number;   // 85..150
    reducedMotion: boolean; reducedEffects: boolean; highContrast: boolean; haptics: 0 | 1 | 2;
    volume: Record<"music"|"ambient"|"ui"|"build"|"character"|"env"|"event", number>; // 0..100
    quality: "auto" | "low" | "mid" | "high"; dragMode: "drag" | "tap_tap"; snapYaw15: boolean;
    watermark: boolean; seasonMode: "auto" | "north" | "south" | "fixed"; monthlySpendLimit?: number;
    backupNudge: boolean;
  };
  flags: Record<string, boolean>;   // tutorial steps, "new" badges seen
  tier: "easy" | "free" | "master"; // editor tier preference
}
type NameStatus = "local_ok" | "local_blocked" | "pending" | "approved" | "rejected" | "hidden";
```

```json
{ "id": "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", "account": { "kind": "local" },
  "displayName": { "text": "Deniz", "emblem": [12, 40, 7], "status": "local_ok" },
  "settings": { "locale": "tr", "relaxations": [], "labels": true, "voiceGuide": false, "handed": "right", "textScale": 100,
    "reducedMotion": false, "reducedEffects": false, "highContrast": false, "haptics": 2,
    "volume": { "music": 70, "ambient": 80, "ui": 80, "build": 90, "character": 80, "env": 80, "event": 80 },
    "quality": "auto", "dragMode": "drag", "snapYaw15": true, "watermark": true, "seasonMode": "auto", "backupNudge": true },
  "flags": { "tut.first_place": true }, "tier": "easy" }
```

Relationships: 1-1 `Character`, `Inventory`, `Wallet`; 1-n `Island`. Entitlements and currencies live in `Wallet`; there is no `Player.entitlements` (closed at G0, plan §7.3).

#### 4.2.3 Character

```ts
interface Character {
  body: { skin: ColorIx; proportions: 0 };       // 1.0: a single proportion set
  current: Outfit;
  outfits: Outfit[];                              // saved outfit slots (House L1–L5: 2/4/6/8/10)
  affinities: Record<AffinityId, { level: number; xp: number }>;  // 10 Affinities, level 1..10
  idleSet: string; walkSet: string; emotes: number[];             // unlocked emote defIx
  pos: Vec3U; yaw: Deg;                                           // position on the island
}
interface Outfit { name?: string; emblem?: [number, number, number];
                   parts: Partial<Record<Slot, number>>;          // defIx
                   colors: Partial<Record<Slot, ColorIx[]>>;
                   print?: { slot: Slot; drawingId: Uid }; }
type AffinityId = "curious" | "creative" | "sporty" | "musical" | "explorer" | "collector" | "builder" | "foodie" | "scientist" | "artist";
```

```json
{ "body": { "skin": 52, "proportions": 0 },
  "current": { "parts": { "hair": 3, "top": 8, "bottom": 11, "shoes": 14, "glasses": 21 },
               "colors": { "hair": [33], "top": [14, 2] }, "print": { "slot": "top", "drawingId": 1042 } },
  "outfits": [],
  "affinities": { "curious": { "level": 2, "xp": 30 }, "creative": { "level": 3, "xp": 12 }, "sporty": { "level": 1, "xp": 0 },
    "musical": { "level": 1, "xp": 5 }, "explorer": { "level": 2, "xp": 8 }, "collector": { "level": 1, "xp": 0 },
    "builder": { "level": 3, "xp": 40 }, "foodie": { "level": 1, "xp": 0 }, "scientist": { "level": 1, "xp": 0 }, "artist": { "level": 2, "xp": 3 } },
  "idleSet": "idle_default", "walkSet": "walk_default", "emotes": [70, 71], "pos": [40, -8, 0], "yaw": 180 }
```

Relationships: `parts` -> CharacterPart (ownership in `Inventory.cparts`); `print` -> Drawing. Personality ("highest 3") is derived, not saved.

#### 4.2.4 Inventory

```ts
interface Inventory {
  materials: Record<string, Count>;   // Resource defIx -> quantity; 0 <= n <= cap
  recipes: number[];                  // owned recipe defIx (sorted, unique)
  items: number[];                    // single unlocks (tokens)
  cparts: number[];                   // owned character parts
  favorites: number[]; recent: number[];   // catalog shelves (recent at most 24)
  seenNew: number[];                  // items whose "new" badge has been seen
  grants: string[];                   // idempotent reward keys
  nodes: Record<string, number>;      // resource node fill counters (refresh as you play)
  marketCycle: { refreshIx: number; bought: Record<string, Count> }; // Market shelf: refreshes every 150 EP (docs/24 §3.10), not daily
}
```

```json
{ "materials": { "5": 18, "6": 7, "9": 2 },
  "recipes": [20, 21, 25], "items": [], "cparts": [3, 8, 11, 14, 21], "favorites": [20], "recent": [20, 40, 41],
  "seenNew": [20, 21], "grants": ["qst.story.sailor_01#end"], "nodes": { "tree@3": 4 },
  "marketCycle": { "refreshIx": 12, "bought": { "5": 6 } } }
```

Relationships: stock counts exist only for materials (here) and currencies (`Wallet.currencies`). Decor/parts are not tracked as stock; this way the "duplication bug" class only has to be checked on `materials` (cannot go negative, cannot exceed the cap).

#### 4.2.5 Wallet

```ts
interface Wallet {
  authority: "local" | "server";
  currencies: Record<string, Count>; // key = Currency defIx as a string: Coins, Inspiration, Pearls, event tokens
  entitlements: { id: number /* Purchase defIx */; source: "store" | "server" | "club"; at: WallMs }[]; // the cache never expires; refreshed silently while online
  ledger: { seq: number; kind: "earn" | "spend" | "refund"; n: Count; reason: string; at: GameMs }[]; // last 200
  pendingUndo?: { ledgerSeq: number; untilPlayMs: GameMs };   // 3-minute undo window for spending Pearls (in play time)
}
```

The single write path is the `wallet.*` and `economy.*` commands (docs/46 §3.7). In 1.5 Pearls and entitlements switch to a server-authoritative implementation; the values inside `SaveRoot` become a cache. `pendingUndo` is a safety delay; it does not violate the K15 "zero timers" rule.

#### 4.2.6 Island, IslandZone, IslandObject

```ts
interface Island {
  id: Uid; kind: "home" | "second" | "seasonal";     // 1.0: home only
  name: { text?: string; emblem: [number, number, number]; status: NameStatus };
  visibility: "private" | "friends" | "public";
  level: number; cp: number;                         // AS (Island Level) 1..40, Liveliness Points
  parcels: Parcel[];
  terrain: TerrainChunk[];                           // per parcel
  zones: IslandZone[];
  objects: IslandObjectTuple[];                      // compact array; see below
  objectExtra: Record<string, ObjectExtra>;          // key = uid; only objects with extra state
  activePets: Uid[];                                 // at most 3
  detail: { used: number; cap: number };             // Detail Points; used is derived, written for auditing
  uniqueSeen: number[];                              // set of unique defIx that already gave CP
  layouts?: { name: string; snapshotRef: string }[]; // backup layouts (1.1)
}
interface Parcel { px: ParcelI; pz: ParcelI; order: number; theme?: number; discovery?: { defIx: number; found: boolean } }
interface TerrainChunk { px: ParcelI; pz: ParcelI;
  height: string;   // 64 cells, 3 bits per cell packed, base64 (24 bytes)
  paint: string;    // 64 cells, 1 byte ground paint index per cell, RLE + base64
  ramps?: number[]; // ramp edge bits
}
interface IslandZone { id: Uid; label: { text?: string; emblem: [number, number, number]; status: NameStatus };
  tag: string;                      // music/ambience key ("sport", "garden"); no bonus
  cells: string;                    // cell set, RLE bit mask (in parcel order)
  color: ColorIx; }
// Compact object record: MessagePack array, no field names. ~24-40 bytes.
type IslandObjectTuple = [
  uid: Uid, ref: number,            // ref >= 0: idTable index (Item|Decoration|Building); ref < 0: -(creationId)
  x: U, y: U, z: U, yaw: Deg, tilt: Tilt,
  sx: ScaleQ, sy: ScaleQ, sz: ScaleQ,
  c0: ColorIx, c1: ColorIx, c2: ColorIx,
  flags: number                     // bit0 locked, bit1 hidden, bit2 temporary (event), bit3 legacy, bit4 returned from quarantine
];
interface ObjectExtra { group?: Uid; pattern?: { defIx: number; scaleQ: ScaleQ; color: ColorIx };
  handles?: Record<string, number>; drawingId?: Uid; zone?: Uid; parent?: Uid /* object whose surface it sits on */;
  link?: { kind: "fence" | "path"; next?: Uid } }
```

```json
{
  "id": 1, "kind": "home",
  "name": { "text": "Rüya Adası", "emblem": [12, 40, 7], "status": "local_ok" }, "visibility": "private",
  "level": 5, "cp": 910,
  "parcels": [ { "px": -1, "pz": -1, "order": 0 }, { "px": 0, "pz": -1, "order": 1 }, { "px": -1, "pz": 0, "order": 2 },
               { "px": 0, "pz": 0, "order": 3 }, { "px": 1, "pz": 0, "order": 4, "theme": 90, "discovery": { "defIx": 95, "found": true } } ],
  "terrain": [ { "px": 0, "pz": 0, "height": "kkmSSZJJkkmSSZJJkkmSSZJJkkmSSZJJ", "paint": "QAE=" } ],
  "zones": [ { "id": 301, "label": { "emblem": [3, 18, 9], "status": "local_ok" }, "tag": "garden", "cells": "AAgQ", "color": 27 } ],
  "objects": [
    [1001, 20, 40, 0, 24, 90, 0, 4, 4, 4, 22, 9, 0, 0],
    [1002, 31, -24, 0, -8, 0, 0, 4, 4, 4, 18, 0, 0, 0],
    [1003, -17, 72, 0, 40, 45, 0, 4, 4, 4, 0, 0, 0, 0]
  ],
  "objectExtra": { "1001": { "zone": 301 } },
  "activePets": [], "detail": { "used": 47, "cap": 300 }, "uniqueSeen": [20, 31]
}
```

(`"Rüya Adası"` in the example is a player-chosen island name, "Dream Island".)

Relationships: `ref >= 0` -> content definition; `ref < 0` -> `Creation.id`. A building object's level is in `BuildingState`. The object array is kept in ascending `uid` order (deterministic writes). Chunk membership is derived with `floor(x/16/8), floor(z/16/8)`.

#### 4.2.7 BuildingState

```ts
interface BuildingState { objectUid: Uid; defIx: number; level: number; spec?: string; skin?: number;
                          counters?: Record<string, number>; }  // e.g. number of requests completed at the cafe
```

```json
{ "objectUid": 1002, "defIx": 31, "level": 2, "counters": { "crafted": 14 } }
```

There is no `timer` field (K15).

```ts
interface WorldState {                // plan §7.3; the day cycle is owned by docs/08
  dayPhase: "dawn" | "day" | "dusk" | "night";
  weather: "clear" | "rain" | "snow" | "fog";
  actors: { kind: "player" | "npc" | "pet"; id: string; pos: [number, number, number]; activity?: string }[];
}
```

It is kept as `SaveRoot.world: WorldState`; `meta.clock` carries the cycle counter, and `WorldState` carries the current phase/weather/actors.

The upgrade command increments the `level` value in a single operation; the animation is on the render side and is not part of the state.

#### 4.2.8 Creation

```ts
interface Creation {
  id: Uid;
  name?: string;                                    // text <= 24 graphemes (optional)
  emblem: [number, number, number];                 // plan §7.3 Creation.emblem; can stand in for the name
  nameStatus: NameStatus;
  desc?: { text: string; status: NameStatus };      // 1.1, <= 80 graphemes
  visibility: "private" | "friends" | "public"; publish: null | { pubId: string; at: WallMs };
  state: "draft" | "finished";                      // draft: may have unsupported parts; cannot be placed on the island
  tier: "easy" | "free" | "master";                 // tier it was built in (informational)
  box: Size3U;                                      // bounding box; <= 128x192x128 U (Master Work 256x320x256)
  parts: CreationPartTuple[];
  partExtra: Record<string, PartExtra>;             // key = part index
  graph: [a: number, b: number, kind: 0 | 1, sa: number, sb: number][]; // kind 0 socket, 1 surface contact; sa/sb socket index or -1
  grounded: number[];                               // indices of parts touching the ground (BFS roots)
  budget: { parts: number; detail: number; moving: number };  // moving <= 8
  bakedHash: string;                                // bake cache key (parts + content ver digests)
  thumbRef?: string;                                // cache file; regenerated if lost
  health: { unsupported: number; coplanar: number };// informational; no penalty
  fromAsset?: number;                               // which ready-made object it was derived from via "Aç ve değiştir" ("Open and change")
  interaction?: InteractionPoint[];                 // 1.1 (Living Creation): sit/light/sound points assigned by the player (at most 4)
  createdAtPlayMs: GameMs; editedSeq: number;
}
type CreationPartTuple = [
  ref: number,                      // >= 0 idTable (part); < 0 -(creationId) module
  x: U, y: U, z: U, yaw: Deg, tilt: Tilt, sx: ScaleQ, sy: ScaleQ, sz: ScaleQ,
  c0: ColorIx, c1: ColorIx, c2: ColorIx, group: number, flags: number // bit0 locked, bit1 hidden, bit2 moving
];
interface PartExtra { handles?: Record<string, number>; pattern?: { defIx: number; scaleQ: ScaleQ; color: ColorIx };
                      behavior?: { defIx: number; params: Record<string, number>; trigger: "always" | "tap" | "night" | "near" };
                      drawingId?: Uid; assetVer: number; }
```

```json
{
  "id": 2001, "name": "Rüya Fenerim", "emblem": [12, 40, 7], "nameStatus": "local_ok",
  "visibility": "private", "publish": null, "state": "finished", "tier": "easy", "box": [32, 96, 32],
  "parts": [
    [40, 0, 0, 0, 0, 0, 8, 4, 8, 18, 0, 0, 0, 0],
    [41, 0, 16, 0, 0, 0, 4, 12, 4, 3, 0, 0, 0, 0],
    [41, 0, 64, 0, 0, 0, 4, 4, 4, 9, 0, 0, 0, 0],
    [44, 0, 80, 0, 0, 0, 4, 4, 4, 44, 0, 0, 0, 4]
  ],
  "partExtra": { "3": { "assetVer": 1, "behavior": { "defIx": 60, "params": { "rpm": 6 }, "trigger": "night" } } },
  "graph": [ [0, 1, 0, 0, 1], [1, 2, 0, 0, 1], [2, 3, 0, 0, 1] ], "grounded": [0],
  "budget": { "parts": 4, "detail": 5, "moving": 1 }, "bakedHash": "b3:9f2c41aa7d0e",
  "health": { "unsupported": 0, "coplanar": 0 }, "createdAtPlayMs": 1560000, "editedSeq": 8841
}
```

(`"Rüya Fenerim"` in the example is a player-chosen creation name, "My Dream Lantern".)

Invariants: if `state:"finished"`, every part is reachable from the `grounded` roots through `graph`, or its definition is `selfSupported`; module depth <= 3 and no cycles; `budget.parts` <= Workshop capacity; `moving` <= 8. Although `graph` can be derived, it is saved (plan §4.9) and compared on load with the recomputed one; if they differ, the recomputed one wins and the difference is written to the diagnostics log.

Relationships: `IslandObject.ref < 0` -> Creation; if a deleted Creation is in use on the island, the delete command is rejected, or the Creation goes to the Recycle Bin together with the objects that use it.

#### 4.2.9 Blueprint

```ts
interface Blueprint {
  id: Uid; formatVer: number; contentVer: string;
  name: { text?: string; emblem: [number, number, number]; status: NameStatus };
  origin: { kind: "self" } | { kind: "import"; authorTag: string; importedAtPlayMs: GameMs } | { kind: "builtin"; id: ContentId };
  visibility: "private" | "friends" | "public"; publish: null | { pubId: string; at: WallMs };
  ids: ContentId[];                 // embedded ID table: the blueprint is self-contained
  parts: { a: number /* ids index */; v: number /* assetVer */; p: Vec3U; r: [Deg, Tilt]; s: [ScaleQ, ScaleQ, ScaleQ];
           c: ColorIx[]; g: number; h?: Record<string, number>; b?: PartExtra["behavior"]; d?: number /* drawing index */ }[];
  modules?: Blueprint[];            // nested modules embedded (depth <= 3)
  drawings?: { w: 64; h: 64; data: string }[];
  graph: Creation["graph"]; budget: Creation["budget"]; box: Size3U;
  thumb: string;                    // 64x64 palette-indexed thumbnail, base64 (<= 600 bytes)
  hash: string;                     // content digest (parts + modules + drawings), first 16 bytes of BLAKE3 in hex
  favorite?: boolean; shelf?: number; // order on the Workshop blueprint shelf
}
```

```json
{ "id": 3001, "formatVer": 1, "contentVer": "1.0.0",
  "name": { "text": "Rüya Fenerim", "emblem": [12, 40, 7], "status": "local_ok" },
  "origin": { "kind": "self" }, "visibility": "private", "publish": null,
  "ids": ["part.basic.block_01", "part.basic.cylinder_01", "part.basic.cone_01"],
  "parts": [ { "a": 0, "v": 1, "p": [0, 0, 0], "r": [0, 0], "s": [8, 4, 8], "c": [18], "g": 0 },
             { "a": 1, "v": 1, "p": [0, 16, 0], "r": [0, 0], "s": [4, 12, 4], "c": [3], "g": 0 },
             { "a": 2, "v": 1, "p": [0, 80, 0], "r": [0, 0], "s": [4, 4, 4], "c": [44], "g": 0,
               "b": { "defIx": 0, "params": { "rpm": 6 }, "trigger": "night" } } ],
  "graph": [ [0, 1, 0, 0, 1], [1, 2, 0, 0, 1] ], "budget": { "parts": 3, "detail": 4, "moving": 1 },
  "box": [32, 96, 32], "thumb": "iVBORw0K...", "hash": "7c1e5a90b2d44f08a1c3e9d2f6b7a011" }
```

Relationships: Blueprint = a portable snapshot of a Creation; IDs are **text**, not indices (it cannot depend on another device's `idTable`). Export: MessagePack + deflate -> text code/QR/file (docs/30). Import validation: `formatVer` -> schema -> `hash` -> ID resolution (same version -> remap -> legacy mesh -> gray placeholder) -> budget -> support graph. To build it, the player must own the recipes of the special parts; missing ones are listed.

#### 4.2.10 Drawing and Palette

```ts
interface Drawing { id: Uid; w: 64; h: 64; data: string;   // palette-indexed, RLE + base64; typically 200-600 bytes
                    usedBy: number; createdAtPlayMs: GameMs; status: NameStatus; } // visual UGC also carries a status
interface Palette { id: Uid; name?: string; colors: ColorIx[]; } // 1..12 colors
```

#### 4.2.11 QuestState, CollectionState, EventState

```ts
interface QuestState {
  active: { defIx: number; step: number; progress: number[]; startedSeq: number }[];  // at most QUEST_ACTIVE_MAX
  done: number[];                       // completed defIx
  dailyOffer: { dayCount: number; offers: number[]; taken: number[] };  // in-game day; no streak, does not accumulate
  hudPinned?: number;
}
interface CollectionState { found: number[]; pagesClaimed: string[] /* "<colDefIx>:<page>" */; }
interface EventState { defIx: number; year: number; tokens: Count; chainStep: number; shopBought: number[];
                       converted: boolean; }
```

```json
{ "active": [ { "defIx": 110, "step": 0, "progress": [0], "startedSeq": 8800 } ], "done": [100, 101, 109],
  "dailyOffer": { "dayCount": 12, "offers": [140, 141, 146], "taken": [140] }, "hudPinned": 110 }
```

#### 4.2.12 PetState, NpcState

```ts
interface PetState { defIx: number; name?: { text?: string; emblem: [number, number, number]; status: NameStatus };
                     friendship: { step: number; progress: number[] }; owned: boolean;
                     accessories: Partial<Record<Slot, number>>; colors: ColorIx[]; }
interface NpcState { defIx: number; met: boolean; friendship: number; storyStep: number;
                     request?: { id: string; progress: number[]; offeredSeq: number }; }
```

Position and current behavior are not saved; they are computed from the schedule row and the game clock (plan §3.6).

#### 4.2.13 Friend, Visit, Reaction (empty in 1.0; schema fixed)

```ts
interface Friend { playerId: string; addedVia: "qr" | "code"; addedAt: WallMs; tag: string;   // emblem label instead of a nickname
                   emblem: [number, number, number]; status: "pending_parent" | "active" | "blocked";
                   lastSnapshotHash?: string; }
interface Visit { id: string; direction: "out" | "in"; otherPlayerId: string | null;   // null: built-in sample island / imported file
                  source: "builtin" | "file" | "online"; islandRef: string; snapshotHash: string;
                  atPlayMs: GameMs; at: WallMs; photos: number; savedBlueprints: number[]; }
interface Reaction { id: string; fromPlayerId: string; toPlayerId: string; target: { kind: "island" | "creation"; id: string; pos?: Vec3U };
                     sticker: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;   // 8 ready-made stickers
                     at: WallMs; seen: boolean; }
```

```json
{ "friends": [], "reactions": [], "blocked": [],
  "visits": [ { "id": "v-000001", "direction": "out", "otherPlayerId": null, "source": "builtin",
                "islandRef": "ex.island.cozy_01", "snapshotHash": "a41f09c2", "atPlayMs": 3240000, "at": 1790000000000,
                "photos": 1, "savedBlueprints": [] } ] }
```

Relationships: `Visit.islandRef` points to an `IslandSnapshot`. In 1.0 only `source: builtin | file` is written; this way the "visit" quest objective (`visit_island`) works offline.

#### 4.2.14 IslandSnapshot (export and visit payload)

```ts
interface IslandSnapshot {
  formatVer: number; contentVer: string; saveVersion: number;
  owner: { playerId: string; emblem: [number, number, number]; nameText?: string; nameStatus: NameStatus };
  ids: ContentId[];                  // embedded ID table
  island: Island;                    // includes objects/terrain/zones; refs re-indexed against ids
  buildings: BuildingState[];
  creations: Creation[];             // only those used on the island + their modules
  drawings: Drawing[];
  character: Pick<Character, "body" | "current" | "pos" | "yaw">;
  pets: Pick<PetState, "defIx" | "accessories" | "colors">[];
  clock: SaveRoot["meta"]["clock"];
  thumb: string; stats: { level: number; objects: number; playTimeMs: GameMs };
}
```

Inventory, wallet, quest and purchase data are **not** in this payload. The full backup file (`.minik`) carries this payload as the `island` section and the remaining state as a separate `profile` section (docs/39 §3.10).

#### 4.2.15 PurchaseRecord, TrashEntry, UndoEntry, QuarantineEntry, LogEntry

```ts
interface PurchaseRecord { defIx: number; productId: string; store: "appstore" | "play" | "fake";
  state: "pending" | "owned" | "refunded" | "revoked"; txIdHash: string;   // digest of the store transaction ID; the raw ID is not kept
  at: WallMs; grantedKeys: string[]; }
interface TrashEntry { id: Uid; kind: "objects" | "creation" | "blueprint" | "drawing"; payload: unknown; // the related model itself
  refund: Cost; atPlayMs: GameMs; at: WallMs; label: { emblem?: [number, number, number]; defIx?: number }; }
interface UndoEntry { gestureId: number; labelKey: string; inverse: [type: string, payload: unknown][]; scope: "island" | "editor"; }
interface QuarantineEntry { id: Uid; kind: "object" | "creation" | "blueprint" | "drawing" | "zone"; reason: string;
  raw: unknown; atSeq: number; at: WallMs; resolved?: "restored" | "discarded"; }
interface LogEntry { page: number; photoRef: string; atPlayMs: GameMs; level: number; caption?: { text: string; status: NameStatus }; }
```

### 4.3 Size estimates (raw MessagePack, before compression)

| Section | Unit size | 1.0 typical (casual, 30 days) | 1.0 cap |
|---|---|---|---|
| `IslandObjectTuple` | 24–40 bytes | 1,200 objects = ~40 KB | 5,000 objects = ~200 KB |
| `TerrainChunk` | ~60–120 bytes | 24 parcels = ~2 KB | 36 parcels = ~4 KB |
| `Creation` (~22 bytes per part + graph) | 150 parts = ~5 KB | 40 creations = ~80 KB | 200 creations = ~1 MB |
| `Blueprint` | 2–4 KB (compressed) | 30 blueprints = ~90 KB | 200 blueprints = ~800 KB |
| `Drawing` | 0.2–0.6 KB | 20 = ~8 KB | 200 = ~120 KB |
| Inventory + quests + collections | — | ~6 KB | ~20 KB |
| Total raw | — | ~230 KB | ~2.2 MB |
| After deflate (expected 3–4x) | — | ~70 KB | ~700 KB |

The numbers will be measured and verified with the synthetic island generator (docs/51).

## 5. Error cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Unknown `ContentId` (in the save) | content pack missing, old version, corrupt table | IDs are never deleted; `remapTo` | `idTable` resolution on load | remap -> legacy mesh -> gray placeholder; the object stays in place, `flags.bit3` |
| Field value outside the schema (e.g. `tilt = 9`) | corrupt bytes, tampering | enum/range schema | Zod parsing | only that item goes to quarantine (docs/39 §3.8) |
| `ScaleQ` outside its class (12 under LIMITED) | content `scaleClass` changed | content `ver` bump + migration note | sanity check | clamp to the nearest allowed value, write to the log |
| Object outside the open parcels | corrupt parcel data, old bug | the validator does not write an invalid candidate | sanity check on load | the object is taken into the inventory with "Sakla" ("Store") (materials refunded), picture info shown to the player |
| `Creation.graph` does not match the parts | partial write, migration bug | the graph is derivable | recompute + compare on load | the recomputed one is used; if parts stay unsupported, `state:"draft"` |
| Module cycle (A contains B; B contains A) | maliciously crafted imported blueprint | command validation | depth/cycle scan on load | the part that creates the cycle goes to quarantine |
| `uid` collision | corrupt `nextUid` | the counter is incremented in one place only | set check on load | the colliding one gets a new `uid`, references are updated; `nextUid = max + 1` |
| Negative/above-cap material | bug, tampering | command precondition | sanity check | clamp to the `[0, cap]` range, note in the `integrity` counter |
| Unknown `Objective.type` | newer content, older code | content `since` + minimum app version | evaluation | the quest is hidden, progress is kept |
| Content definition `ver` went up, save carries an old `assetVer` | recipe changed | `compat` note in the definition | `partExtra.assetVer < ver` | handle/socket mapping via remap; bakedHash invalid -> re-bake |
| Unknown top-level field | written by a newer app | `passthrough` | — | the field is kept, not touched |
| Non-empty `friends[]` in 1.0 | tampering or a rolled-back online version | no commands while the flag is off | load | the field is stored as-is, the UI does not show it |

## 6. Tests and acceptance criteria

- For every schema, at least 1 valid and 3 invalid examples (out of range, missing required field, wrong type) as unit tests (docs/49 §3.2).
- **Every example JSON** in this file passes the matching Zod schema in the `docs-examples` test; if the doc and the schema diverge, CI breaks.
- Property-based: randomly generated valid `SaveRoot` -> encode -> decode -> encode is byte-identical.
- No schema has a bare `z.number()`; all are `.int()` + range (lint rule `schema/int-only`, docs/46 §3.9).
- No schema has a field named `timer|cooldown|finishAt|readyAt|expiresAt` (except `Event.window` and `Wallet.pendingUndo`, both explicitly on the exception list).
- The measured average size of `IslandObjectTuple` is <= 40 bytes (on a synthetic island with 5,000 objects).
- Referential integrity test: in the sample content pack, every reference (`recipe`, `remapTo`, `unlocks`, `entries`, `grants`) points to an existing definition.
- 1.5 readiness test: a synthetic save with `Friend`, `Visit`, `Reaction` filled in loads in the 1.0 build, is rewritten, and the fields are kept byte-identical.

## 7. Dependencies

docs/39 (save container, quarantine, migration), docs/46 (commands, event bus, wallet isolation), docs/48 (definition files, validator, manifest, remap), docs/08–09 (parcel), docs/10–11 (building level tables), docs/12–13 (slot, zone bits, fitting), docs/14–15 (editor, socket types, collision matrix), docs/17 (terrain level height), docs/22–24 (recipe, resource, economy numbers), docs/26–28 (collection, quest, event), docs/29, 40 (meaning of online fields), docs/35 (palette indices).

Conflicts with and gaps in the plan (G0 status):

| # | Topic | Resolution |
|---|---|---|
| 1 | `BuildingState` timer field | Closed at G0: `BuildingState{level, spec}`, no timer field |
| 2 | Where entitlements live | Closed at G0: `Wallet{currencies, entitlements}` is a separate module; no `Player.entitlements` |
| 3 | `Research` model | Closed at G0: `Research` 4.1.8; the tree is owned by `docs/65` |
| 4 | `.minik` is called `IslandSnapshot` (visit payload); a full backup also needs inventory/quests | the container has two sections: `island` + `profile` (docs/39) |
| 5 | Blueprint shelf 10/30 (§3.4) vs 200 local blueprint slots (§4.11) | `Blueprint.shelf` = quick-access order on the Workshop shelf (10/30); total local storage 200 |
| 6 | Coins -> materials limit | Closed at G0: the Market shelf stock refreshes as you play (EP), not "daily" (docs/24 §3.10); `marketCycle` counts the EP cycle |
| 7 | Pearls "3-minute undo" window | Closed at G0: it is a safety delay and does not violate K15; measured in play time (`GameMs`), no counter is shown |
| 8 | Height per terrain level is not in the plan | `TERRAIN_STEP_U` is finalized in docs/17 (proposal §8) |
| 9 | Parcel coordinate origin/sign unclear; the island grows in every direction | signed parcel index, origin at the center of the starting block |
| 10 | Hemisphere difference in events (item 24) has no counterpart in the schema | `Event.window.hemisphereFlip` + `settings.seasonMode` |

## 8. New constants (proposal)

| Name | Value | Description |
|---|---|---|
| `CELL_U` | 16 | plan K8; named here |
| `PARCEL_CELLS` | 8 | plan §3.1 |
| `PARCEL_RANGE_1_0` | -3..2 | 6x6 parcels, signed |
| `PARCEL_RANGE_2_0` | -6..5 | 12x12 parcels |
| `TERRAIN_STEP_U` | 8 (0.5 m) | terrain level height; finalized by docs/17 |
| `SCALEQ_MIN / MAX` | 1 / 12 | 0.25..3.0 |
| `SCALEQ_LIMITED` | 3..6 | 0.75..1.5 uniform |
| `TILT_VALUES` | 6 | number of up-facing axes |
| `COLOR_IX_MAX` | 255 | palette atlas index |
| `TAGS_MAX` | 16 | tags per definition |
| `CONDITION_DEPTH_MAX` | 3 | all/any/not nesting depth |
| `CONDITION_CHILDREN_MAX` | 8 | number of all/any children |
| `OBJECTIVE_MAX_COUNT` | 30 | counter cap for a single objective; verified with the economy simulator |
| `QUEST_ACTIVE_MAX` | 12 | quests open at the same time |
| `SOCKETS_MAX` | 24 | sockets per definition |
| `INTERACTION_POINTS_MAX` | 8 | per definition; player assignment on a creation is 4 |
| `HANDLES_MAX` | 6 | shape handles per part |
| `MODULE_DEPTH_MAX` | 3 | nested creation depth |
| `REMAP_CHAIN_MAX` | 4 | remap chain length |
| `DETAIL_COST_MAX` | 40 | Detail Points cap of a single definition (buildings excluded) |
| `CP_VALUE_MAX` | 60 | CP value cap of a single definition; verified with the simulator |
| `WALLET_LEDGER_KEEP` | 200 | last wallet transactions kept |
| `RECENT_MAX` | 24 | recently used shelf |
| `NAME_MAX_GRAPHEMES` | 24 (name), 80 (description) | plan §3.12 |
| `EMBLEM_LEN` | 3 | number of emblem pictograms |
| `DRAWING_SIZE` | 64x64 | plan §4.11 |
| `THUMB_BP_BYTES_MAX` | 600 | thumbnail inside a blueprint |
| `BLUEPRINT_LOCAL_MAX` | 200 | plan §4.11 |
| `STICKER_COUNT` | 8 | ready-made reaction stickers |
