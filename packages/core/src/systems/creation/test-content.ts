import type { ContentLookup } from "../../ports";
import { createProfile } from "../../state/profile";
import { Store } from "../../state/store";
import { createRegistry } from "..";

/**
 * Yalnızca testler: gerçek parça içeriği gelene kadar sahte ContentLookup (soketli blok, panel,
 * direk, platform, balon, malzemeli bayrak, kaldırılmış/miras parçalar, Canlandır davranışı).
 */

const box = (min: number[], size: number[]) => ({ min, size });
const sock = (type: string, pos: number[], normal: number[], extra: Record<string, unknown> = {}) => ({ type, pos, normal, ...extra });

const spatial = (o: Record<string, unknown>) => ({
  footprint: { w: 1, d: 1 },
  visualBounds: box([-8, 0, -8], [16, 16, 16]),
  height: 16,
  placementRule: "free",
  layer: 2,
  overlapClass: "structure",
  cost: 1,
  ...o,
});

export const DEFS: Record<string, Record<string, unknown>> = {
  "part.prim.block_01": {
    id: "part.prim.block_01",
    ver: 1,
    kind: "part",
    free: true,
    colorChannels: 1,
    defaultColors: [3],
    handles: [{ id: "R", kind: "round", min: 0, max: 4, step: 1, default: 1 }],
    tris: { lod0: 12 },
    spatial: spatial({
      collision: [box([-8, 0, -8], [16, 16, 16])],
      rotation: { step: 1, axes: "yaw+tilt" },
      scaleClass: "FREE",
      sockets: [
        sock("flat", [0, 16, 0], [0, 1, 0]),
        sock("flat", [0, 0, 0], [0, -1, 0]),
        sock("flat", [8, 8, 0], [1, 0, 0]),
        sock("flat", [-8, 8, 0], [-1, 0, 0]),
        sock("flat", [0, 8, 8], [0, 0, 1]),
        sock("flat", [0, 8, -8], [0, 0, -1]),
      ],
    }),
  },
  "part.prim.panel_01": {
    id: "part.prim.panel_01",
    ver: 1,
    kind: "part",
    free: true,
    colorChannels: 2,
    defaultColors: [5, 6],
    tris: { lod0: 12 },
    spatial: spatial({
      collision: [box([-16, 0, -2], [32, 32, 4])],
      rotation: { step: 1, axes: "yaw+tilt" },
      scaleClass: "FREE",
      sockets: [sock("edge", [0, 32, 0], [0, 1, 0]), sock("edge", [0, 0, 0], [0, -1, 0])],
    }),
  },
  "part.post.round_01": {
    id: "part.post.round_01",
    ver: 1,
    kind: "part",
    free: true,
    colorChannels: 1,
    defaultColors: [7],
    handles: [{ id: "H", kind: "height", min: 8, max: 96, step: 4, default: 32 }],
    tris: { lod0: 48 },
    spatial: spatial({
      collision: [box([-2, 0, -2], [4, 32, 4])],
      rotation: { step: 1, axes: "yaw" },
      scaleClass: "FIXED",
      sockets: [sock("peg", [0, 32, 0], [0, 1, 0]), sock("peg", [0, 0, 0], [0, -1, 0])],
    }),
  },
  "part.floor.platform_01": {
    id: "part.floor.platform_01",
    ver: 2,
    kind: "part",
    free: true,
    colorChannels: 1,
    defaultColors: [9],
    tris: { lod0: 24 },
    spatial: spatial({
      collision: [box([-16, 0, -16], [32, 4, 32])],
      rotation: { step: 90, axes: "yaw" },
      scaleClass: "FIXED",
      sockets: [sock("flat", [0, 4, 0], [0, 1, 0]), sock("hole", [-12, 0, -12], [0, -1, 0]), sock("hole", [12, 0, -12], [0, -1, 0]), sock("hole", [-12, 0, 12], [0, -1, 0]), sock("hole", [12, 0, 12], [0, -1, 0])],
    }),
  },
  "part.magic.balloon_01": {
    id: "part.magic.balloon_01",
    ver: 1,
    kind: "part",
    free: true,
    colorChannels: 1,
    defaultColors: [2],
    tris: { lod0: 80 },
    spatial: spatial({
      collision: [box([-8, 0, -8], [16, 16, 16])],
      rotation: { step: 15, axes: "yaw" },
      scaleClass: "LIMITED",
      selfSupported: true,
      sockets: [sock("hang", [0, 0, 0], [0, -1, 0])],
    }),
  },
  "part.trim.flag_01": {
    id: "part.trim.flag_01",
    ver: 1,
    kind: "part",
    recipe: "rcp.part.flag_01",
    colorChannels: 1,
    defaultColors: [1],
    tris: { lod0: 20 },
    spatial: spatial({
      collision: [box([-2, 0, -2], [4, 24, 4])],
      rotation: { step: 15, axes: "yaw" },
      scaleClass: "FIXED",
    }),
  },
  "part.old.block_01": { id: "part.old.block_01", ver: 1, kind: "part", deprecated: true, remapTo: { id: "part.prim.block_01", transform: { yawAdd: 90 } } },
  "part.old.legacy_01": {
    id: "part.old.legacy_01",
    ver: 3,
    kind: "part",
    deprecated: true,
    legacyMesh: true,
    colorChannels: 1,
    defaultColors: [0],
    spatial: spatial({ collision: [box([-8, 0, -8], [16, 8, 16])], rotation: { step: 90, axes: "yaw" }, scaleClass: "FIXED" }),
  },
  "beh.motion.spin_01": { id: "beh.motion.spin_01", ver: 1, triggers: ["always", "tap"], params: { speed: { min: 0, max: 2 } } },
};

export function fakeContent(extraRules: Record<string, unknown> = {}): ContentLookup {
  return {
    get: <T>(id: string) => DEFS[id] as T | undefined,
    rule: <T>(name: string) => extraRules[name] as T | undefined,
  };
}

export function testStore(content: ContentLookup = fakeContent()): Store {
  const root = createProfile({
    playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70",
    deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
    createdAt: 1,
    seed: 3,
    contentVersion: "1.0.0",
    appBuild: 1,
    manifestHash: "test",
  });
  // Editör testleri yetişkin cihazında: serbest metin ad gevşetmesi açık (Çocuk Modu testleri testkit'te).
  const adult = { ...root, player: { ...root.player, settings: { ...root.player.settings, relaxations: ["freeTextNames" as const] } } };
  return new Store(createRegistry(), adult, { dev: true, content });
}

export const BLOCK = "part.prim.block_01";
export const PANEL = "part.prim.panel_01";
export const POST = "part.post.round_01";
export const PLATFORM = "part.floor.platform_01";
export const BALLOON = "part.magic.balloon_01";
export const FLAG_PART = "part.trim.flag_01";
