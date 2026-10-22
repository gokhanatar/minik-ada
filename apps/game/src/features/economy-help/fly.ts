/**
 * Para uçuşu (kazanç anı): saf geometri ve zamanlama. Süre `dt` ile birikir (kare kancası);
 * zamanlayıcı yok. Rastgelelik yok: dağılım sıra numarasından türer.
 */

export interface Pt {
  x: number;
  y: number;
}

export interface Flight {
  /** Başlamadan önceki bekleme (sn); geçmişse uçuş sürer. */
  delay: number;
  /** Uçuş süresi (sn). */
  dur: number;
  from: Pt;
  ctrl: Pt;
  to: Pt;
}

export interface FlightState {
  started: boolean;
  done: boolean;
  pos: Pt;
  scale: number;
  alpha: number;
}

/** Miktara göre sprite sayısı: 1..8 (büyük miktar daha çok parça, ama sınırlı). */
export function coinCount(amount: number): number {
  if (!(amount > 0)) return 0;
  return Math.max(1, Math.min(8, Math.ceil(Math.log2(amount + 1))));
}

const STAGGER = 0.07;
const DURATION = 0.75;

/** `n` parçalık uçuş: başlangıçta küçük bir yelpaze, hedefe yayla. */
export function makeFlights(n: number, from: Pt, to: Pt): Flight[] {
  const out: Flight[] = [];
  for (let i = 0; i < n; i++) {
    // Sıra numarasından yan sapma: -1..1 arası dönüşümlü.
    const side = i % 2 === 0 ? 1 : -1;
    const spread = ((i + 1) >> 1) / Math.max(1, n >> 1);
    const start: Pt = { x: from.x + side * spread * 36, y: from.y + (i % 3) * 8 };
    const ctrl: Pt = { x: (start.x + to.x) / 2 + side * (40 + spread * 40), y: Math.min(start.y, to.y) - 60 };
    out.push({ delay: i * STAGGER, dur: DURATION, from: start, ctrl, to });
  }
  return out;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function flightAt(f: Flight, age: number): FlightState {
  const t = clamp01((age - f.delay) / f.dur);
  const started = age >= f.delay;
  // Yumuşak başla-yavaşla (smoothstep).
  const e = t * t * (3 - 2 * t);
  const u = 1 - e;
  const pos: Pt = {
    x: u * u * f.from.x + 2 * u * e * f.ctrl.x + e * e * f.to.x,
    y: u * u * f.from.y + 2 * u * e * f.ctrl.y + e * e * f.to.y,
  };
  return { started, done: t >= 1, pos, scale: 1 - 0.4 * e, alpha: t > 0.85 ? clamp01((1 - t) / 0.15) : 1 };
}
