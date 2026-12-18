/**
 * Key rules (docs/34 §3.3): C major pentatonic (C, D, E, G, A). All layers and effect notes
 * use these five notes; whichever notes overlap, there is no dissonance.
 */

export const PENTA_PCS = [0, 2, 4, 7, 9] as const;
const PC_SET = new Set<number>(PENTA_PCS);

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function semis(ratioSemitones: number): number {
  return Math.pow(2, ratioSemitones / 12);
}

export function isPentatonic(midi: number): boolean {
  return PC_SET.has(((Math.round(midi) % 12) + 12) % 12);
}

/** Pentatonic step -> MIDI. 0 = `base` (default C4 = 60); 5 = one octave up. */
export function pentaMidi(step: number, base = 60): number {
  const oct = Math.floor(step / 5);
  const ix = ((step % 5) + 5) % 5;
  return base + oct * 12 + PENTA_PCS[ix]!;
}

/** Round to the nearest pentatonic note (ties go down). */
export function snapToPenta(midi: number): number {
  const m = Math.round(midi);
  for (let d = 0; d < 3; d++) {
    if (isPentatonic(m - d)) return m - d;
    if (isPentatonic(m + d)) return m + d;
  }
  return m;
}

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C4" -> 60. Sharp only as `s` ("Cs4"); no ornamental symbols. */
export function noteToMidi(name: string): number {
  const m = /^([A-G])(s?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`gecersiz nota: ${name}`);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]!]! + (m[2] ? 1 : 0);
}
