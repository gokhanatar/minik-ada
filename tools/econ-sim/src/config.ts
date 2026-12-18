/**
 * All parameters of the economy simulator. Each number is annotated with its source doc/section.
 * Values tagged "VARSAYIM" (ASSUMPTION) are not in the docs; they were chosen so the simulator can run and
 * are listed separately in the report's "assumptions" section. docs/24 numbers are only read here;
 * change proposals come out of the report (the doc itself is updated by hand).
 */

export const MATS = ["odun", "tas", "lif", "kil", "metal", "kristal", "tahta", "tugla", "kumas", "cam"] as const;
export type Mat = (typeof MATS)[number];
export type Cost = Partial<Record<Mat, number>>;

/** Content pack IDs (packages/content/defs/res). */
export const MAT_CONTENT_ID: Record<Mat, string> = {
  odun: "res.raw.wood_01",
  tas: "res.raw.stone_01",
  lif: "res.raw.fiber_01",
  kil: "res.raw.clay_01",
  metal: "res.raw.metal_01",
  kristal: "res.raw.crystal_01",
  tahta: "res.proc.plank_01",
  tugla: "res.proc.brick_01",
  kumas: "res.proc.cloth_01",
  cam: "res.proc.glass_01",
};

export type VersionId = "1.0" | "1.1" | "1.2" | "1.3" | "1.4";
export type Channel =
  | "cp.building.place"
  | "cp.building.upgrade"
  | "cp.place.unique"
  | "cp.place.copy"
  | "cp.part.first"
  | "cp.creation.finish"
  | "cp.discovery"
  | "cp.collection.page"
  | "cp.request"
  | "cp.photo"
  | "cp.museum";

export const CHANNELS: readonly Channel[] = [
  "cp.building.place",
  "cp.building.upgrade",
  "cp.place.unique",
  "cp.place.copy",
  "cp.part.first",
  "cp.creation.finish",
  "cp.discovery",
  "cp.collection.page",
  "cp.request",
  "cp.photo",
  "cp.museum",
];

export interface LevelDef {
  as: number;
  sikke: number;
  mats: Cost;
}

export interface BuildingDef {
  id: string;
  ad: string;
  /** Unlock AS ("unlock"); docs/24 §3.3, docs/10 §3.2. */
  acilis: number;
  surum: VersionId;
  /** docs/11 §3.2 `base`; L6/L7 Coins are derived as `base * 1.6^(L-1)`. */
  base: number;
  levels: LevelDef[];
}

const c = (s: string): Cost => {
  const out: Cost = {};
  for (const part of s.split(",")) {
    const [k, v] = part.trim().split(" ");
    if (!k || !v) continue;
    out[k as Mat] = Number(v);
  }
  return out;
};
const lv = (as: number, sikke: number, mats: string): LevelDef => ({ as, sikke, mats: c(mats) });

/** docs/11 §3.7 building tables (L1..L5: AS gate, Coins, materials). The research requirement is derived from the §3.4 uniform rule. */
const BUILDINGS: BuildingDef[] = [
  { id: "ev", ad: "Ev", acilis: 1, surum: "1.0", base: 100, levels: [lv(1, 0, ""), lv(2, 160, "odun 10, tas 6"), lv(9, 260, "odun 16, tas 10, tahta 6"), lv(15, 410, "odun 24, tugla 10, kumas 8"), lv(21, 660, "tahta 16, tugla 16, cam 8")] },
  { id: "bahce", ad: "Bahçe", acilis: 1, surum: "1.0", base: 80, levels: [lv(1, 0, ""), lv(4, 130, "odun 10, lif 6"), lv(9, 200, "odun 16, tas 10, tahta 6"), lv(16, 330, "tas 24, tahta 10, kil 16"), lv(21, 520, "tahta 16, tugla 16, cam 8")] },
  { id: "atolye", ad: "Atölye", acilis: 3, surum: "1.0", base: 150, levels: [lv(3, 150, "odun 8, tas 6"), lv(5, 240, "odun 10, tas 6, lif 6"), lv(10, 380, "odun 16, tas 10, tahta 6"), lv(17, 610, "tahta 10, tugla 10, metal 16"), lv(22, 980, "tahta 16, tugla 16, metal 24, kristal 8")] },
  { id: "depo", ad: "Depo", acilis: 4, surum: "1.0", base: 200, levels: [lv(4, 200, "odun 10, tas 6"), lv(7, 320, "odun 16, tas 10, tahta 4"), lv(12, 510, "tas 16, tahta 8, metal 10"), lv(18, 820, "tugla 12, tahta 12, metal 16"), lv(23, 1310, "tugla 20, metal 24, cam 8")] },
  { id: "kafe", ad: "Kafe", acilis: 5, surum: "1.0", base: 300, levels: [lv(5, 300, "odun 10, lif 6"), lv(8, 480, "odun 12, tas 8, kumas 4"), lv(13, 770, "tahta 8, tugla 6, kumas 6"), lv(18, 1230, "tahta 12, tugla 12, kumas 10"), lv(23, 1970, "tugla 18, kumas 16, cam 8")] },
  { id: "kutuphane", ad: "Kütüphane", acilis: 6, surum: "1.0", base: 400, levels: [lv(6, 400, "odun 12, tas 8"), lv(9, 640, "odun 14, tas 10, tahta 4"), lv(13, 1020, "tas 16, tahta 8, tugla 6"), lv(18, 1640, "tugla 14, tahta 12, kumas 8"), lv(23, 2620, "tugla 20, tahta 18, cam 10")] },
  { id: "koru", ad: "Koru ve Taş Ocağı", acilis: 7, surum: "1.0", base: 500, levels: [lv(7, 500, "odun 12, tas 10"), lv(10, 800, "odun 16, tas 12, lif 8"), lv(13, 1280, "tas 20, tahta 8, metal 8"), lv(19, 2050, "tahta 12, tugla 10, metal 16"), lv(23, 3280, "tahta 18, metal 24, kristal 8")] },
  { id: "iskele", ad: "İskele", acilis: 9, surum: "1.0", base: 700, levels: [lv(9, 700, "odun 14, lif 8"), lv(11, 1120, "odun 18, lif 10, tahta 6"), lv(14, 1790, "tahta 12, metal 10, kumas 6"), lv(19, 2870, "tahta 18, metal 16, kumas 12"), lv(24, 4590, "tahta 24, metal 22, cam 12")] },
  { id: "usta", ad: "Usta Kulübesi", acilis: 10, surum: "1.0", base: 900, levels: [lv(10, 900, "odun 14, tas 10"), lv(12, 1440, "tas 16, tahta 6, metal 6"), lv(15, 2300, "tas 24, tahta 10, metal 12"), lv(20, 3690, "tugla 16, tahta 16, metal 20"), lv(24, 5900, "tugla 24, metal 30, kristal 12")] },
  { id: "hayvan", ad: "Hayvan Köşesi", acilis: 11, surum: "1.0", base: 1100, levels: [lv(11, 1100, "odun 14, lif 10"), lv(13, 1760, "odun 18, lif 14, tahta 6"), lv(16, 2820, "tas 20, tahta 12, kumas 8"), lv(20, 4510, "tahta 16, kumas 14, tugla 14"), lv(24, 7210, "tugla 22, kumas 20, cam 12")] },
  { id: "gozlem", ad: "Gözlemevi", acilis: 12, surum: "1.0", base: 1400, levels: [lv(12, 1400, "tas 16, metal 8"), lv(14, 2240, "tas 20, metal 10, tahta 6"), lv(17, 3580, "tugla 10, metal 16, cam 6"), lv(20, 5730, "tugla 16, metal 22, cam 10"), lv(24, 9180, "tugla 24, cam 16, kristal 12")] },
  { id: "pazar", ad: "Pazar", acilis: 13, surum: "1.0", base: 1700, levels: [lv(13, 1700, "odun 16, lif 12"), lv(15, 2720, "tas 16, tahta 8, kumas 6"), lv(17, 4350, "tahta 12, kumas 10, tugla 10"), lv(21, 6960, "tahta 18, kumas 16, tugla 16"), lv(24, 11140, "tugla 24, kumas 22, cam 12")] },
  { id: "lab", ad: "Laboratuvar", acilis: 14, surum: "1.0", base: 2000, levels: [lv(14, 2000, "tas 18, metal 10, kristal 4"), lv(16, 3200, "tugla 8, metal 14, kristal 6"), lv(18, 5120, "tugla 12, metal 18, cam 8"), lv(21, 8190, "tugla 18, metal 24, cam 12"), lv(25, 13110, "tugla 26, cam 20, kristal 14")] },
  { id: "muzik", ad: "Müzik Stüdyosu", acilis: 15, surum: "1.0", base: 2400, levels: [lv(15, 2400, "odun 20, tahta 6, kumas 4"), lv(17, 3840, "tahta 10, kumas 8, metal 12"), lv(19, 6140, "tahta 14, kumas 12, metal 20, cam 6"), lv(22, 9830, "tahta 22, kumas 18, metal 28, cam 10"), lv(25, 15730, "tahta 34, kumas 26, cam 16, kristal 12")] },
  { id: "spor", ad: "Spor Sahası", acilis: 16, surum: "1.0", base: 2800, levels: [lv(16, 2800, "odun 20, lif 16, kumas 4"), lv(18, 4480, "tahta 10, metal 12, kumas 8"), lv(20, 7170, "tahta 14, metal 20, tugla 12"), lv(22, 11470, "tugla 22, metal 30, kumas 18"), lv(25, 18350, "tugla 34, metal 40, cam 16")] },
  { id: "meydan", ad: "Meydan", acilis: 17, surum: "1.0", base: 3200, levels: [lv(17, 3200, "tas 40, tugla 8"), lv(19, 5120, "tas 48, tugla 12, metal 12"), lv(21, 8190, "tugla 20, tahta 14, kumas 12"), lv(23, 13110, "tugla 28, kumas 22, metal 24, cam 10"), lv(25, 20970, "tugla 40, kumas 28, cam 20, kristal 16")] },
  { id: "terzi", ad: "Terzi", acilis: 9, surum: "1.1", base: 800, levels: [lv(9, 800, "odun 12, lif 14"), lv(11, 1280, "tahta 6, kumas 6, lif 16"), lv(14, 2050, "tahta 10, kumas 12, metal 8"), lv(19, 3280, "tahta 14, kumas 20, tugla 12"), lv(23, 5240, "tugla 20, kumas 28, cam 12")] },
  { id: "liman", ad: "Liman", acilis: 12, surum: "1.1", base: 1500, levels: [lv(12, 1500, "odun 18, tas 14"), lv(14, 2400, "tas 20, tahta 8, metal 8"), lv(17, 3840, "tahta 14, tugla 10, metal 14"), lv(21, 6140, "tahta 20, tugla 16, kumas 14"), lv(25, 9830, "tugla 24, metal 30, cam 12")] },
  { id: "muze", ad: "Müze", acilis: 13, surum: "1.1", base: 1800, levels: [lv(13, 1800, "tas 20, tahta 6"), lv(15, 2880, "tas 26, tugla 8, tahta 8"), lv(18, 4610, "tugla 14, metal 10, cam 6"), lv(22, 7370, "tugla 20, cam 10, kumas 12"), lv(25, 11800, "tugla 28, cam 18, kristal 12")] },
  { id: "sanat", ad: "Sanat Stüdyosu", acilis: 15, surum: "1.1", base: 2400, levels: [lv(15, 2400, "odun 20, kil 12, kumas 4"), lv(17, 3840, "tahta 10, kil 16, kumas 8"), lv(19, 6140, "tahta 14, tugla 12, cam 6"), lv(22, 9830, "tahta 22, tugla 20, cam 10"), lv(25, 15730, "tugla 30, cam 16, kristal 12")] },
  { id: "foto", ad: "Foto Stüdyosu", acilis: 16, surum: "1.2", base: 2800, levels: [lv(16, 2800, "odun 20, kumas 6, metal 8"), lv(18, 4480, "tahta 10, kumas 10, cam 4"), lv(20, 7170, "tahta 14, metal 18, cam 8"), lv(23, 11470, "tugla 20, kumas 18, cam 12"), lv(26, 18350, "tugla 30, cam 20, kristal 14")] },
  { id: "sera", ad: "Sera", acilis: 18, surum: "1.2", base: 3400, levels: [lv(18, 3400, "tahta 8, metal 10, cam 8"), lv(20, 5440, "tahta 12, metal 14, cam 12"), lv(22, 8700, "tugla 14, metal 20, cam 18"), lv(25, 13930, "tugla 22, metal 28, cam 26"), lv(28, 22280, "tugla 32, cam 36, kristal 16")] },
  { id: "plaj", ad: "Plaj ve Havuz", acilis: 19, surum: "1.2", base: 3800, levels: [lv(19, 3800, "odun 24, lif 20, kumas 8"), lv(21, 6080, "tas 30, tahta 12, kumas 12"), lv(23, 9730, "tugla 16, tahta 16, cam 8"), lv(26, 15560, "tugla 24, kumas 22, cam 12"), lv(29, 24900, "tugla 34, cam 20, kristal 14")] },
  { id: "park", ad: "Oyun Parkı", acilis: 20, surum: "1.2", base: 4200, levels: [lv(20, 4200, "odun 24, metal 10, kumas 6"), lv(22, 6720, "tahta 12, metal 16, kumas 10"), lv(24, 10750, "tahta 18, metal 24, tugla 12"), lv(27, 17200, "tahta 26, metal 32, kumas 20"), lv(30, 27530, "tugla 34, metal 44, cam 16")] },
];

export interface NodeSpec {
  count: number;
  max: number;
  y: number;
}

export interface ParcelRow {
  total: number;
  as: number;
  mats: Cost;
  /** Milestone project ID (docs/09 §3.7). */
  kt?: number;
}

export interface MilestoneDef {
  kt: number;
  total: number;
  as: number;
  ustaLevel: number;
  deliver: Cost;
  /** Workshop component; docs/09 gives no cost. */
  component: Cost;
  partTypes: number;
}

export interface ResearchDef {
  id: string;
  dal: string;
  tier: number;
  minAs: number;
  cost: number;
  requires?: string;
  surum: VersionId;
  decor: number;
  partTypes: number;
  recipes: string[];
}

export interface CraftRecipeDef {
  id: string;
  kind: "process" | "item" | "wear" | "food" | "special";
  station: string;
  stationLevel: number;
  inputs: Cost;
  /** process: output material and count. */
  out?: { mat: Mat; n: number };
  as: number;
  unlock: "building" | "quest" | "as" | "request" | "research" | "discovery" | "ilham";
  ilham?: number;
  /** item/special: size class (0 small, 1 medium, 2 large); null = build part (CP part.first). */
  size?: 0 | 1 | 2 | null;
  researchId?: string;
}

const r = (id: string, kind: CraftRecipeDef["kind"], station: string, stationLevel: number, inputs: string, as: number, unlock: CraftRecipeDef["unlock"], extra: Partial<CraftRecipeDef> = {}): CraftRecipeDef => ({
  id,
  kind,
  station,
  stationLevel,
  inputs: c(inputs),
  as,
  unlock,
  ...extra,
});

/** docs/22 §3.6: the 1.0 recipe table (40 recipes). Size: K=0 (small), O=1 (medium), B=2 (large). */
const CRAFT_RECIPES: CraftRecipeDef[] = [
  r("recipe.process.plank_01", "process", "atolye", 1, "odun 2", 4, "building", { out: { mat: "tahta", n: 1 } }),
  r("recipe.process.brick_01", "process", "atolye", 2, "kil 2, tas 1", 6, "building", { out: { mat: "tugla", n: 1 } }),
  r("recipe.process.cloth_01", "process", "atolye", 2, "lif 3", 6, "building", { out: { mat: "kumas", n: 1 } }),
  r("recipe.process.glass_01", "process", "lab", 1, "tas 3, kristal 1", 14, "building", { out: { mat: "cam", n: 2 } }),
  r("recipe.workshop.bench_01", "item", "atolye", 1, "tahta 3", 4, "quest", { size: 1 }),
  r("recipe.workshop.table_01", "item", "atolye", 1, "tahta 4, tas 1", 4, "building", { size: 1 }),
  r("recipe.workshop.stool_01", "item", "atolye", 1, "tahta 2", 4, "building", { size: 0 }),
  r("recipe.workshop.fence_01", "item", "atolye", 1, "tahta 1, odun 1", 5, "as", { size: 0 }),
  r("recipe.workshop.pathtile_01", "item", "atolye", 1, "tas 2", 5, "as", { size: 0 }),
  r("recipe.workshop.pot_01", "item", "atolye", 1, "kil 2, lif 1", 5, "as", { size: 0 }),
  r("recipe.workshop.picnicrug_01", "item", "atolye", 2, "kumas 2", 6, "building", { size: 1 }),
  r("recipe.workshop.hammock_01", "item", "atolye", 2, "kumas 2, odun 2", 7, "as", { size: 1 }),
  r("recipe.workshop.birdhouse_01", "item", "atolye", 2, "tahta 2, lif 1", 7, "request", { size: 0 }),
  r("recipe.workshop.mailbox_01", "item", "atolye", 2, "tahta 2, metal 1", 8, "as", { size: 0 }),
  r("recipe.workshop.lantern_01", "item", "atolye", 2, "metal 2, tahta 1", 9, "research", { size: 0, researchId: "research.doga.fener_01" }),
  r("recipe.workshop.well_01", "item", "atolye", 2, "tugla 6, tahta 2, metal 1", 9, "as", { size: 2 }),
  r("recipe.workshop.swing_01", "item", "atolye", 3, "tahta 4, metal 2, kumas 1", 12, "building", { size: 1 }),
  r("recipe.workshop.gazebo_01", "item", "atolye", 3, "tahta 8, kumas 2", 13, "discovery", { size: 2 }),
  r("recipe.part.stairs_01", "special", "atolye", 2, "tahta 3", 7, "as", { size: null }),
  r("recipe.part.flagcloth_01", "special", "atolye", 2, "kumas 2, odun 1", 7, "as", { size: null }),
  r("recipe.part.door_01", "special", "atolye", 2, "tahta 3, metal 1", 8, "as", { size: null }),
  r("recipe.part.wheel_01", "special", "atolye", 2, "tahta 2, metal 1", 9, "research", { size: null, researchId: "research.yapi.mekanik_01" }),
  r("recipe.part.brickarch_01", "special", "atolye", 3, "tugla 4", 12, "research", { size: null, researchId: "research.yapi.suslu_01" }),
  r("recipe.part.roundwindow_01", "special", "atolye", 3, "tahta 1, cam 1", 14, "building", { size: null }),
  r("recipe.tailor.strawhat_01", "wear", "atolye", 1, "lif 2, kumas 1", 9, "building"),
  r("recipe.tailor.overalls_01", "wear", "atolye", 1, "kumas 4", 9, "building"),
  r("recipe.tailor.scarf_01", "wear", "atolye", 1, "kumas 2", 10, "as"),
  r("recipe.tailor.totebag_01", "wear", "atolye", 2, "kumas 3, metal 1", 11, "building"),
  r("recipe.tailor.raincoat_01", "wear", "atolye", 2, "kumas 5", 12, "discovery"),
  r("recipe.tailor.explorervest_01", "wear", "atolye", 3, "kumas 4, metal 2", 15, "quest"),
  r("recipe.lab.globelamp_01", "item", "lab", 1, "cam 2, metal 1", 14, "building", { size: 0 }),
  r("recipe.lab.stainedpanel_01", "special", "lab", 2, "cam 3, kristal 1", 15, "building", { size: null }),
  r("recipe.lab.crystallantern_01", "item", "lab", 2, "kristal 2, cam 1, metal 1", 16, "ilham", { size: 0, ilham: 40 }),
  r("recipe.lab.telescope_01", "item", "lab", 3, "metal 3, cam 2, tahta 2", 19, "research", { size: 1, researchId: "research.doga.teleskop_01" }),
  r("recipe.cafe.herbtea_01", "food", "kafe", 1, "lif 2", 6, "building"),
  r("recipe.cafe.salad_01", "food", "kafe", 1, "lif 4", 7, "as"),
  r("recipe.cafe.cookie_01", "food", "kafe", 2, "lif 3, odun 1", 8, "building"),
  r("recipe.cafe.picnicbasket_01", "food", "kafe", 3, "lif 4, kumas 1, tahta 1", 12, "building"),
  r("recipe.special.photoframe_01", "special", "atolye", 2, "tahta 2, kumas 1", 10, "ilham", { size: 0, ilham: 20 }),
  r("recipe.special.musicbox_01", "special", "atolye", 3, "tahta 3, metal 2", 16, "ilham", { size: 0, ilham: 30 }),
];

/** docs/65 §3.4: research tree. decor/partTypes/recipes = what the node unlocks (counts per docs/65 §3.4 "Counts"). */
const RESEARCH: ResearchDef[] = (() => {
  const out: ResearchDef[] = [];
  const COST = [0, 20, 40, 70, 140, 200, 240, 290]; // docs/65 §3.1, docs/24 §3.6
  const MINAS = [0, 6, 9, 13, 18, 23, 28, 32]; // docs/65 §3.1
  const node = (id: string, dal: string, tier: number, requires: string | undefined, decor: number, partTypes: number, recipes: string[] = []): void => {
    out.push({ id, dal, tier, minAs: MINAS[tier]!, cost: COST[tier]!, ...(requires ? { requires } : {}), surum: tier <= 5 ? "1.0" : tier === 6 ? "1.1" : "1.2", decor, partTypes, recipes });
  };
  node("research.yapi.kavisli_01", "yapi", 1, undefined, 0, 6);
  node("research.yapi.mekanik_01", "yapi", 2, "research.yapi.kavisli_01", 0, 0, ["recipe.part.wheel_01"]);
  node("research.yapi.sihirli_01", "yapi", 2, "research.yapi.kavisli_01", 0, 2);
  node("research.yapi.suslu_01", "yapi", 3, "research.yapi.mekanik_01", 0, 0, ["recipe.part.brickarch_01"]);
  node("research.yapi.mimari_01", "yapi", 4, "research.yapi.suslu_01", 2, 0);
  node("research.yapi.kule_01", "yapi", 5, "research.yapi.mimari_01", 1, 0);
  node("research.yapi.kule_02", "yapi", 6, "research.yapi.kule_01", 0, 4); // VARSAYIM (ASSUMPTION): 1.1 tower/dome family, 4 part types
  node("research.yapi.icmekan_01", "yapi", 7, "research.yapi.kule_02", 0, 3); // VARSAYIM (ASSUMPTION): 3 part types
  node("research.editor.canlandirma_01", "editor", 1, undefined, 0, 0);
  node("research.editor.serbest_dondurme_01", "editor", 2, "research.editor.canlandirma_01", 0, 0);
  node("research.editor.hassas_01", "editor", 3, "research.editor.serbest_dondurme_01", 0, 0);
  node("research.editor.cogaltma_01", "editor", 3, "research.editor.serbest_dondurme_01", 0, 0);
  node("research.editor.modul_01", "editor", 4, "research.editor.hassas_01", 0, 0);
  node("research.editor.dairesel_simetri_01", "editor", 5, "research.editor.modul_01", 0, 0);
  node("research.editor.ezgi_01", "editor", 6, "research.editor.dairesel_simetri_01", 0, 0);
  node("research.editor.kural_01", "editor", 7, "research.editor.ezgi_01", 0, 0);
  node("research.renk.desen_01", "renk", 1, undefined, 0, 0);
  node("research.renk.damga_01", "renk", 2, "research.renk.desen_01", 0, 0);
  node("research.renk.desen_02", "renk", 3, "research.renk.damga_01", 0, 0);
  node("research.renk.ustalik_01", "renk", 4, "research.renk.desen_02", 0, 0);
  node("research.renk.desen_03", "renk", 5, "research.renk.ustalik_01", 0, 0);
  node("research.renk.kaleydoskop_01", "renk", 6, "research.renk.desen_03", 0, 0);
  node("research.renk.tekrar_01", "renk", 7, "research.renk.kaleydoskop_01", 0, 0);
  node("research.arazi.yol_01", "arazi", 1, undefined, 2, 0);
  node("research.arazi.kopru_01", "arazi", 2, "research.arazi.yol_01", 1, 0);
  node("research.arazi.kiyi_01", "arazi", 3, "research.arazi.kopru_01", 2, 0);
  node("research.arazi.teras_01", "arazi", 4, "research.arazi.kiyi_01", 1, 0);
  node("research.arazi.genis_firca_01", "arazi", 5, "research.arazi.teras_01", 0, 0);
  node("research.arazi.ust_boya_01", "arazi", 6, "research.arazi.genis_firca_01", 0, 0);
  node("research.arazi.dere_01", "arazi", 7, "research.arazi.ust_boya_01", 1, 0); // VARSAYIM (ASSUMPTION): stream family, 1 decor item
  node("research.doga.cicek_01", "doga", 1, undefined, 2, 0);
  node("research.doga.fener_01", "doga", 2, "research.doga.cicek_01", 0, 0, ["recipe.workshop.lantern_01"]);
  node("research.doga.meyve_01", "doga", 3, "research.doga.fener_01", 1, 0);
  node("research.doga.teleskop_01", "doga", 4, "research.doga.meyve_01", 0, 0, ["recipe.lab.telescope_01"]);
  node("research.doga.kristal_01", "doga", 5, "research.doga.teleskop_01", 1, 0);
  node("research.doga.kumas_01", "doga", 6, "research.doga.kristal_01", 3, 0); // docs/65: 3 patterned cloth recipes (counted as decor)
  node("research.doga.sera_01", "doga", 7, "research.doga.kumas_01", 3, 0); // docs/65: 3 decor items
  node("research.yasam.bulusma_01", "yasam", 1, undefined, 1, 0);
  node("research.yasam.istek_01", "yasam", 2, "research.yasam.bulusma_01", 1, 0);
  node("research.yasam.oyun_01", "yasam", 3, "research.yasam.istek_01", 1, 0);
  node("research.yasam.hayvan_01", "yasam", 4, "research.yasam.oyun_01", 1, 0);
  node("research.yasam.senlik_01", "yasam", 5, "research.yasam.hayvan_01", 1, 0);
  node("research.yasam.yasayan_01", "yasam", 6, "research.yasam.senlik_01", 0, 0);
  node("research.yasam.sahne_01", "yasam", 7, "research.yasam.yasayan_01", 0, 0);
  return out;
})();

/** docs/09 §3.4 cost table (total parcels 5..36). Coins are generated from the formula (`parcel`). */
const PARCELS: ParcelRow[] = [
  { total: 5, as: 4, mats: c("tas 2, lif 2") },
  { total: 6, as: 6, mats: c("tas 3, lif 2") },
  { total: 7, as: 8, mats: c("tas 4, lif 4") },
  { total: 8, as: 9, mats: c("tas 5, lif 6") },
  { total: 9, as: 11, mats: {}, kt: 1 },
  { total: 10, as: 12, mats: c("tas 8, tahta 2") },
  { total: 11, as: 13, mats: c("odun 8, kil 5") },
  { total: 12, as: 14, mats: c("tas 10, tahta 3") },
  { total: 13, as: 15, mats: c("metal 5, tahta 4") },
  { total: 14, as: 16, mats: {}, kt: 2 },
  { total: 15, as: 18, mats: c("odun 12, tugla 4") },
  { total: 16, as: 19, mats: c("tas 24, metal 10") },
  { total: 17, as: 20, mats: c("lif 24, kumas 6") },
  { total: 18, as: 21, mats: c("metal 14, tugla 8") },
  { total: 19, as: 22, mats: {}, kt: 3 },
  { total: 20, as: 23, mats: c("kristal 6, tahta 12") },
  { total: 21, as: 24, mats: c("tas 36, tugla 12") },
  { total: 22, as: 25, mats: c("metal 20, kumas 10") },
  { total: 23, as: 26, mats: c("kristal 8, cam 6") },
  { total: 24, as: 27, mats: {}, kt: 4 },
  { total: 25, as: 27, mats: c("odun 48, tugla 16") },
  { total: 26, as: 28, mats: c("tas 48, cam 8") },
  { total: 27, as: 30, mats: c("metal 28, kumas 14") },
  { total: 28, as: 31, mats: c("kristal 12, tahta 24") },
  { total: 29, as: 31, mats: {}, kt: 5 },
  { total: 30, as: 32, mats: c("kil 40, cam 10") },
  { total: 31, as: 33, mats: c("metal 36, tugla 20") },
  { total: 32, as: 34, mats: c("kristal 16, kumas 18") },
  { total: 33, as: 35, mats: c("tahta 40, cam 12") },
  { total: 34, as: 37, mats: {}, kt: 6 },
  { total: 35, as: 38, mats: c("tugla 30, kristal 18") },
  { total: 36, as: 40, mats: c("cam 16, kristal 20") },
];

/** docs/09 §3.7 milestone projects. Component cost is an ASSUMPTION (not in the doc). */
const MILESTONES: MilestoneDef[] = [
  { kt: 1, total: 9, as: 11, ustaLevel: 1, deliver: c("odun 6, tas 14, lif 10, tahta 2"), component: c("tahta 2"), partTypes: 2 },
  { kt: 2, total: 14, as: 16, ustaLevel: 2, deliver: c("tas 30, metal 12, tugla 10"), component: c("tugla 4"), partTypes: 0 },
  { kt: 3, total: 19, as: 19, ustaLevel: 3, deliver: c("metal 24, cam 8, tahta 20"), component: c("cam 2, metal 2"), partTypes: 2 },
  { kt: 4, total: 24, as: 21, ustaLevel: 3, deliver: c("tahta 36, kumas 20, metal 24"), component: c("tahta 6, metal 2"), partTypes: 3 },
  { kt: 5, total: 29, as: 23, ustaLevel: 4, deliver: c("tas 60, tugla 30, kristal 14"), component: c("tugla 6"), partTypes: 3 },
  { kt: 6, total: 34, as: 25, ustaLevel: 5, deliver: c("tahta 50, metal 40, cam 20, kristal 16"), component: c("cam 4, metal 4"), partTypes: 0 },
];

export interface VersionDef {
  id: VersionId;
  /** Calendar day after launch (the player starts on launch day). */
  day: number;
  asCap: number;
  parcelCap: number;
  /** New content brought by a release (everything except 1.0 is an ASSUMPTION; plan §11.3 "year 1 ~1,500 objects"). */
  decor: number;
  extraPages: number;
  discoveries: number;
  partTypes: number;
  requestTypes: number;
  quests: number;
  photoThemes: number;
  /** Number of days over which the release content unlocks at equal intervals from the release day (weekly drip); 0 = all at release. ASSUMPTION. */
  drip: number;
}

export interface Profile {
  id: string;
  /** Session minutes per day; the first day can differ. */
  firstDay: number[];
  daily: number[];
  /** Fraction of days played (the first day is always played). */
  participation: number;
  pays: boolean;
}

export interface Policy {
  id: string;
  /** Action type weights (score multiplier). 0 = never does it. */
  w: {
    build: number;
    upgrade: number;
    parcel: number;
    research: number;
    decor: number;
    copy: number;
    creation: number;
    photo: number;
    discovery: number;
    request: number;
    minigame: number;
    buyRecipe: number;
    learn: number;
    museum: number;
    market: number;
  };
  /** Share of non-economic free play (decor arrangement, terrain painting, Free Workshop). ASSUMPTION. */
  freePlay: number;
  creationSec: [number, number];
  creationParts: [number, number];
  /** Probability of placing a 2nd and 3rd copy (for decorative purposes). */
  copyProb: number;
  quests: boolean;
  /** Meaningful unlock bonus (CP equivalent); 0 for the optimizer. */
  unlockBonus: number;
}

/** Simulator config. Tests copy it with `structuredClone` and break it. */
export const DEFAULT_CONFIG = {
  /**
   * What is defined in the content pack (level cost/gate/CP/resource nodes of the 16 buildings,
   * research nodes, station recipes, decor carrying natural nodes) is read from content;
   * what is not in content (1.1-1.2 buildings, L6/L7, synthetic catalog) uses the doc values below.
   */
  useContent: true,
  /** docs/24 §3.3, plan §3.2: `CP(n) = round(50 n^1.8 * early[n])` (n <= 20), `* lateGrowth^(n-20)` (n > 20). `early`: first-hour curve (AS 6 and 7 thresholds are low; A13). Equality with core is checked in a test. */
  as: { base: 50, exp: 1.8, lateFrom: 20, lateGrowth: 1.097, max: 40, early: { 6: 0.94, 7: 0.9 } as Record<number, number> },
  /** docs/24 §3.5: `g(AS) = 1.20^(AS-1)`, rounded to 5, starting with 200 Coins. */
  sikke: { gBase: 1.18, round: 5, start: 200 },
  /** qst.tutorial.house_01 onStart: 200 Coins (above) + a materials gift. No trees/rocks at the start; the tutorial adds 2 trees + 1 rock to a new profile (`nodes.startTrees/startRocks`). */
  start: { mats: "odun 28, tas 22, lif 16" },
  cp: {
    buildingPlace: 85, // docs/24 §3.1
    upgrade: [0, 0, 100, 95, 105, 280, 330, 400], // docs/24 §3.1 (L2..L7)
    placeUnique: [15, 20, 30], // docs/24 §3.1 small/medium/large
    copyFactor: [1, 0.5, 0.25], // docs/24 §3.2 rule 2
    partFirst: 5, // docs/24 §3.1
    creation: { base: 65, perNewType: 5, newTypeCap: 10, bigBonus: 10, bigAt: 10, minParts: 3, orderFactor: [[10, 1], [30, 0.5], [Infinity, 0.2]] as [number, number][], floor: 5 }, // docs/24 §3.1, §3.2 rule 3
    discovery: 30, // docs/24 §3.1
    page: 60, // docs/24 §3.1, docs/26 §3.4
    request: { cp: 15, quota: 6 }, // docs/24 §3.1, §3.2 rule 5
    photo: { cp: 30, quota: 3 }, // docs/24 §3.1
    museum: { cp: 10, slots: [0, 6, 10, 14, 18, 24, 24, 24] }, // docs/24 §3.1 (Museum L1..L5)
    novelty: { fromAs: 21, repeatFactor: 0.15, minCp: 1 }, // docs/24 §3.2 rule 8
    /** Whether to use the docs/24 size class CP instead of the content `cpValue` (content placeholder; listed in the audit report). */
    useContentCpValue: false,
    /** Late-release content CP scale (plan §3.2 "proportional to threshold growth"; docs/24 §8 open decision 9 option a). "esik" = step(cap_v)/step(25). */
    lateScaleMode: "esik" as "esik" | "yok" | "sabit",
    /** Per-release multiplier on the release content CP scale (in "esik" mode); 1 = threshold step ratio only. */
    lateBoost: { "1.0": 1, "1.1": 1.05, "1.2": 1.3, "1.3": 1.12, "1.4": 1.2 } as Record<VersionId, number>,
    lateScaleFixed: { "1.0": 1, "1.1": 1.5, "1.2": 2.5, "1.3": 4.5, "1.4": 8 } as Record<VersionId, number>,
  },
  effort: {
    // docs/24 §3.8 EP table
    ep: { harvest: 1, place: 1, craftProcess: 1, craftItem: 2, activity: 2, minigame: 3, request: 3, discover: 3, research: 3, create: 5, createNoCp: 1, build: 5, expand: 5, photo: 2 },
    regenCost: { odun: 6, tas: 6, lif: 6, kil: 8, metal: 10, kristal: 16 } as Partial<Record<Mat, number>>, // docs/24 §3.8; same as the content nodes (packages/content/defs/bld, deco): wood/stone/fiber 6 (was 5 until 2026-10-24, faster than the game)
    ilhamCharges: 6, // docs/24 §3.6
    ilhamRegen: 10, // docs/24 §3.6
    requestSpawn: 20, // docs/24 §3.8 (eco2 round 2: 15 -> 20; curbs A5 inflation)
    shelfRefresh: 150, // docs/24 §3.10
  },
  ilham: {
    capByLibrary: [100, 120, 160, 200, 250, 300, 300, 300], // docs/24 §3.6
    perUseBase: 2, // docs/24 §3.6
    /** Affinity level = min(10, 1 + floor(activity / n)). ASSUMPTION (docs/12 has no number). */
    egilimPerLevel: 30,
  },
  /** docs/24 §3.9 storage caps (Storehouse L0..L5); the 60% rule. L6/L7 ASSUMPTION: same as L5. */
  storage: {
    common: [30, 60, 100, 160, 250, 400, 400, 400],
    rare: [10, 20, 35, 60, 100, 160, 160, 160],
    refined: [15, 30, 50, 80, 125, 200, 200, 200],
    specBonus: 80, // docs/24 §3.9 L4 specialization group (Pantry: wood/fiber/clay chosen; ASSUMPTION)
    maxCostShare: 0.6,
  },
  /** docs/23 §3.2 base value `v` (checked against content `sellCoin`). */
  baseValue: { odun: 2, tas: 2, lif: 2, kil: 3, metal: 6, kristal: 15, tahta: 5, tugla: 8, kumas: 7, cam: 20 } as Record<Mat, number>,
  market: { botBuysRefined: false, sellFactor: 0.25, buyFactor: 2, shelf: { common: 20, rare: 6, refined: 10 }, merchantPriceN: 2.5 }, // docs/24 §3.10
  /**
   * Market cosmetic products (eco4, A5 sink): repeatable, consumable bundles priced by AS
   * (paint palette, pattern stencil, seed/flower pack). Unit price `r5(unitBase * g(AS))`; the shelf restocks every `shelfRefresh` EP,
   * `perCycle` units per product. No pay-to-win advantage, no CP (consumption grants EP). The bot spends the `share`
   * fraction of the Coins it earns on these bundles; `reserveMul` times the cheapest open goal and the Coins of goals that will be
   * ready within `horizonSec` stay in the wallet (the casual profile buys too). `share` balances A5 against A6/A8/A16 (docs/24 §3.12 "Known gap").
   * Content counterpart: `packages/content/defs/res/res.cosm.*` + `rules/market.json` `cosmetics`.
   */
  cosmetics: { enabled: true, minPazarLevel: 3, products: 4, perCycle: 48, unitBase: 10, reserveMul: 1.5, horizonSec: 900, share: 0.07 },
  /**
   * docs/09 §3.4: `P(n) = 200 * 1.35^n` + tiered rounding; the candidate piecewise formula is docs/24 §8 item 4.
   * `adjust`: n -> Coins (parsel1b, early/middle row trade: the wood/stone cost went down, Coins went up; content `rules/parcels.json` `formula.overrides`).
   */
  parcel: { base: 200, growth: 1.35, candidate: { from: 18, growth: 1.15 }, useCandidate: true, start: 4, adjust: {2:690,3:1100,4:1650,5:2450,6:3450,7:4600,8:5950,9:7500,10:9250,11:11000,12:13000,13:15000,14:16500} as Record<number, number> },
  /** docs/11 §3.2 upgrade `base * 1.6^(L-1)`, rounded to 10; L6/L7 materials are an ASSUMPTION (L5 x 1.5 / x 2). */
  building: { priceBeta: 0, growth: 1.6, l6MatFactor: 1.5, l7MatFactor: 2, l7ResearchTier: 6, l6Gate: { off: 18, floor: 28, cap: 38 }, l7Gate: { off: 22, floor: 32, cap: 40 } },
  buildings: BUILDINGS,
  /** docs/23 §3.3 building nodes (for buildings defined in content, the content wins). */
  nodes: {
    /** Starting nodes start full; a node added later starts empty like core `gather` ("A new node starts empty"). */
    startFull: true,
    newFull: false,
    bahce: [null, { count: 3, max: 4, y: 1 }, { count: 4, max: 4, y: 1 }, { count: 5, max: 4, y: 2 }, { count: 6, max: 5, y: 2 }, { count: 6, max: 5, y: 3 }] as (NodeSpec | null)[],
    koru: [
      null,
      { odun: { count: 3, max: 5, y: 1 }, tas: { count: 2, max: 5, y: 1 }, metal: { count: 1, max: 3, y: 1 } },
      { odun: { count: 4, max: 5, y: 2 }, tas: { count: 3, max: 5, y: 2 }, metal: { count: 2, max: 3, y: 1 } },
      { odun: { count: 4, max: 5, y: 2 }, tas: { count: 3, max: 5, y: 2 }, metal: { count: 2, max: 3, y: 1 }, kristal: { count: 1, max: 2, y: 1 } },
      { odun: { count: 5, max: 5, y: 2 }, tas: { count: 4, max: 5, y: 2 }, metal: { count: 3, max: 3, y: 2 }, kristal: { count: 1, max: 2, y: 1 } },
      { odun: { count: 6, max: 5, y: 3 }, tas: { count: 4, max: 5, y: 3 }, metal: { count: 3, max: 3, y: 2 }, kristal: { count: 2, max: 2, y: 1 } },
    ] as (Partial<Record<Mat, NodeSpec>> | null)[],
    // docs/23 §3.3: Pier L1 has 2 clay beds (charge 3, yield 1); L3 yield 2; L5 3 beds.
    iskele: [null, { count: 2, max: 3, y: 1 }, { count: 2, max: 3, y: 1 }, { count: 2, max: 3, y: 2 }, { count: 2, max: 3, y: 2 }, { count: 3, max: 3, y: 2 }] as (NodeSpec | null)[],
    // docs/23 §3.3 natural nodes
    startTrees: { count: 2, max: 4, y: 1 },
    startRocks: { count: 1, max: 4, y: 1 },
    tree: { max: 4, y: 1 },
    rock: { max: 4, y: 1 },
    reed: { max: 3, y: 1 },
    claybank: { max: 3, y: 1 },
    /** Permanent vein from discovery (docs/09 §3.8 rocky outcrop): metal 2 nodes, crystal 1/2 nodes. */
    vein: { max: 3, y: 1 },
  },
  /** docs/09 §3.6 template weights; coast probability is an ASSUMPTION. */
  parcelTemplates: {
    weights: { flat: 8, meadow: 5, grove: 5, rocks: 4, beach: 4, hill: 3, pond: 2, cove: 1 },
    coastal: 0.6,
    guarantee: { by: 8, trees: 4, rocks: 3, claybanks: 2 }, // docs/23 §3.3
  },
  parcels: PARCELS,
  milestones: MILESTONES,
  research: RESEARCH,
  craftRecipes: CRAFT_RECIPES,
  /** docs/16 §3.2: the 1.0 catalog has 180 decor items; source and size distribution. */
  catalog: {
    total: 180,
    bySource: { start: 14, as: 48, building: 44, research: 20, discovery: 14, request: 18, page: 8, market: 6, event: 8 },
    bySize: [92, 66, 22],
    /** docs/11 §3.8 building level decor unlocks. */
    byBuilding: { ev: 4, atolye: 6, depo: 2, usta: 3, bahce: 5, koru: 4, hayvan: 2, iskele: 3, kutuphane: 2, lab: 2, gozlem: 2, muzik: 2, spor: 2, kafe: 3, pazar: 1, meydan: 1 } as Record<string, number>,
    /** Synthetic decor copy cost (units) by size. ASSUMPTION. */
    copyUnits: [[2, 3], [4, 6], [8, 12]] as [number, number][],
    /** Late-release decor unit cost x (CP scale)^pow; 0 = unscaled. ASSUMPTION. */
    lateUnitPow: 1.1,
    /** Lowest AS gate of release content = previous release cap - this value. */
    lateGateBack: 8,
    /** Catalog recipe `r5(80 * g(AS_req) * n)`, n = rarity (by size). docs/24 §3.5; the mapping is an ASSUMPTION. */
    recipeBase: 80,
    rarityBySize: [1, 1.5, 2.5],
    /** Purchased share of late-release decor (catalog recipe). ASSUMPTION. */
    lateBuyShare: 0.5,
  },
  /**
   * Bot policy. Parcel bias (parsel1b; the bot behaves like a player): `parcelBoost`: points added to the value of a parcel goal for the first `parcelBoostN` parcels (new area, new gather node; the tutorial flow makes the player unlock the 5th parcel at minute 28);
   * `ktBoost`: the first `ktBoostN` milestone projects (the KT1 card shows "Master's Hut required"; the player starts the project);
   * `ustaBoost`: points added to the Master's Hut build/upgrade value if the next parcel is a KT and the Master's Hut is not enough (removes the visible blocker). All are ASSUMPTIONS.
   * `grindValue`: at the release cap, or at AS `chaseFromAs` and above, if the CP value of the best goal is below this (grinding) the bot turns to the cheapest new-thing goal (a child following the open project; otherwise A2 "open but slow goal" windows come out spurious). */
  policy: { grindValue: 30, chaseFromAs: 38, parcelBoostN: 3, parcelBoost: 100, ktBoost: 300, ktBoostN: 1, ustaBoost: 1500 },
  /**
   * Intermediate unlocks (eco4; color, pattern, decor variant, part type). Rule: each time the progress points (Effort Points + 0.2 x CP;
   * they grow through play, K15) rise by `epPerStep`, a small unlock ("a new selectable thing") arrives;
   * the unlock's release gate is mapped via `refPath` (active/balanced median P -> AS): it does not unlock before the release with that AS cap ships (it is not tied to AS: cosmetic, grants no power).
   * Why not CP alone: a gathering session grants 0 CP (A2 windows), while EP grows with every action; counting both together
   * keeps the unlock interval proportional to play time. Content counterpart: `packages/content/rules/unlock-steps.json`.
   */
  granular: {
    enabled: true,
    /** Progress points `P = EP + cpWeight * CP`: a gathering session grants no CP, a Creation session grants no EP; counting both keeps the interval proportional to play time. */
    cpWeight: 0.2,
    /** [AS upper bound (exclusive), P between steps]. */
    epPerStep: [[10, 20], [20, 22], [37, 25], [41, 14]] as [number, number][],
    /** Release gate path: [cumulative P, AS]. AS 1-31 is the active/balanced median measurement; 32+ rests on the P at release days (g87 26k, g365 60k, g547 97k, g729 143k): each release's step lengthens just enough to carry an active player to the next release. */
    refPath: [[0, 1], [300, 4], [1300, 10], [2873, 15], [5995, 19], [8899, 21], [16099, 23], [20304, 25], [27812, 27], [35023, 29], [48153, 31], [66000, 32], [72000, 33], [78000, 34], [86000, 35], [97500, 36], [106000, 37], [116000, 38], [127000, 39], [145000, 40]] as [number, number][],
  },
  /** docs/26 §3.4 page table (43 rewarded pages); the source counter mapping is a simulator model. */
  pages: {
    decorPages: 15,
    decorPerPage: 12,
    /** New decor per release decor page (1.1+). */
    lateDecorPerPage: 12,
    charPages: 10,
    charPerPage: 12,
    /** Character part acquisition: starting + per AS + outfit recipes (docs/26: 120 parts). ASSUMPTION. */
    charStart: 10,
    charPerAs: 4,
    pets: 3,
    bldSets: [["ev", "bahce", "atolye", "depo"], ["kafe", "kutuphane", "koru", "hayvan"], ["iskele", "gozlem", "usta", "lab"], ["pazar", "meydan", "muzik", "spor"]],
    materials: 10,
    theme: 8,
    records: [6, 6],
    discoveryPages: 4,
    fish: 12,
    seeds: 8,
    recipes: [24, 16],
    cards: 12,
    inci: 136, // docs/26 §3.4 total
    /** Probability of an Inspiration card in a reading activity (Library L3+), seed probability in a Garden harvest. ASSUMPTION. */
    cardChance: 0.3,
    seedChance: 0.12,
  },
  /** docs/09 §3.8, docs/63 §3.3, docs/24 §3.1 (1.0: 40 discoveries; 4 season discoveries are a separate page). Gates are an ASSUMPTION. */
  discoveries: {
    markers: { wreck: 4, rocks: 3, antique: 3 },
    phaseNight: [7, 8, 9, 10, 11, 12, 13, 14, 16, 18], // night page (10)
    dayWeather: [8, 9, 9, 10, 11, 12, 13, 14, 15, 17], // weather and day page (10)
    hidden: [9, 10, 11, 12, 13, 14, 15, 17, 19, 22], // hidden things (10)
    season: 4,
    setupSec: [45, 150] as [number, number],
    nightCrystal: 2, // docs/23 §3.3
    /** docs/61 §8: in a 40-minute cycle, night is minutes 28-40 (12 min). Rain share is an ASSUMPTION. */
    dayCycleSec: 2400,
    nightFromSec: 1680,
    rainEverySec: 900,
    rainOneIn: 5,
  },
  /**
   * docs/27 §3.7: AS and Coin rewards of the 60 quests (tutorial 1 = starting wallet, written as 0).
   * [AS, Coins, Pearls, Inspiration, onStart]. The completion condition in the simulator is "n actions after unlock" (ASSUMPTION).
   */
  quests: {
    list: [
      // qst.tutorial.* (content): chain house -> garden -> decor -> upgrade -> gather -> workshop -> craft_bench.
      // [AS, Coins, Pearls, Inspiration, onStart, reward material]; AS = the earliest gate at which the chain can happen (House L2 AS 2, Workshop AS 3).
      // 7th field: tutorial narration/animation duration (s); docs/61 §3.4 minute-by-minute flow (home min 3, garden 5, decor 6, upgrade 10, Workshop 12, workbench 15).
      [1, 80, 0, 0, "", "", 170], [1, 90, 0, 0, "", "", 60], [1, 100, 0, 0, "", "", 30], [2, 130, 0, 0, "", "odun 6", 60], [2, 100, 0, 0, "", "odun 6", 30], [3, 150, 0, 0, "", "odun 6", 60], [3, 150, 0, 0, "tahta 3", "", 60],
      [3, 60], [4, 110], [4, 120, 0, 0, "tahta 3"], [4, 180], [5, 180],
      [6, 150], [6, 150, 0, 10], [7, 180], [8, 320], [9, 385, 5], [7, 180], [7, 180, 0, 10], [9, 385], [12, 670], [15, 1155, 5], [12, 445], [12, 670], [14, 640], [14, 640], [14, 965, 5],
      [5, 80], [5, 90], [6, 110], [7, 120], [8, 215], [8, 215], [12, 445], [18, 1995],
      [3, 45], [5, 125], [6, 150], [12, 445], [15, 770],
      [5, 60], [9, 260], [10, 155], [12, 225], [11, 370], [11, 370],
      [4, 50], [5, 125], [6, 150], [9, 260], [9, 385], [13, 535, 0, 0, "kristal 1"],
      [4, 105], [7, 180], [8, 215], [9, 260], [12, 445], [15, 770],
      [8, 105, 0, 10], [8, 105],
    ] as (number | string)[][],
    tutorialCount: 7,
    /** docs/27 §3.7 distribution check: AS 1-5 / 6-9 / 10-15 / 16-25. */
    byBand: [[1, 5, 20], [6, 9, 22], [10, 15, 17], [16, 25, 1]] as [number, number, number][],
    /** 1.1+ quests (resident stories): Coin k multiplier distribution. ASSUMPTION. */
    kWeights: [0.5, 0.35, 0.15],
    actionsToComplete: [3, 20] as [number, number], // VARSAYIM (ASSUMPTION)
    storyEndInci: 5,
  },
  /** docs/24 §3.5 Coin sources. */
  income: {
    requestBase: 40, // core `coinReward`: 40 + 12 x AS + 4 x max(0, AS - 10)^2 (docs/20 §3.5); sim and core use the same rule
    requestSlope: 12,
    requestQuad: 4,
    requestQuadFrom: 10,
    zWeights: [[1, 0.5], [1.5, 0.35], [2, 0.15]] as [number, number][], // z distribution is an ASSUMPTION
    questBase: 30,
    discovery: 60,
    daily: 8,
    dailyCount: 3,
    dailyFromAs: 6, // docs/24 §3.3 AS 6 "3 suggestions per day"
    minigame: 3,
    eventToken: 3,
    /** Coin multiplier per source (tuning knob; excluding tutorial quests). */
    mul: {} as Record<string, number>,
  },
  /** Visitor request types (docs/20 §3.5). Cost and duration are an ASSUMPTION. */
  requests: {
    kinds: [
      { id: "malzeme", w: 3, mats: 3, sec: 15 },
      { id: "yemek", w: 2, mats: 0, sec: 20 },
      { id: "yerlestir", w: 3, mats: 0, sec: 20 },
      { id: "etkinlik", w: 1, mats: 0, sec: 30 },
      { id: "foto", w: 1, mats: 0, sec: 40 },
    ],
    /** Concurrent requests by Café level (docs/11 Café table). Conflicts with docs/24 "3 slots"; docs/11 is used here. */
    slotsByKafe: [0, 1, 2, 3, 3, 4, 4, 4],
    types10: 33, // VARSAYIM (ASSUMPTION): 11 templates x 3 tags
    recipeEvery: 3, // docs/20 §3.5: a recipe on every 3rd request
  },
  /** Creation model (docs/14, docs/24 §3.1). */
  creation: {
    fromAs: 4, // docs/24 §3.3 Creation Editor
    basicParts: 44, // docs/65 §1 principle 2 (44 free parts)
    basicFamilies: 6, // docs/14 §3.22 A-F (count is an ASSUMPTION)
    sizeClasses: 3,
    /** Range of the number of new types used in a Creation (limited by the remaining types). ASSUMPTION. */
    newTypes: [2, 6] as [number, number],
  },
  photo: { fromAs: 5, sec: 45 },
  activity: { sec: 12 },
  minigame: { sec: 40, fishFromAs: 9, rhythmFromAs: 15 },
  /** docs/28 §3.5 Harvest Festival. Assuming a July 1 launch, the window starts on day 81 (ASSUMPTION). */
  event: { startDay: 81, length: 42, minAs: 5, chain: 160, chainSteps: 8, chainEpPerStep: 150, nodes: 3, nodeCharges: 3, nodeRegen: 10, requestTokens: 3, shopItems: 12, shopTotal: 300, eventDecor: 8 },
  /** docs/24 §3.14, docs/25: paid pack (CP 0, 2 gift copies). Pack content is an ASSUMPTION. */
  paid: { founderDecor: 10, monthlyDecor: 6, giftCopies: 2, everyDays: 30 },
  /** Pearls supply/catalog (docs/24 §3.7). */
  inci: { achievements: 108, pages: 136, story: 15, event: 20, catalog: 240 },
  /** Achievements (docs/26 §3.6); the modeled families. */
  /** `content` = the achievement ID in the content pack (thresholds are read from there if present). */
  achievements: [
    { id: "yerlestirici", counter: "uniqueDecor", tiers: [10, 30, 60], content: "ach.decor.placer_01" },
    { id: "mimar", counter: "creations", tiers: [1, 4, 10] },
    { id: "parca_ustasi", counter: "partTypes", tiers: [8, 20, 35] },
    { id: "kasif", counter: "discoveries", tiers: [3, 8, 15] },
    { id: "zanaatkar", counter: "recipes", tiers: [5, 10, 12], content: "ach.craft.crafter_01" },
    { id: "iyi_komsu", counter: "requests", tiers: [5, 9, 12], content: "ach.social.neighbor_01" },
    { id: "fotografci", counter: "photos", tiers: [3, 8, 15] },
    { id: "ada_buyuten", counter: "parcels", tiers: [4, 6, 7] },
  ] as { id: string; counter: string; tiers: number[]; content?: string }[],
  versions: [
    { id: "1.0", day: 0, asCap: 25, parcelCap: 22, decor: 0, extraPages: 0, discoveries: 0, partTypes: 0, requestTypes: 0, quests: 0, photoThemes: 0, drip: 0 },
    // docs/54 §2: 1.1 in weeks 6-9, 1.2 in weeks 11-14; plan §10.2: 1.3 ~month 12, 1.4 ~month 18. Content counts are an ASSUMPTION.
    { id: "1.1", day: 45, asCap: 28, parcelCap: 26, decor: 100, extraPages: 6, discoveries: 12, partTypes: 10, requestTypes: 10, quests: 20, photoThemes: 0, drip: 40 },
    { id: "1.2", day: 87, asCap: 32, parcelCap: 30, decor: 120, extraPages: 6, discoveries: 12, partTypes: 20, requestTypes: 10, quests: 20, photoThemes: 0, drip: 150 },
    { id: "1.3", day: 365, asCap: 36, parcelCap: 33, decor: 200, extraPages: 12, discoveries: 16, partTypes: 15, requestTypes: 10, quests: 20, photoThemes: 0, drip: 120 },
    { id: "1.4", day: 547, asCap: 40, parcelCap: 36, decor: 250, extraPages: 14, discoveries: 16, partTypes: 15, requestTypes: 10, quests: 20, photoThemes: 0, drip: 120 },
  ] as VersionDef[],
  /** docs/24 §3.1 cumulative CP supply target per release (x1.2 coverage). */
  supplyTarget: { "1.0": 31925, "1.1": 51800, "1.2": 96400, "1.3": 174500, "1.4": 308800 } as Record<VersionId, number>,
  coverageMin: 1.2, // docs/24 §3.1
  channelShareMax: 0.55, // docs/24 §3.1, A8
  /** Action duration model (s; mean). Counterpart of docs/24 §3.12 `action-times.json`; an ASSUMPTION until the playtest. */
  times: {
    harvest: 3.5, // docs/23 §3.4: 0.6-0.9 s animation + walking
    place: 12,
    craftBase: 6,
    craftUnit: 1,
    build: 20,
    upgrade: 18,
    parcel: 25,
    research: 15,
    claim: 4,
    buyRecipe: 8,
    market: 15,
    overhead: 3,
    jitter: 0.5, // duration x [1 - j/2, 1 + j/2]
    /** The action duration multiplier grows linearly with AS: from[1] while AS <= from[0], to[1] while AS >= to[0]. As the island grows, placement/navigation/reading take longer (ASSUMPTION; to be updated with the playtest). */
    pace: { from: [5, 1], to: [14, 1.5] } as { from: [number, number]; to: [number, number] },
  },
  /** docs/24 §3.12 profiles. `gundelik30` is an interpretation of plan §3.2 "~30 min per day" (docs/24 §8 open decision 10 sensitivity). */
  profiles: [
    { id: "yeni", firstDay: [60], daily: [], participation: 0, pays: false },
    { id: "gundelik", firstDay: [10, 10], daily: [10, 10], participation: 0.7, pays: false },
    { id: "aktif", firstDay: [60, 60, 60, 60], daily: [30, 30, 30], participation: 0.9, pays: false },
    { id: "odeyen", firstDay: [60, 60, 60, 60], daily: [30, 30, 30], participation: 0.9, pays: true },
    { id: "odemeyen", firstDay: [60, 60, 60, 60], daily: [30, 30, 30], participation: 0.9, pays: false },
    { id: "maraton", firstDay: [480], daily: [], participation: 0, pays: false },
    { id: "gundelik30", firstDay: [10, 10, 10], daily: [10, 10, 10], participation: 1, pays: false },
  ] as Profile[],
  sessionJitter: 0.1, // VARSAYIM (ASSUMPTION): session length +-10%
  policies: [
    { id: "dengeli", w: { build: 1.2, upgrade: 1.1, parcel: 1, research: 1, decor: 1, copy: 0.4, creation: 0.8, photo: 0.8, discovery: 1, request: 1, minigame: 0.6, buyRecipe: 1, learn: 1, museum: 1, market: 1 }, freePlay: 0.25, creationSec: [180, 420], creationParts: [6, 24], copyProb: 0.3, quests: true, unlockBonus: 60 },
    { id: "dekorator", w: { build: 0.8, upgrade: 0.7, parcel: 0.9, research: 0.8, decor: 1.6, copy: 0.8, creation: 1.4, photo: 1, discovery: 0.8, request: 0.9, minigame: 0.4, buyRecipe: 1.3, learn: 1.3, museum: 0.8, market: 1 }, freePlay: 0.35, creationSec: [300, 720], creationParts: [10, 40], copyProb: 0.7, quests: true, unlockBonus: 50 },
    { id: "insaatci", w: { build: 1.8, upgrade: 1.8, parcel: 1.3, research: 1.1, decor: 0.6, copy: 0.1, creation: 0.4, photo: 0.5, discovery: 0.8, request: 1.1, minigame: 0.4, buyRecipe: 0.6, learn: 0.7, museum: 0.8, market: 1 }, freePlay: 0.15, creationSec: [150, 300], creationParts: [6, 14], copyProb: 0.1, quests: true, unlockBonus: 70 },
    { id: "koleksiyoncu", w: { build: 1, upgrade: 0.9, parcel: 1.1, research: 1, decor: 1.2, copy: 0.2, creation: 0.6, photo: 1.2, discovery: 1.6, request: 1, minigame: 1.5, buyRecipe: 1.2, learn: 1.3, museum: 1.5, market: 1 }, freePlay: 0.2, creationSec: [180, 360], creationParts: [6, 16], copyProb: 0.15, quests: true, unlockBonus: 60 },
    { id: "eniyileyici", w: { build: 1, upgrade: 1, parcel: 1, research: 1, decor: 1, copy: 1, creation: 1, photo: 1, discovery: 1, request: 1, minigame: 1, buyRecipe: 1, learn: 1, museum: 1, market: 1 }, freePlay: 0.03, creationSec: [120, 180], creationParts: [10, 12], copyProb: 0, quests: true, unlockBonus: 0 },
    { id: "minimal", w: { build: 1, upgrade: 0.8, parcel: 0.7, research: 0.3, decor: 1.4, copy: 0.6, creation: 0, photo: 0, discovery: 0.5, request: 0.8, minigame: 0, buyRecipe: 1, learn: 0.8, museum: 0, market: 0 }, freePlay: 0.35, creationSec: [0, 0], creationParts: [0, 0], copyProb: 0.6, quests: true, unlockBonus: 40 },
    { id: "gorevsiz", w: { build: 1.2, upgrade: 1.1, parcel: 1, research: 1, decor: 1, copy: 0.4, creation: 0.8, photo: 0.8, discovery: 1, request: 1, minigame: 0.6, buyRecipe: 1, learn: 1, museum: 1, market: 1 }, freePlay: 0.25, creationSec: [180, 420], creationParts: [6, 24], copyProb: 0.3, quests: false, unlockBonus: 60 },
  ] as Policy[],
  /** docs/24 §3.4 reference curve (active profile, net play time). band: acceptance band. */
  targets: [
    { label: "10 dk", hours: 10 / 60, day: 1, as: 3, band: 0.15 },
    { label: "30 dk", hours: 0.5, day: 1, as: 5, band: 0.15 },
    { label: "1 saat", hours: 1, day: 1, as: 7, band: 0.15 },
    { label: "3 saat", hours: 3, day: 1, as: 10, band: 0.15 },
    { label: "1 gün", hours: 4, day: 1, as: 11, band: 0.2 },
    { label: "3 gün", hours: 7, day: 3, as: 13, band: 0.2 },
    { label: "7 gün", hours: 13, day: 7, as: 15, band: 0.15 },
    { label: "30 gün", hours: 47.5, day: 30, as: 20, band: 0.2 },
    { label: "90 gün", hours: 137.5, day: 90, as: 25, band: 0.2 },
    { label: "6 ay", hours: 272.5, day: 180, as: 28.5, band: 0.2 },
    { label: "1 yıl", hours: 550, day: 365, as: 33.5, band: 0.2 },
    { label: "18 ay", hours: 823, day: 547, as: 37, band: 0.2 },
    { label: "2 yıl", hours: 1097.5, day: 730, as: 40, band: 0.15 },
  ],
  /** docs/09 §6 parcel targets (total parcels, net hours). */
  parcelTargets: [
    { label: "30 dk", hours: 0.5, n: 5 },
    { label: "1 saat", hours: 1, n: 6 },
    { label: "1 gün", hours: 4, n: 9 },
    { label: "7 gün", hours: 13, n: 12 },
    { label: "30 gün", hours: 47.5, n: 16 },
    { label: "90 gün", hours: 137.5, n: 22 },
    { label: "6 ay", hours: 272.5, n: 26 },
  ],
  /** docs/26 §3.4 page targets (active profile). */
  pageTargets: [
    { label: "30 dk", hours: 0.5, n: 1 },
    { label: "1 gün", hours: 4, n: 5 },
    { label: "7 gün", hours: 13, n: 12 },
    { label: "30 gün", hours: 47.5, n: 22 },
    { label: "90 gün", hours: 137.5, n: 43 },
  ],
  /** docs/24 §3.12 alarm thresholds. */
  alarms: {
    a3: [[10, 10], [20, 20], [Infinity, 45]] as [number, number][], // [AS upper bound (exclusive), p90 min]
    a4: { maxAs: 15, maxUnlockShare: 0.45, rateRatio: 0.5, harvestOnlyFactor: 3.6 },
    a5: { ratio: 3, share: 0.2, consecutive: 5 },
    a6: 0.4,
    a7: 0.25,
    a8: { dekoratorMinimalAs: 13, day: 30 },
    a9: 0.01,
    a10: 0.5,
    a11: 30,
    a13: { p: 0.25, minutes: [10, 30, 60], as: [3, 5, 7], sikkeBlockedSec: 120 },
    a14: { maratonShare: 0.6 },
    a15: { minDays: 30, maxCapDays: 120, supplyShare: 0.85 },
    a16: { aktif: [20, 28], gundelik: [42, 60] }, // month
    a17: 0.1,
  },
  /** Run counts. docs/24 §3.12: 500 (180 days), long horizon 100. CLI `--hizli` shrinks them. */
  runs: { mc: 500, policy: 100, long: 100, maraton: 100, frozen: 30 },
  horizon: { mc: 180, aktifLong: 730, gundelikLong: 1825, frozen: 365 },
  seed: 20261001,
};

export type SimConfig = typeof DEFAULT_CONFIG;

/** Deep copy for tests (breaking the config is fine; the default does not change). */
export function cloneConfig(cfg: SimConfig = DEFAULT_CONFIG): SimConfig {
  return structuredClone(cfg);
}
