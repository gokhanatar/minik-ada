import { SAVE_VERSION, type SaveRoot } from "@minik/schema";

export interface NewProfileInput {
  playerId: string;
  deviceId: string;
  createdAt: number;
  /** Belirleyici rastgelelik tohumu (uint32); çağıran üretir, core rastgelelik üretmez. */
  seed: number;
  contentVersion: string;
  appBuild: number;
  manifestHash: string;
}

/** İlk kurulum profili (docs/39 §3.6 A1 "ilk kurulum"). Çocuk Modu varsayılan durumdur (K14). */
export function createProfile(p: NewProfileInput): SaveRoot {
  return {
    meta: {
      saveVersion: SAVE_VERSION,
      contentVersion: p.contentVersion,
      appBuild: p.appBuild,
      playerId: p.playerId,
      deviceId: p.deviceId,
      deviceHistory: [],
      seq: 0,
      nextUid: 1,
      createdAt: p.createdAt,
      writtenAt: p.createdAt,
      playTimeMs: 0,
      sync: { vector: { [p.deviceId]: 0 }, lastUploadedSeq: null },
      integrity: { prevHash: "", commandCount: 0, earned: {}, spent: {} },
      remoteContent: { manifestHash: p.manifestHash },
      rng: { seed: p.seed >>> 0, counter: 0 },
      clock: { cycleMs: 0, dayCount: 0 },
    },
    idTable: [],
    player: {
      id: p.playerId,
      account: { kind: "local" },
      settings: {
        locale: "tr",
        labels: true,
        voiceGuide: false,
        relaxations: [],
        handed: "right",
        textScale: 100,
        reducedMotion: false,
        reducedEffects: false,
        highContrast: false,
        haptics: 2,
        volume: { music: 70, ambient: 80, ui: 80, build: 90, character: 80, env: 80, event: 80 },
        quality: "auto",
        dragMode: "drag",
        snapYaw15: true,
        watermark: true,
        seasonMode: "auto",
        backupNudge: true,
      },
      // Öğretici açık (docs/61): HUD kademeli belirir. Eski kayıtlarda bayrak yoktur: HUD eskisi gibi tam.
      flags: { "tut.on": true },
      tier: "easy",
    },
    character: {},
    inventory: {
      materials: {},
      recipes: [],
      items: [],
      cparts: [],
      favorites: [],
      recent: [],
      seenNew: [],
      grants: [],
      nodes: {},
      marketCycle: { refreshIx: 0, bought: {} },
    },
    wallet: { authority: "local", currencies: {}, entitlements: [], ledger: [] },
    islands: [
      {
        id: 1,
        kind: "home",
        name: { emblem: [0, 0, 0], status: "local_ok" },
        visibility: "private",
        level: 1,
        cp: 0,
        parcels: [
          { px: -1, pz: -1, order: 0 },
          { px: 0, pz: -1, order: 1 },
          { px: -1, pz: 0, order: 2 },
          { px: 0, pz: 0, order: 3 },
        ],
        terrain: [],
        zones: [],
        objects: [],
        objectExtra: {},
        activePets: [],
        detail: { used: 0, cap: 300 },
        uniqueSeen: [],
      },
    ],
    creations: [],
    blueprints: [],
    drawings: [],
    palettes: [],
    buildings: [],
    world: {},
    quests: { active: [], done: [], skipped: [], hidden: [] },
    collections: {},
    research: { done: [] },
    pets: [],
    npcs: [],
    events: {},
    social: { friends: [], visits: [], reactions: [], blocked: [] },
    purchases: [],
    trash: [],
    undo: [],
    journal: [],
    quarantine: [],
    stats: {},
  };
}
