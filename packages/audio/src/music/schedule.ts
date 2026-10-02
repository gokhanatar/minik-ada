import type { InstrumentId } from "../synth/instruments";
import type { LayerPick } from "./conductor";
import { applyVariant, cueMelody, getPattern, type DayPhase, type MusicLayer } from "./patterns";

/** Bir ölçünün zamanlanmış notaları (saf). Müzik çalıcı bunları 120 ms ileriden çalar. */

export interface ScheduledNote {
  t: number;
  layer: string;
  instrument: InstrumentId;
  midi: number;
  vel: number;
  /** Saniye. */
  dur: number;
}

export interface BarPick {
  slot: MusicLayer;
  key: string;
  ix: number;
  variant: number;
}

export function layerKey(p: Pick<LayerPick, "slot" | "key"> | { slot: "base"; key: string }): string {
  return p.slot === "base" ? "base" : `${p.slot}:${p.key}`;
}

export function barNotes(picks: readonly BarPick[], bar: number, bpm: number, t0: number, cue: DayPhase | null = null): ScheduledNote[] {
  const beat = 60 / bpm;
  const lo = bar * 4;
  const hi = lo + 4;
  const out: ScheduledNote[] = [];
  for (const p of picks) {
    const pat = getPattern(p.slot, p.key, p.ix);
    const layer = layerKey(p);
    for (const tr of pat.tracks) {
      for (const n of applyVariant(tr.notes, p.variant)) {
        if (n.beat >= lo && n.beat < hi) out.push({ t: t0 + (n.beat - lo) * beat, layer, instrument: tr.instrument, midi: n.midi, vel: n.vel, dur: n.dur * beat });
      }
    }
  }
  if (cue && bar < 4) {
    const tr = cueMelody(cue);
    if (tr) for (const n of tr.notes) if (n.beat >= lo && n.beat < hi) out.push({ t: t0 + (n.beat - lo) * beat, layer: "cue", instrument: tr.instrument, midi: n.midi, vel: n.vel, dur: n.dur * beat });
  }
  return out.sort((a, b) => a.t - b.t);
}
