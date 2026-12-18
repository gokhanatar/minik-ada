/**
 * Routing table for building action keys (docs/66 İP-18). Pure data: read by both the compiler
 * (key without a handler = error, V-B05) and the game (`features/buildings/actions.ts`).
 * Format: "panel:<target>" opens a panel, "view:<sub>" opens a sub-screen of the building panel,
 * "act:<anim>[,<anim>]" walks the character to the building's interaction point (`life.doActivity`;
 * comma = preference order), "defer" is deferred to 1.1 (docs/adr/0007) and not drawn in the panel.
 */

export const PANEL_TARGETS = ["me", "sky", "terrain", "shop", "editor", "editor.free", "photo", "world.theme", "world.event", "world.map", "book.quests", "book.collection", "minigame.fish", "minigame.shell", "minigame.rhythm", "minigame.pads", "minigame.studio"] as const;
export const VIEW_TARGETS = ["craft", "research", "market", "skin", "specialize"] as const;

export type BuildingActionRoute =
  | { via: "panel"; target: (typeof PANEL_TARGETS)[number] }
  | { via: "view"; target: (typeof VIEW_TARGETS)[number] }
  | { via: "act"; anims: string[] }
  | { via: "defer" };

export const BUILDING_ACTION_ROUTES: Readonly<Record<string, string>> = {
  // Music Studio
  rhythm_game: "panel:minigame.rhythm",
  music_layers: "panel:minigame.studio",
  play_records: "act:play_music",
  jam_session: "act:play_music",
  zone_music: "panel:minigame.studio",
  "concert_stage.mini_concert": "act:play_music",
  "recording_room.record_sound": "panel:minigame.pads",
  island_song: "panel:minigame.studio",
  // Ortak
  specialize: "view:specialize",
  // Kafe
  take_request: "act:eat",
  prepare_treat: "act:cook,eat",
  daily_menu: "act:eat",
  "patisserie.decorate_cake": "act:cook,eat",
  "tea_garden.tea_service": "act:eat,sit",
  special_feast: "act:eat",
  // Pazar
  sell_surplus: "view:market",
  buy_from_trader: "view:market",
  place_order: "view:market",
  "antique_shop.buy_antiques": "view:market",
  "material_exchange.trade": "view:market",
  market_day: "view:market",
  // Meydan
  weekly_theme: "panel:world.theme",
  start_event: "panel:world.event",
  event_shop: "panel:shop",
  exhibit_creation: "defer",
  "festival_ground.decorate": "panel:world.event",
  "art_square.hang_drawing": "act:sketch",
  island_festival: "panel:world.event",
  // Ev
  wardrobe: "panel:me",
  sleep: "act:sleep",
  outfit_save: "panel:me",
  porch_sit: "act:sit,rest",
  host_guest: "act:host",
  balcony_view: "act:sit,rest",
  "garden_house.veranda_breakfast": "act:sit",
  "tower_house.tower_photo": "panel:photo",
  "tower_house.mannequin": "panel:me",
  home_gathering: "act:host",
  night_windows: "defer",
  // Master's Hut
  milestone_project: "panel:book.quests",
  skin_apply: "view:skin",
  bulk_move: "defer",
  "stone_mason.flatten_area": "panel:terrain",
  "wood_master.bridge_variants": "act:build",
  layout_slots: "defer",
  // Depo
  storage_view: "act:bld_look,shelve",
  bulk_store: "act:shelve",
  set_shelf: "act:shelve",
  "pantry.cafe_delivery": "act:shelve",
  "mine.project_delivery": "act:shelve",
  overflow_chest: "act:shelve",
  // Workshop
  craft: "view:craft",
  creation_editor: "panel:editor",
  free_workshop: "panel:editor.free",
  drawing_board: "panel:editor",
  duplicate_mirror: "panel:editor",
  blueprint_save: "panel:editor",
  disassemble: "act:craft",
  "carpenter.carve_parts": "view:craft",
  "smith.forge_parts": "view:craft",
  symmetry_mode: "panel:editor",
  // Laboratuvar
  make_glass: "view:craft",
  surface_effects: "defer",
  experiment: "act:experiment",
  "alchemy.colored_glass": "view:craft",
  "mechanics.mechanism_parts": "view:craft",
  mirror_chrome: "defer",
  experiment_log: "panel:book.collection",
  // Library
  read: "act:read",
  research: "view:research",
  story_listen: "act:sit,read",
  idea_card: "act:read",
  "archive.map_view": "panel:world.map",
  "reading_garden.read_together": "act:read,sit",
  own_book: "act:read",
  // Observatory
  sky_dial_phase: "panel:sky",
  stargaze: "act:stargaze",
  sky_dial_weather: "panel:sky",
  constellations: "panel:book.collection",
  "star_house.night_sky_preset": "panel:sky",
  "weather_station.weather_event": "panel:sky",
  sky_event: "panel:sky",
  // Sports Field
  play_ball: "act:ball",
  field_surface: "panel:terrain",
  play_together: "act:ball,exercise",
  "athletics_track.run": "act:exercise",
  "gymnastics_hall.jump_balance": "act:exercise",
  parkour: "act:exercise",
  // Garden
  gather_fiber: "act:garden",
  seed_collection: "panel:book.collection",
  seed_select: "act:garden",
  plant_brush: "panel:terrain",
  water_beds: "act:garden",
  "flower_garden.grow_flowers": "act:garden",
  "vegetable_patch.grow_vegetables": "act:garden",
  hybridize: "act:garden",
  // Grove and Quarry
  chop_wood: "act:gather",
  break_stone: "act:gather",
  dig_metal: "act:gather",
  plant_sapling: "act:gather",
  dig_clay: "act:gather",
  dig_crystal: "act:gather",
  "forest_grove.grow_rare_trees": "act:gather",
  "mine.search_vein": "act:gather",
  master_strike: "act:gather",
  // Pet Corner
  friendship_path: "panel:me",
  call_pet: "act:pet_play",
  play_with_pet: "act:pet_play",
  pet_cosmetic: "panel:me",
  "bird_house.flock_flight": "act:pet_play",
  "paw_park.teach_trick": "act:pet_play",
  pet_walk: "act:pet_play,sit",
  // Pier
  fishing: "panel:minigame.fish",
  shell_collect: "panel:minigame.shell",
  bait_select: "act:fish",
  night_fishing: "act:fish",
  "fisher_shelter.boat_out": "act:fish",
  "dive_pier.dive": "panel:minigame.shell",
  aquarium: "panel:book.collection",
};

/** Resolves the routing; null if absent from the table or malformed (the validator reports an error). */
export function parseActionRoute(key: string): BuildingActionRoute | null {
  const r = BUILDING_ACTION_ROUTES[key];
  if (r === undefined) return null;
  if (r === "defer") return { via: "defer" };
  const i = r.indexOf(":");
  const kind = r.slice(0, i);
  const rest = r.slice(i + 1);
  if (kind === "panel" && (PANEL_TARGETS as readonly string[]).includes(rest)) return { via: "panel", target: rest as (typeof PANEL_TARGETS)[number] };
  if (kind === "view" && (VIEW_TARGETS as readonly string[]).includes(rest)) return { via: "view", target: rest as (typeof VIEW_TARGETS)[number] };
  if (kind === "act" && rest) return { via: "act", anims: rest.split(",") };
  return null;
}

/** Action deferred to 1.1: not drawn in the panel. */
export const isDeferredAction = (key: string): boolean => BUILDING_ACTION_ROUTES[key] === "defer";
