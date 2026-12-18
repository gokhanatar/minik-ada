import type { BusId } from "../buses";
import { hashParts, seeded, type Rand } from "../rng";
import { pentaMidi } from "../theory";
import { murmurRecipe, planMurmur, voiceFromSeed, type Emotion, type VoiceKind } from "../voice/murmur";
import { bp, env, hp, lp, noise, tone } from "./dsl";
import { instrumentLayers } from "./instruments";
import { materialLayers, SIZE_SEMITONES, type SizeClass, type SoundMaterial } from "./materials";
import { gainLayers, normalizePeak, sanitize, shift, transposeLayers, type Layer, type Recipe } from "./recipe";

/**
 * Sound library: every audio event (cue) produces a parametric, deterministic recipe
 * (docs/34 §3.5-3.8, docs/19 §3.10 sound pairs). Same ID + parameters + variant = same sound;
 * small random variation (pitch +/- 1 semitone, gain +/- 1.5 dB) comes from the seed.
 */

export const CUE_IDS = [
  // UI (docs/34 §3.6)
  "ui.tap",
  "ui.select",
  "ui.confirm",
  "ui.cancel",
  "ui.sheet_open",
  "ui.sheet_close",
  "ui.tab",
  "ui.denied",
  "ui.reward",
  "ui.budget_full",
  "ui.shutter",
  // Build (docs/34 §3.5)
  "build.pickup",
  "build.place",
  "build.snap",
  "build.surface_snap",
  "build.step",
  "build.rotate",
  "build.scale",
  "build.duplicate",
  "build.mirror",
  "build.paint",
  "build.store",
  "build.trash",
  "build.undo",
  "build.redo",
  "build.cancel",
  "build.fix",
  "build.finish",
  "build.unbox",
  "build.upgrade",
  // Validator states (docs/34 §3.7, docs/15 §3.6)
  "state.valid",
  "state.warning",
  "state.overlapping",
  "state.intersecting",
  "state.occupied",
  "state.reserved",
  "state.blocked",
  "state.outside_island",
  "state.floating",
  "state.unsupported",
  // Environment
  "env.gather_wood",
  "env.gather_stone",
  "env.gather",
  // Event / celebration
  "event.level_up",
  "event.confetti",
  "event.parcel",
  "event.pearl",
  // Minigames (docs/66 İP-19): pentatonic pads, drums, fishing-rod sounds, record found
  "game.pad",
  "game.drum",
  "game.cast",
  "game.tug",
  "game.catch",
  "game.record",
  // Character
  "char.murmur",
  "char.exclaim",
] as const;
export type CueId = (typeof CUE_IDS)[number];

export interface CueParams {
  material?: SoundMaterial;
  size?: SizeClass;
  /** 0..3; variant cycled in order for the same (event, material). */
  variant?: number;
  /** Climbing sequence step 1..8 (0 = none). */
  ladderStep?: number;
  /** Reward amount (at most 5 notes). */
  amount?: number;
  /** Tab order 1..4. */
  tab?: number;
  /** Scale step (-4..4; goes lower while growing). */
  step?: number;
  voiceSeed?: number;
  voiceKind?: VoiceKind;
  emotion?: Emotion;
  syllables?: number;
  lineSeed?: number;
  /** Rhythm pad 0..4 (C D E G A); pitch of `game.pad`. */
  pad?: number;
}

export type CueGroup = "ui" | "build" | "state" | "env" | "event" | "char";

export interface CueDef {
  group: CueGroup;
  bus: BusId;
  /** 1-9; when the limit is exceeded, lower priority goes silent (docs/34 §3.10). */
  priority: number;
  maxInstances: number;
  cooldownMs: number;
  /** Duration limit (s): effect 1.2, celebration 4. */
  maxDur: number;
  /** Whether material variation (pitch/gain) is applied. */
  vary: boolean;
  /** Whether material and size pitch are applied. */
  sized: boolean;
  /** Visual counterpart of the sound (docs/44 §3.6, mandatory). */
  visualCue: string;
  build(p: CueParams, r: Rand): Layer[];
}

/** Priorities (docs/34 §3.10): guidance > status > build > UI > celebration > character > environment. */
export const PRIORITY = { voiceGuide: 9, state: 8, build: 7, ui: 6, celebration: 5, character: 4, environment: 3, ambience: 2 } as const;

const mat = (p: CueParams): SoundMaterial => p.material ?? "toy";

const notes = (inst: Parameters<typeof instrumentLayers>[0], seq: ReadonlyArray<readonly [number, number, number]>, vel = 0.6, dur = 0.3): Layer[] =>
  seq.flatMap(([t, midi, v]) => instrumentLayers(inst, midi, v * vel, dur, t));

/** Celebration phrase: rising pentatonic arpeggio (same key as the music, does not interrupt it). */
function phrase(start: number, steps: readonly number[], gap: number, inst: Parameters<typeof instrumentLayers>[0] = "marimba", base = 72): Layer[] {
  return steps.flatMap((s, i) => instrumentLayers(inst, pentaMidi(s, base), i === steps.length - 1 ? 0.75 : 0.6, 0.4, start + i * gap));
}

function confettiLayers(r: Rand, start: number, n: number): Layer[] {
  const out: Layer[] = [];
  for (let i = 0; i < n; i++) {
    const t = start + r.range(0, 0.7);
    out.push(noise("white", t, env(0.004, r.range(0.025, 0.05), r.range(0.05, 0.1)), bp(r.range(3000, 5200), 2.5)));
  }
  for (let i = 0; i < 3; i++) out.push(...instrumentLayers("glocken", pentaMidi(10 + r.int(5), 72), 0.3, 0.3, start + 0.1 + i * r.range(0.15, 0.25)));
  return out;
}

const D: Record<CueId, Omit<CueDef, "visualCue"> & { visualCue?: string }> = {
  // ---------- UI: a single "UI instrument" (soft wood + felt), in the music's key ----------
  "ui.tap": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 2, cooldownMs: 60, maxDur: 0.12, vary: false, sized: false,
    build: () => [tone("sine", 1046.5, 0, env(0.003, 0.04, 0.22)), noise("white", 0, env(0.003, 0.006, 0.04), hp(2000))],
  },
  "ui.select": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 2, cooldownMs: 60, maxDur: 0.2, vary: false, sized: false,
    build: () => [tone("sine", 660, 0, env(0.003, 0.05, 0.28), { to: 990, glide: 0.03 })],
  },
  "ui.confirm": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 1, cooldownMs: 60, maxDur: 0.5, vary: false, sized: false,
    build: () => notes("ui_wood", [[0, 79, 1], [0.07, 84, 1]], 0.7),
  },
  "ui.cancel": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 1, cooldownMs: 60, maxDur: 0.4, vary: false, sized: false,
    build: () => [tone("sine", 659.3, 0, env(0.004, 0.16, 0.3), { to: 587.3, glide: 0.08 }), tone("triangle", 1318.5, 0, env(0.003, 0.05, 0.06), { filter: lp(2500) })],
  },
  "ui.sheet_open": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 1, cooldownMs: 60, maxDur: 0.4, vary: false, sized: false,
    build: () => [noise("pink", 0, env(0.03, 0.12, 0.16), bp(800, 0.8, 1800))],
  },
  "ui.sheet_close": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 1, cooldownMs: 60, maxDur: 0.4, vary: false, sized: false,
    build: () => [noise("pink", 0, env(0.03, 0.12, 0.16), bp(1800, 0.8, 800))],
  },
  "ui.tab": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 1, cooldownMs: 60, maxDur: 0.3, vary: false, sized: false,
    build: (p) => instrumentLayers("ui_wood", pentaMidi(Math.max(0, Math.min(3, (p.tab ?? 1) - 1)), 72), 0.6, 0.1),
  },
  // "Nope": low, single, short, soft; not a "wrong" buzzer (docs/34 §3.6, plan §5.4).
  "ui.denied": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 1, cooldownMs: 250, maxDur: 0.5, vary: false, sized: false,
    build: () => [
      tone("sine", 220, 0, env(0.012, 0.26, 0.3), { to: 196, glide: 0.18, filter: lp(900) }),
      tone("triangle", 440, 0, env(0.01, 0.12, 0.05), { to: 392, glide: 0.18, filter: lp(1200) }),
    ],
  },
  "ui.reward": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 1, cooldownMs: 120, maxDur: 0.9, vary: false, sized: false,
    build: (p) => {
      const n = Math.max(1, Math.min(5, Math.ceil(Math.log2(Math.max(1, p.amount ?? 1)) / 2) + 1));
      return phrase(0, [0, 1, 2, 3, 4].slice(0, n), 0.06, "marimba", 72);
    },
  },
  "ui.budget_full": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 1, cooldownMs: 400, maxDur: 0.6, vary: false, sized: false,
    build: () => [tone("sine", 1318.5, 0, env(0.003, 0.4, 0.2)), tone("sine", 3164, 0, env(0.003, 0.12, 0.05)), tone("sine", 400, 0, env(0.003, 0.03, 0.1))],
  },
  "ui.shutter": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 1, cooldownMs: 200, maxDur: 0.2, vary: false, sized: false,
    build: () => [noise("white", 0, env(0.003, 0.015, 0.2), bp(2500, 2)), noise("white", 0.05, env(0.003, 0.02, 0.15), bp(1800, 2))],
  },

  // ---------- Build ----------
  "build.pickup": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 3, cooldownMs: 40, maxDur: 0.6, vary: true, sized: true,
    build: (p, r) => materialLayers(mat(p), "pickup", r),
  },
  "build.place": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 3, cooldownMs: 40, maxDur: 1.2, vary: true, sized: true,
    build: (p, r) => materialLayers(mat(p), "place", r),
    visualCue: "placement.squash_ring",
  },
  "build.snap": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 2, cooldownMs: 40, maxDur: 0.3, vary: true, sized: true,
    build: (p, r) => materialLayers(mat(p), "snap", r),
    visualCue: "placement.socket_glow",
  },
  "build.surface_snap": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.1, vary: false, sized: false,
    build: () => [tone("sine", 1800, 0, env(0.003, 0.015, 0.12))],
  },
  // Grid / angle / shape step: at most 12/s (cooldown 83 ms).
  "build.step": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 83, maxDur: 0.1, vary: false, sized: false,
    build: () => [tone("sine", 1500, 0, env(0.003, 0.012, 0.12)), noise("white", 0, env(0.003, 0.005, 0.05), hp(3000))],
  },
  "build.rotate": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.3, vary: false, sized: false,
    build: () => [
      noise("white", 0, env(0.005, 0.06, 0.16), bp(1200, 2, 2400)),
      tone("sine", 600, 0, env(0.003, 0.05, 0.1), { to: 900 }),
      tone("sine", 1400, 0.07, env(0.003, 0.015, 0.12)),
    ],
  },
  "build.scale": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.5, vary: false, sized: false,
    build: (p) => instrumentLayers("marimba", pentaMidi(4 - Math.max(-4, Math.min(4, p.step ?? 0)), 72), 0.5, 0.1),
  },
  "build.duplicate": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.3, vary: false, sized: false,
    build: () => [
      tone("sine", 700, 0, env(0.003, 0.05, 0.3), { to: 500, glide: 0.03 }),
      tone("sine", 741.6, 0.07, env(0.003, 0.05, 0.2), { to: 529.7, glide: 0.03 }),
    ],
  },
  "build.mirror": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.3, vary: false, sized: false,
    build: () => [tone("sine", 500, 0, env(0.004, 0.05, 0.22), { to: 800 }), tone("sine", 800, 0.065, env(0.004, 0.05, 0.22), { to: 500 })],
  },
  "build.paint": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.2, vary: false, sized: false,
    build: () => [noise("white", 0, env(0.006, 0.06, 0.2), bp(2000, 1.5, 3500)), tone("sine", 900, 0, env(0.003, 0.03, 0.08), { to: 1300 })],
  },
  // Store: a "thup" dropping into the box + lid (material-independent).
  "build.store": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 2, cooldownMs: 40, maxDur: 0.4, vary: true, sized: false,
    build: () => [
      tone("sine", 300, 0, env(0.003, 0.07, 0.4), { to: 180 }),
      noise("brown", 0, env(0.003, 0.04, 0.2), lp(600)),
      tone("sine", 520, 0.12, env(0.003, 0.03, 0.2)),
      noise("white", 0.12, env(0.003, 0.01, 0.1), bp(1800, 3)),
    ],
    visualCue: "placement.into_box",
  },
  // Delete: a soft "poof" + paper rustle; not an explosion.
  "build.trash": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 2, cooldownMs: 40, maxDur: 0.4, vary: true, sized: false,
    build: () => [noise("pink", 0, env(0.01, 0.18, 0.3), lp(1500, 0.7, 500)), noise("white", 0, env(0.01, 0.1, 0.08), bp(3500, 1))],
    visualCue: "placement.dust_puff",
  },
  "build.undo": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.3, vary: false, sized: false,
    build: () => [tone("sine", 1100, 0, env(0.01, 0.15, 0.22, 0.03), { to: 600, glide: 0.14 }), noise("pink", 0, env(0.01, 0.12, 0.05), bp(2000, 1, 1000))],
    visualCue: "hud.undo_spin",
  },
  "build.redo": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.3, vary: false, sized: false,
    build: () => [tone("sine", 600, 0, env(0.01, 0.15, 0.22, 0.03), { to: 1100, glide: 0.14 }), noise("pink", 0, env(0.01, 0.12, 0.05), bp(1000, 1, 2000))],
    visualCue: "hud.redo_spin",
  },
  "build.cancel": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.2, vary: false, sized: false,
    build: () => [tone("sine", 700, 0, env(0.008, 0.1, 0.18), { to: 450 })],
  },
  "build.fix": {
    group: "build", bus: "build", priority: PRIORITY.build, maxInstances: 1, cooldownMs: 60, maxDur: 0.6, vary: true, sized: true,
    build: (p, r) => [noise("pink", 0, env(0.02, 0.15, 0.1), bp(900, 1, 2000)), ...shift(materialLayers(mat(p), "place", r), 0.16)],
  },
  "build.finish": {
    group: "build", bus: "event", priority: PRIORITY.celebration, maxInstances: 1, cooldownMs: 500, maxDur: 4, vary: false, sized: false,
    build: (_p, r) => [noise("pink", 0, env(0.05, 0.35, 0.1), bp(600, 1, 2400)), ...phrase(0.25, [0, 2, 4, 5], 0.1), ...confettiLayers(r, 0.55, 4)],
    visualCue: "editor.bake_sparkle",
  },
  // Unboxing: cardboard + spring + material burst + celebration phrase (2-4 s, docs/34 §3.5).
  "build.unbox": {
    group: "build", bus: "event", priority: PRIORITY.celebration, maxInstances: 1, cooldownMs: 800, maxDur: 4, vary: false, sized: false,
    build: (p, r) => [
      noise("pink", 0, env(0.01, 0.15, 0.22), bp(1200, 1, 600)),
      noise("pink", 0.18, env(0.003, 0.04, 0.2), bp(900, 1.5)),
      noise("pink", 0.26, env(0.003, 0.04, 0.18), bp(1000, 1.5)),
      tone("sine", 200, 0.32, env(0.005, 0.3, 0.2), { to: 420, glide: 0.12, vibrato: { rate: 14, cents: 120 } }),
      ...[0.55, 0.65, 0.73, 0.8].flatMap((t, i) => gainLayers(shift(materialLayers(p.material ?? "wood", "place", seeded(r.int(1e9) + i)), t), 0.45)),
      ...phrase(1.0, [0, 2, 3, 4, 5], 0.12),
      ...instrumentLayers("glocken", pentaMidi(10, 72), 0.35, 0.4, 1.5),
    ],
    visualCue: "building.unbox",
  },
  "build.upgrade": {
    group: "build", bus: "event", priority: PRIORITY.celebration, maxInstances: 1, cooldownMs: 800, maxDur: 4, vary: false, sized: false,
    build: (p, r) => [
      noise("pink", 0, env(0.01, 0.12, 0.2), bp(1300, 1, 700)),
      tone("sine", 260, 0.18, env(0.005, 0.25, 0.18), { to: 520, glide: 0.1, vibrato: { rate: 14, cents: 100 } }),
      ...[0.4, 0.5, 0.58].flatMap((t, i) => gainLayers(shift(materialLayers(p.material ?? "wood", "place", seeded(r.int(1e9) + i)), t), 0.45)),
      ...phrase(0.75, [2, 3, 4, 5, 7], 0.11),
    ],
    visualCue: "building.level_up",
  },

  // ---------- 10 states: red low/dull, purple airy/rising, yellow soft/short ----------
  "state.valid": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.1, vary: false, sized: false,
    build: () => [tone("sine", 900, 0, env(0.003, 0.035, 0.1), { to: 1300, glide: 0.03 })],
    visualCue: "ghost.valid_glow",
  },
  "state.warning": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.45, vary: false, sized: false,
    build: () => [tone("sine", 880, 0, env(0.006, 0.2, 0.2)), tone("sine", 880, 0.16, env(0.006, 0.22, 0.2), { to: 905, glide: 0.12 })],
    visualCue: "ghost.warn_dots",
  },
  "state.overlapping": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.45, vary: false, sized: false,
    build: () => [noise("pink", 0, env(0.015, 0.12, 0.22), bp(700, 1.5, 1400)), tone("sine", 300, 0, env(0.01, 0.1, 0.12), { to: 420 })],
    visualCue: "ghost.overlap_dots",
  },
  "state.intersecting": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.5, vary: false, sized: false,
    build: () => [
      tone("sine", 140, 0, env(0.003, 0.1, 0.42), { to: 110 }),
      noise("brown", 0, env(0.003, 0.05, 0.22), lp(400)),
      tone("sine", 130, 0.12, env(0.003, 0.08, 0.26), { to: 105 }),
      noise("brown", 0.12, env(0.003, 0.04, 0.14), lp(380)),
    ],
    visualCue: "ghost.hatch_cross",
  },
  "state.occupied": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.5, vary: false, sized: false,
    build: () => [
      tone("sine", 180, 0, env(0.003, 0.1, 0.42), { to: 150 }),
      noise("brown", 0, env(0.003, 0.04, 0.2), lp(500)),
      tone("sine", 560, 0.1, env(0.003, 0.025, 0.12)),
    ],
    visualCue: "ghost.hatch_cells",
  },
  "state.reserved": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.5, vary: false, sized: false,
    build: () => [0, 0.07, 0.14].flatMap((t) => [tone("sine", 400, t, env(0.003, 0.035, 0.3), { to: 380 }), noise("white", t, env(0.003, 0.008, 0.07), bp(1000, 4))]),
    visualCue: "ghost.fence",
  },
  "state.blocked": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.8, vary: false, sized: false,
    build: () => [
      ...[0, 0.14, 0.28].flatMap((t) => [tone("sine", 220, t, env(0.003, 0.06, 0.36), { to: 200 }), noise("brown", t, env(0.003, 0.02, 0.18), lp(900))]),
      tone("sawtooth", 200, 0.45, env(0.02, 0.12, 0.1, 0.04), { to: 235, glide: 0.14, filter: bp(700, 3) }),
    ],
    visualCue: "ghost.door_path",
  },
  "state.outside_island": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.6, vary: false, sized: false,
    build: () => [noise("pink", 0, env(0.04, 0.35, 0.22), lp(500, 0.7, 250)), tone("sine", 260, 0.22, env(0.003, 0.06, 0.2), { to: 520, glide: 0.04 })],
    visualCue: "ghost.shore_glow",
  },
  "state.floating": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.5, vary: false, sized: false,
    build: () => [
      tone("sine", 900, 0, env(0.02, 0.25, 0.16, 0.05), { to: 1500, glide: 0.25 }),
      noise("pink", 0, env(0.03, 0.25, 0.05), bp(2500, 1.5, 4000)),
    ],
    visualCue: "ghost.float_ring",
  },
  "state.unsupported": {
    group: "state", bus: "build", priority: PRIORITY.state, maxInstances: 1, cooldownMs: 0, maxDur: 0.5, vary: false, sized: false,
    build: () => [
      tone("sine", 440, 0, env(0.005, 0.3, 0.24), { to: 700, glide: 0.2, vibrato: { rate: 16, cents: 150 } }),
      noise("pink", 0, env(0.02, 0.2, 0.05), bp(3000, 1.5, 4200)),
    ],
    visualCue: "ghost.link_blink",
  },

  // ---------- Environment ----------
  "env.gather_wood": {
    group: "env", bus: "environment", priority: PRIORITY.environment, maxInstances: 2, cooldownMs: 60, maxDur: 0.8, vary: true, sized: false,
    build: (_p, r) => [
      tone("sine", 380, 0, env(0.003, 0.08, 0.4), { to: 330 }),
      noise("white", 0, env(0.003, 0.02, 0.2), bp(1600, 2)),
      ...gainLayers(shift(materialLayers("wood", "pickup", r), 0.1), 0.5),
      ...instrumentLayers("marimba", 79, 0.5, 0.2, 0.16),
    ],
    visualCue: "hud.resource_fly",
  },
  "env.gather_stone": {
    group: "env", bus: "environment", priority: PRIORITY.environment, maxInstances: 2, cooldownMs: 60, maxDur: 0.8, vary: true, sized: false,
    build: () => [
      tone("sine", 220, 0, env(0.003, 0.09, 0.42), { to: 190 }),
      noise("white", 0, env(0.003, 0.012, 0.15), bp(2400, 4)),
      noise("pink", 0.01, env(0.005, 0.06, 0.06), bp(2000, 1.5)),
      ...instrumentLayers("marimba", 76, 0.5, 0.2, 0.16),
    ],
    visualCue: "hud.resource_fly",
  },
  "env.gather": {
    group: "env", bus: "environment", priority: PRIORITY.environment, maxInstances: 2, cooldownMs: 60, maxDur: 0.8, vary: true, sized: false,
    build: (p, r) => [...materialLayers(mat(p), "pickup", r), ...instrumentLayers("marimba", 81, 0.5, 0.2, 0.14)],
    visualCue: "hud.resource_fly",
  },

  // ---------- Event / celebration (2-4 s; in the music's key, layered on top) ----------
  "event.level_up": {
    group: "event", bus: "event", priority: PRIORITY.celebration, maxInstances: 1, cooldownMs: 1000, maxDur: 4, vary: false, sized: false,
    build: (_p, r) => [
      ...phrase(0, [0, 2, 4, 5, 7], 0.14, "marimba"),
      ...[0, 2, 4].flatMap((s) => instrumentLayers("felt_piano", pentaMidi(s, 72), 0.55, 1.0, 0.8)),
      ...instrumentLayers("glocken", pentaMidi(10, 72), 0.4, 0.5, 0.8),
      ...instrumentLayers("glocken", pentaMidi(12, 72), 0.3, 0.5, 1.05),
      ...[0.8, 0.95, 1.1].flatMap((t) => instrumentLayers("shaker", 72, 0.5, 0.1, t + r.range(0, 0.02))),
    ],
    visualCue: "hud.level_banner_confetti",
  },
  "event.confetti": {
    group: "event", bus: "event", priority: PRIORITY.celebration, maxInstances: 1, cooldownMs: 500, maxDur: 2.5, vary: false, sized: false,
    build: (_p, r) => confettiLayers(r, 0, 8),
    visualCue: "vfx.paper_confetti",
  },
  "event.parcel": {
    group: "event", bus: "event", priority: PRIORITY.celebration, maxInstances: 1, cooldownMs: 1000, maxDur: 4, vary: false, sized: false,
    build: () => [
      noise("pink", 0, env(0.3, 0.9, 0.15), lp(400, 0.7, 1500)),
      ...[0, 2, 4, 3].flatMap((s, i) => instrumentLayers("felt_piano", pentaMidi(s, 60), 0.5, 1.5, 0.4 + i * 0.03)),
    ],
    visualCue: "island.fog_lift",
  },
  "event.pearl": {
    group: "event", bus: "event", priority: PRIORITY.celebration, maxInstances: 1, cooldownMs: 300, maxDur: 1.5, vary: false, sized: false,
    build: () => [...instrumentLayers("glocken", pentaMidi(9, 72), 0.45, 0.4, 0), ...instrumentLayers("glocken", pentaMidi(12, 72), 0.4, 0.4, 0.09)],
    visualCue: "hud.pearl_shine",
  },

  // ---------- Minigames: no error sound, every tap makes a pleasant sound ----------
  "game.pad": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 3, cooldownMs: 40, maxDur: 1.4, vary: false, sized: false,
    build: (p) => {
      const s = Math.max(0, Math.min(4, Math.floor(p.pad ?? 0)));
      return [...instrumentLayers("marimba", pentaMidi(s, 72), 0.8, 0.5), ...instrumentLayers("glocken", pentaMidi(s, 84), 0.25, 0.3, 0.01)];
    },
  },
  "game.drum": {
    group: "ui", bus: "ui", priority: PRIORITY.ui, maxInstances: 2, cooldownMs: 50, maxDur: 0.5, vary: false, sized: false,
    build: () => [tone("sine", 150, 0, env(0.004, 0.16, 0.6), { to: 90, glide: 0.08 }), noise("pink", 0, env(0.004, 0.05, 0.18), bp(900, 1.2))],
  },
  "game.cast": {
    group: "env", bus: "environment", priority: PRIORITY.environment, maxInstances: 1, cooldownMs: 200, maxDur: 0.9, vary: false, sized: false,
    build: () => [
      noise("pink", 0, env(0.02, 0.18, 0.2), bp(1400, 0.8, 600)),
      noise("white", 0.2, env(0.01, 0.1, 0.16), bp(2200, 1.4)),
      tone("sine", 392, 0.28, env(0.01, 0.3, 0.2), { to: 330, glide: 0.2 }),
    ],
  },
  "game.tug": {
    group: "env", bus: "environment", priority: PRIORITY.environment, maxInstances: 1, cooldownMs: 150, maxDur: 1.3, vary: false, sized: false,
    build: () => [...instrumentLayers("kalimba", pentaMidi(2, 72), 0.55, 0.25), ...instrumentLayers("kalimba", pentaMidi(3, 72), 0.5, 0.25, 0.1)],
  },
  "game.catch": {
    group: "event", bus: "event", priority: PRIORITY.celebration, maxInstances: 1, cooldownMs: 600, maxDur: 2, vary: false, sized: false,
    build: (_p, r) => [
      ...phrase(0, [0, 2, 4, 5], 0.1, "marimba", 72),
      noise("white", 0.05, env(0.01, 0.12, 0.14), bp(r.range(2500, 3400), 2)),
      ...instrumentLayers("glocken", pentaMidi(7, 72), 0.4, 0.5, 0.45),
    ],
    visualCue: "vfx.catch_sparkle",
  },
  "game.record": {
    group: "event", bus: "event", priority: PRIORITY.celebration, maxInstances: 1, cooldownMs: 800, maxDur: 3, vary: false, sized: false,
    build: () => [
      ...phrase(0, [0, 2, 4, 5, 7], 0.12, "marimba", 72),
      ...[0, 2, 4].flatMap((st) => instrumentLayers("felt_piano", pentaMidi(st, 72), 0.5, 0.9, 0.7)),
      ...instrumentLayers("glocken", pentaMidi(9, 72), 0.4, 0.5, 0.75),
    ],
    visualCue: "vfx.record_glow",
  },

  // ---------- Character: murmur language ----------
  "char.murmur": {
    group: "char", bus: "character", priority: PRIORITY.character, maxInstances: 2, cooldownMs: 0, maxDur: 1.7, vary: false, sized: false,
    build: (p) => {
      const v = voiceFromSeed(p.voiceSeed ?? 1, p.voiceKind ?? "adult");
      return murmurRecipe(planMurmur(v, p.emotion ?? "greet", p.syllables ?? 5, p.lineSeed ?? 1), v).layers;
    },
    visualCue: "npc.speech_bubble",
  },
  "char.exclaim": {
    group: "char", bus: "character", priority: PRIORITY.character, maxInstances: 1, cooldownMs: 300, maxDur: 0.4, vary: false, sized: false,
    build: (p) => {
      const v = voiceFromSeed(p.voiceSeed ?? 7, p.voiceKind ?? "player");
      return murmurRecipe(planMurmur(v, p.emotion === "bye" ? "bye" : "surprise", 1, p.lineSeed ?? 1), v).layers;
    },
    visualCue: "character.emote",
  },
};

export const CUES: Readonly<Record<CueId, CueDef>> = Object.fromEntries(
  Object.entries(D).map(([id, d]) => [id, { ...d, visualCue: d.visualCue ?? `${d.group}.${id.split(".")[1]}` }]),
) as Record<CueId, CueDef>;

export function isCueId(x: string): x is CueId {
  return (CUE_IDS as readonly string[]).includes(x);
}

/** Climbing sequence note (docs/34 §3.5): step 1..8 -> pentatonic from C5. Size-independent, stays in key. */
export function ladderLayers(step: number): Layer[] {
  if (step < 1) return [];
  const s = Math.min(8, Math.floor(step));
  return instrumentLayers("kalimba", pentaMidi(s - 1, 72), 0.5, 0.25, 0.035);
}

/** ID + parameters -> recipe. Pure and deterministic. */
export function buildCue(id: CueId, p: CueParams = {}): Recipe {
  const def = CUES[id];
  const variant = (((p.variant ?? 0) % 4) + 4) % 4;
  const seed = hashParts(id, p.material, p.size, variant, p.amount, p.tab, p.step, p.voiceSeed, p.voiceKind, p.emotion, p.syllables, p.lineSeed, p.pad);
  let layers = def.build(p, seeded(seed));
  let gain = 1;
  if (def.vary || def.sized) {
    const vr = seeded(seed ^ 0x9e3779b9);
    const pitch = (def.vary ? vr.signed() : 0) + (def.sized ? SIZE_SEMITONES[p.size ?? "medium"] : 0);
    layers = transposeLayers(layers, pitch);
    if (def.vary) gain = Math.pow(10, (vr.signed() * 1.5) / 20);
  }
  if (id === "build.place" && p.ladderStep) layers = [...layers, ...ladderLayers(p.ladderStep)];
  return sanitize(normalizePeak({ layers, gain }));
}
