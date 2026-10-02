import { cameraPosition, smooth, type Bounds, type Pose, type Vec3 } from "../camera/rig";

/**
 * Foto modu kamerası (docs/31 §3.2): oyun kamerasıyla aynı yörünge pozu, daha geniş sınırlar,
 * değişken FOV, ufuk eğimi ve hedef yüksekliği. Saf matematik; Babylon bilmez. Oyun kamerasına
 * dokunmaz: girişte oyun pozu kopyalanır, çıkışta oyun düzeneği olduğu gibi kalır (§3.1-1).
 */

export interface PhotoPose extends Pose {
  /** Dikey görüş açısı, derece. */
  fov: number;
  /** Ufuk eğimi, derece (-15..+15). */
  roll: number;
  /** Hedef noktasının araziden yüksekliği, m (0..20). */
  lift: number;
}

export const PHOTO_LIMITS = {
  fovMin: 15,
  fovMax: 50,
  fovDefault: 25,
  tiltMin: 5,
  tiltMax: 88,
  dMin: 1.2,
  /** "Tüm ada + %40". */
  dPad: 1.4,
  rollMax: 15,
  /** 0°'da mıknatıs eşiği. */
  rollMagnet: 2,
  /** Hedef noktası ada sınır kutusu + 4 m. */
  targetPad: 4,
  liftMax: 20,
  /** Arazi ve su yüzeyinin üstünde en az bu kadar. */
  groundClear: 0.3,
  /** Su yüzeyi yüksekliği (m). */
  waterY: 0,
} as const;

export type PhotoPresetId =
  | "photo.preset.island_overview_01"
  | "photo.preset.character_close_01"
  | "photo.preset.orbit_focus_01"
  | "photo.preset.low_angle_01"
  | "photo.preset.top_down_01"
  | "photo.preset.zone_fit_01";

export const PHOTO_PRESETS: readonly PhotoPresetId[] = [
  "photo.preset.island_overview_01",
  "photo.preset.character_close_01",
  "photo.preset.orbit_focus_01",
  "photo.preset.low_angle_01",
  "photo.preset.top_down_01",
  "photo.preset.zone_fit_01",
];

/** Kadraja sığdırılacak küre (nesne, karakter, bölge). */
export interface FocusSphere {
  x: number;
  y: number;
  z: number;
  r: number;
}

const DEG = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const wrapDeg = (a: number) => ((a % 360) + 360) % 360;
const shortestDelta = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Azami mesafe: ada çevrel küresi kısa kenara %40 payla sığar. */
export function photoDMax(bounds: Bounds, fov: number, aspect: number): number {
  const fovH = 2 * Math.atan(Math.tan((fov * DEG) / 2) * aspect);
  const half = Math.min(fov * DEG, fovH) / 2;
  return Math.max(12, (PHOTO_LIMITS.dPad * bounds.radius) / Math.sin(half));
}

/** Küreyi kısa kenarın `fill` oranına sığdıran mesafe. */
export function fitDistance(r: number, fov: number, aspect: number, fill = 0.6): number {
  const tanV = Math.tan((fov * DEG) / 2);
  const short = Math.min(tanV, tanV * aspect);
  return r / (fill * short);
}

/**
 * Pozu foto sınırlarına kıstırır (yerinde). Kamera arazi/su yüzeyinin 0.3 m altına inemez:
 * gerekirse eğim yükseltilir (oyun kamerasındaki zemin korumasıyla aynı yol).
 */
export function clampPhotoPose(p: PhotoPose, bounds: Bounds, aspect: number, terrain: (x: number, z: number) => number = () => 0, tmp: Vec3 = { x: 0, y: 0, z: 0 }): PhotoPose {
  const L = PHOTO_LIMITS;
  p.fov = clamp(Math.round(p.fov), L.fovMin, L.fovMax);
  p.roll = clamp(p.roll, -L.rollMax, L.rollMax);
  p.lift = clamp(p.lift, 0, L.liftMax);
  p.dist = clamp(p.dist, L.dMin, photoDMax(bounds, p.fov, aspect));
  p.tilt = clamp(p.tilt, L.tiltMin, L.tiltMax);
  p.yaw = wrapDeg(p.yaw);
  p.tx = clamp(p.tx, bounds.minX - L.targetPad, bounds.maxX + L.targetPad);
  p.tz = clamp(p.tz, bounds.minZ - L.targetPad, bounds.maxZ + L.targetPad);
  p.ty = Math.max(terrain(p.tx, p.tz), L.waterY) + p.lift;
  for (let i = 0; i < 48; i++) {
    const c = cameraPosition(p, tmp);
    const floor = Math.max(terrain(c.x, c.z), L.waterY) + L.groundClear;
    if (c.y >= floor || p.tilt >= L.tiltMax) break;
    p.tilt = Math.min(L.tiltMax, p.tilt + 1);
  }
  if (![p.tx, p.ty, p.tz, p.yaw, p.tilt, p.dist, p.fov, p.roll, p.lift].every(Number.isFinite)) Object.assign(p, defaultPhotoPose(bounds));
  return p;
}

export function defaultPhotoPose(bounds: Bounds): PhotoPose {
  return {
    tx: (bounds.minX + bounds.maxX) / 2,
    ty: 0,
    tz: (bounds.minZ + bounds.maxZ) / 2,
    yaw: 45,
    tilt: 40,
    dist: 18,
    fov: PHOTO_LIMITS.fovDefault,
    roll: 0,
    lift: 0,
  };
}

/** Kadraj ön ayarının hedef pozu (docs/31 §3.2 tablo). `focus` yoksa ada merkezi kullanılır. */
export function presetPose(id: PhotoPresetId, from: PhotoPose, bounds: Bounds, aspect: number, focus: FocusSphere | null = null): PhotoPose {
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  const f = focus ?? { x: cx, y: 0, z: cz, r: Math.max(1, bounds.radius * 0.25) };
  const base: PhotoPose = { ...from, roll: 0, lift: 0 };
  switch (id) {
    case "photo.preset.island_overview_01":
      return { ...base, tx: cx, tz: cz, tilt: 45, yaw: 45, fov: 25, dist: fitDistance(bounds.radius, 25, aspect, 0.9) };
    case "photo.preset.character_close_01":
      return { ...base, tx: f.x, tz: f.z, lift: Math.max(0, f.y), tilt: 12, fov: 35, dist: fitDistance(Math.max(0.5, f.r), 35, aspect, 0.8) };
    case "photo.preset.orbit_focus_01":
      return { ...base, tx: f.x, tz: f.z, lift: Math.max(0, f.y), tilt: 30, dist: fitDistance(f.r, base.fov, aspect) };
    case "photo.preset.low_angle_01":
      return { ...base, tx: f.x, tz: f.z, lift: Math.max(0, f.y), tilt: 8, fov: 40, dist: fitDistance(Math.max(0.8, f.r), 40, aspect, 0.7) };
    case "photo.preset.top_down_01":
      return { ...base, tx: cx, tz: cz, tilt: 88, fov: 25, dist: fitDistance(bounds.radius, 25, aspect, 0.9) };
    case "photo.preset.zone_fit_01":
      return { ...base, tx: f.x, tz: f.z, tilt: 40, dist: fitDistance(f.r, base.fov, aspect, 0.85) };
  }
}

const T_POS = 0.12;
const T_ANG = 0.1;
const T_ZOOM = 0.1;

/**
 * Foto modu kamera düzeneği: istenen poz girdiyle değişir ve kıstırılır, anlık poz kritik sönümlü
 * yayla yaklaşır (oyun kamerasıyla aynı his). Kare başına tahsis yapmaz.
 */
export class PhotoRig {
  readonly desired: PhotoPose;
  readonly current: PhotoPose;
  bounds: Bounds;
  aspect = 9 / 16;
  /** Ekran yüksekliği (piksel): kaydırma hızını ölçekler. */
  viewH = 844;
  reducedMotion = false;
  private readonly vel = { tx: 0, ty: 0, tz: 0, yaw: 0, tilt: 0, lnDist: 0, fov: 0, roll: 0 };
  private flight: { from: PhotoPose; to: PhotoPose; t: number; dur: number } | null = null;
  private readonly tmp: Vec3 = { x: 0, y: 0, z: 0 };

  constructor(
    bounds: Bounds,
    private readonly terrain: (x: number, z: number) => number = () => 0,
  ) {
    this.bounds = bounds;
    this.desired = defaultPhotoPose(bounds);
    this.current = { ...this.desired };
  }

  /** Oyun kamerasının pozundan başla (FOV 25, eğim yok). */
  enter(game: Pose): void {
    Object.assign(this.desired, game, { fov: PHOTO_LIMITS.fovDefault, roll: 0, lift: 0 });
    this.clamp();
    Object.assign(this.current, this.desired);
    this.flight = null;
    for (const k of Object.keys(this.vel) as (keyof typeof this.vel)[]) this.vel[k] = 0;
  }

  clamp(): void {
    clampPhotoPose(this.desired, this.bounds, this.aspect, this.terrain, this.tmp);
  }

  /** Tek parmak kaydırma: hedef ekran düzleminde kayar (yaw'a göre döndürülür). */
  pan(dxPx: number, dyPx: number): void {
    this.flight = null;
    const d = this.desired;
    const wpp = (2 * d.dist * Math.tan((d.fov * DEG) / 2)) / Math.max(1, this.viewH);
    const yaw = d.yaw * DEG;
    const sx = dxPx * wpp;
    const sy = dyPx * wpp;
    d.tx += -sx * Math.cos(yaw) - sy * Math.sin(yaw);
    d.tz += sx * Math.sin(yaw) - sy * Math.cos(yaw);
    this.clamp();
  }

  zoom(scale: number): void {
    if (!(scale > 0) || !Number.isFinite(scale)) return;
    this.flight = null;
    this.desired.dist /= scale;
    this.clamp();
  }

  yaw(radians: number): void {
    this.flight = null;
    this.desired.yaw -= radians / DEG;
    this.clamp();
  }

  /** İki parmak dikey: 0.25 derece / dp. */
  tilt(dyPx: number): void {
    this.flight = null;
    this.desired.tilt -= 0.25 * dyPx;
    this.clamp();
  }

  /** Yörünge: tek parmakla hedef çevresinde dönme (foto paneli "yörünge" kipi). */
  orbit(dxPx: number, dyPx: number): void {
    this.flight = null;
    this.desired.yaw -= 0.3 * dxPx;
    this.desired.tilt += 0.25 * dyPx;
    this.clamp();
  }

  fovStep(dir: number): void {
    this.desired.fov += Math.sign(dir);
    this.clamp();
  }

  /** Ufuk eğimi 1° adım; 0°'a yakınsa mıknatıs. */
  rollStep(dir: number): void {
    const r = this.desired.roll + Math.sign(dir);
    this.desired.roll = Math.abs(r) < PHOTO_LIMITS.rollMagnet && Math.abs(r) < Math.abs(this.desired.roll) ? 0 : r;
    this.clamp();
  }

  setRoll(deg: number): void {
    this.desired.roll = Math.abs(deg) < PHOTO_LIMITS.rollMagnet ? 0 : deg;
    this.clamp();
  }

  liftStep(dir: number): void {
    this.desired.lift += Math.sign(dir) * 0.5;
    this.clamp();
  }

  /** "Düzelt": ufuk ve FOV varsayılana. */
  straighten(): void {
    this.desired.roll = 0;
    this.desired.fov = PHOTO_LIMITS.fovDefault;
    this.clamp();
  }

  preset(id: PhotoPresetId, focus: FocusSphere | null = null): void {
    const to = presetPose(id, this.desired, this.bounds, this.aspect, focus);
    clampPhotoPose(to, this.bounds, this.aspect, this.terrain, this.tmp);
    if (this.reducedMotion) {
      Object.assign(this.desired, to);
      Object.assign(this.current, to);
      this.flight = null;
      return;
    }
    this.flight = { from: { ...this.desired }, to, t: 0, dur: 0.4 };
  }

  get flying(): boolean {
    return this.flight !== null;
  }

  update(dtIn: number): PhotoPose {
    const dt = Math.min(1 / 20, Math.max(0, dtIn));
    const d = this.desired;
    if (this.flight) {
      const f = this.flight;
      f.t += dt;
      const k = ease(clamp(f.t / f.dur, 0, 1));
      d.tx = f.from.tx + (f.to.tx - f.from.tx) * k;
      d.tz = f.from.tz + (f.to.tz - f.from.tz) * k;
      d.lift = f.from.lift + (f.to.lift - f.from.lift) * k;
      d.yaw = wrapDeg(f.from.yaw + shortestDelta(f.from.yaw, f.to.yaw) * k);
      d.tilt = f.from.tilt + (f.to.tilt - f.from.tilt) * k;
      d.fov = f.from.fov + (f.to.fov - f.from.fov) * k;
      d.roll = f.from.roll + (f.to.roll - f.from.roll) * k;
      d.dist = Math.exp(Math.log(f.from.dist) + (Math.log(f.to.dist) - Math.log(f.from.dist)) * k);
      if (f.t >= f.dur) this.flight = null;
      this.clamp();
    }
    const c = this.current;
    const v = this.vel;
    [c.tx, v.tx] = smooth(c.tx, v.tx, d.tx, T_POS, dt);
    [c.ty, v.ty] = smooth(c.ty, v.ty, d.ty, T_POS, dt);
    [c.tz, v.tz] = smooth(c.tz, v.tz, d.tz, T_POS, dt);
    [c.yaw, v.yaw] = smooth(c.yaw, v.yaw, c.yaw + shortestDelta(c.yaw, d.yaw), T_ANG, dt);
    c.yaw = wrapDeg(c.yaw);
    [c.tilt, v.tilt] = smooth(c.tilt, v.tilt, d.tilt, T_ANG, dt);
    [c.fov, v.fov] = smooth(c.fov, v.fov, d.fov, T_ANG, dt);
    [c.roll, v.roll] = smooth(c.roll, v.roll, d.roll, T_ANG, dt);
    let ln = Math.log(c.dist);
    [ln, v.lnDist] = smooth(ln, v.lnDist, Math.log(d.dist), T_ZOOM, dt);
    c.dist = Math.exp(ln);
    c.lift = d.lift;
    if (this.reducedMotion) Object.assign(c, d);
    // Anlık poz da zeminin altına inmesin (yay salınımı kıstırılmış hedefi aşabilir).
    for (let i = 0; i < 16; i++) {
      const p = cameraPosition(c, this.tmp);
      if (p.y >= Math.max(this.terrain(p.x, p.z), PHOTO_LIMITS.waterY) + PHOTO_LIMITS.groundClear || c.tilt >= PHOTO_LIMITS.tiltMax) break;
      c.tilt = Math.min(PHOTO_LIMITS.tiltMax, c.tilt + 1);
    }
    return c;
  }

  /** Çekim için: yay beklemeden istenen poza otur (önizleme = çıktı). */
  settle(): PhotoPose {
    this.flight = null;
    Object.assign(this.current, this.desired);
    for (const k of Object.keys(this.vel) as (keyof typeof this.vel)[]) this.vel[k] = 0;
    return this.current;
  }
}
