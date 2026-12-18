import { midiToHz } from "../theory";
import { bp, env, hp, lp, noise, tone } from "./dsl";
import type { Layer } from "./recipe";

/**
 * Instrument bank (docs/34 §3.3): all short one-shot synthesis recipes. The music player,
 * UI sounds and the climbing sequence use the same instruments, so everything stays in key.
 */

export const INSTRUMENTS = [
  "felt_piano",
  "soft_bass",
  "kalimba",
  "marimba",
  "glocken",
  "pizzicato",
  "ukulele",
  "wood_perc",
  "shaker",
  "wind_chime",
  "ui_wood",
] as const;
export type InstrumentId = (typeof INSTRUMENTS)[number];

/** Single note: `midi` pitch, `vel` 0..1, `dur` the beat duration in seconds. */
export function instrumentLayers(id: InstrumentId, midi: number, vel: number, dur: number, start = 0): Layer[] {
  // Treble limit: upper partials that would land above 8 kHz are never generated (docs/34 §3.10).
  return rawLayers(id, midi, vel, dur, start).filter((l) => l.kind !== "tone" || l.freq <= 8000);
}

function rawLayers(id: InstrumentId, midi: number, vel: number, dur: number, start: number): Layer[] {
  const f = midiToHz(midi);
  const v = Math.max(0, Math.min(1, vel));
  switch (id) {
    case "felt_piano":
      return [
        tone("triangle", f, start, env(0.012, 1.2 + dur * 0.5, 0.42 * v), { filter: lp(1500 + v * 700, 0.5, 650) }),
        tone("sine", f * 2, start, env(0.01, 0.55, 0.1 * v)),
        noise("pink", start, env(0.003, 0.035, 0.04 * v), lp(700)),
      ];
    case "soft_bass":
      return [
        tone("sine", f, start, env(0.025, 0.5, 0.5 * v, dur * 0.6)),
        tone("triangle", f, start, env(0.02, 0.35, 0.12 * v, dur * 0.5), { filter: lp(480) }),
      ];
    case "kalimba":
      return [
        tone("sine", f, start, env(0.004, 1.0, 0.42 * v)),
        tone("sine", f * 5.4, start, env(0.003, 0.07, 0.1 * v)),
        noise("white", start, env(0.003, 0.01, 0.03 * v), bp(3200, 2)),
      ];
    case "marimba":
      return [
        tone("sine", f, start, env(0.004, 0.5, 0.45 * v)),
        tone("sine", f * 3.93, start, env(0.003, 0.07, 0.1 * v)),
        noise("pink", start, env(0.003, 0.012, 0.04 * v), bp(f * 2, 3)),
      ];
    case "glocken":
      return [
        tone("sine", f, start, env(0.003, 1.3, 0.24 * v)),
        tone("sine", f * 2.76, start, env(0.003, 0.35, 0.06 * v)),
        tone("sine", f * 5.4, start, env(0.003, 0.12, 0.025 * v)),
      ];
    case "pizzicato":
      return [
        tone("sawtooth", f, start, env(0.004, 0.26, 0.26 * v), { filter: lp(f * 6, 1.2, f * 1.4) }),
        tone("triangle", f, start, env(0.004, 0.3, 0.12 * v)),
      ];
    case "ukulele":
      return [
        tone("triangle", f, start, env(0.005, 0.65 + dur * 0.2, 0.24 * v), { filter: lp(2600, 0.8, 900) }),
        tone("sawtooth", f * 1.003, start, env(0.005, 0.45 + dur * 0.15, 0.1 * v), { filter: lp(2200, 0.8, 700) }),
      ];
    case "wood_perc":
      return [
        tone("sine", f, start, env(0.003, 0.08, 0.42 * v), { to: f * 0.92, glide: 0.06 }),
        noise("white", start, env(0.003, 0.02, 0.14 * v), bp(f * 2.5, 4)),
      ];
    case "shaker":
      return [noise("white", start, env(0.012, 0.06, 0.12 * v), bp(6000, 0.9))];
    case "wind_chime":
      return [
        tone("sine", f, start, env(0.004, 2.0, 0.18 * v)),
        tone("sine", f * 2.76, start, env(0.003, 0.5, 0.04 * v)),
      ];
    case "ui_wood":
      return [
        tone("sine", f, start, env(0.004, 0.12, 0.4 * v)),
        tone("triangle", f * 2, start, env(0.003, 0.05, 0.1 * v), { filter: lp(2500) }),
        noise("white", start, env(0.003, 0.012, 0.05 * v), hp(1800)),
      ];
  }
}
