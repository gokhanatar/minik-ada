/**
 * Ton kuralları (docs/34 §3.3): Do majör pentatonik (Do, Re, Mi, Sol, La). Tüm katmanlar ve
 * efekt notaları bu beş sesi kullanır; hangi sesler üst üste gelirse gelsin uyumsuzluk olmaz.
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

/** Pentatonik basamak -> MIDI. 0 = `base` (varsayılan Do4 = 60); 5 = bir oktav üst. */
export function pentaMidi(step: number, base = 60): number {
  const oct = Math.floor(step / 5);
  const ix = ((step % 5) + 5) % 5;
  return base + oct * 12 + PENTA_PCS[ix]!;
}

/** En yakın pentatonik notaya yuvarla (aşağı öncelikli). */
export function snapToPenta(midi: number): number {
  const m = Math.round(midi);
  for (let d = 0; d < 3; d++) {
    if (isPentatonic(m - d)) return m - d;
    if (isPentatonic(m + d)) return m + d;
  }
  return m;
}

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C4" -> 60. Diyez yalnız `s` ile ("Cs4"); süs sembolü yok. */
export function noteToMidi(name: string): number {
  const m = /^([A-G])(s?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`gecersiz nota: ${name}`);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]!]! + (m[2] ? 1 : 0);
}
