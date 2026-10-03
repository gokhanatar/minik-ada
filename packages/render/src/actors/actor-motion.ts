/**
 * Görünüm hareketi (saf): sim 4 Hz hedef konum verir, görünüm her karede ona yürür (docs/20 §3.2
 * "animasyon karışımı render tarafında"). Konum/yön kayda girmez. Birim metre, saniye.
 */

export interface Mover {
  x: number;
  z: number;
  /** Hedef. */
  tx: number;
  tz: number;
  /** Babylon yaw (rad). */
  yaw: number;
  moving: boolean;
}

export function mover(x: number, z: number, yaw = 0): Mover {
  return { x, z, tx: x, tz: z, yaw, moving: false };
}

/**
 * Karakter vekili +z'ye bakar ve sol el sahnede z aynalanır (CharacterView); dolayısıyla model
 * yerel -z yönü dünyada `(dx, dz)` olmalı: Babylon sol el `RotationY` ile yaw = atan2(-dx, -dz).
 */
export function yawToward(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/** En kısa yoldan açı yaklaşımı. */
export function approachAngle(a: number, b: number, maxStep: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-maxStep, Math.min(maxStep, d));
}

/**
 * Hedefe sabit hızla yürür; hedef `snap` metreden uzaksa ışınlanır (görüş alanına yeni giren ya da
 * zaman atlayan NPC: konum programdan hesaplanmıştır, yürütmek anlamsız).
 */
export function stepMover(m: Mover, dt: number, speed: number, snap = 6, turnRate = 10): void {
  const dx = m.tx - m.x;
  const dz = m.tz - m.z;
  const d = Math.hypot(dx, dz);
  if (d > snap) {
    m.x = m.tx;
    m.z = m.tz;
    m.moving = false;
    return;
  }
  if (d < 0.02) {
    m.x = m.tx;
    m.z = m.tz;
    m.moving = false;
    return;
  }
  const step = Math.min(d, speed * dt);
  m.x += (dx / d) * step;
  m.z += (dz / d) * step;
  m.moving = true;
  m.yaw = approachAngle(m.yaw, yawToward(dx, dz), turnRate * dt);
}

/** Bir noktaya dönme (dokunulan NPC oyuncuya/kameraya bakar). */
export function faceToward(m: Mover, x: number, z: number, dt: number, turnRate = 8): void {
  const dx = x - m.x;
  const dz = z - m.z;
  if (dx * dx + dz * dz < 1e-6) return;
  m.yaw = approachAngle(m.yaw, yawToward(dx, dz), turnRate * dt);
}

/** Ziyaretçi teknesinin evreleri (saniye): yanaşma, bekleme (iniş), açılma. */
export const BOAT_IN_S = 3.5;
export const BOAT_DOCK_S = 2;
export const BOAT_OUT_S = 3.5;

export type BoatPhase = "in" | "dock" | "out" | "done";

/** Tekne zaman çizelgesi: t (sn) -> evre ve rota üzerindeki konum payı (0 açık deniz, 1 kıyı). */
export function boatAt(t: number): { phase: BoatPhase; u: number } {
  if (t < 0) return { phase: "in", u: 0 };
  if (t < BOAT_IN_S) {
    const k = t / BOAT_IN_S;
    return { phase: "in", u: 1 - (1 - k) * (1 - k) };
  }
  if (t < BOAT_IN_S + BOAT_DOCK_S) return { phase: "dock", u: 1 };
  const o = t - BOAT_IN_S - BOAT_DOCK_S;
  if (o < BOAT_OUT_S) {
    const k = o / BOAT_OUT_S;
    return { phase: "out", u: 1 - k * k };
  }
  return { phase: "done", u: 0 };
}
