/**
 * Yerleştirme jestlerinin saf matematiği (docs/16 §3.5, docs/19 §3.3, plan §4.5): dizi kipi
 * (çizgi-sürükle) örneklemesi ve eksen kilidi, döndürme yumuşak snap'i ve titreşim tıkları.
 * Girdi zemin noktaları U cinsinden kayan sayıdır; çıktı konum ve yaw tamsayıdır (K8).
 */

export interface GroundPoint {
  x: number;
  z: number;
}

export interface LinePiece {
  x: number;
  z: number;
  /** Bacak yönüne bakan yaw (derece, 45'in katı); yön henüz belli değilse null. */
  yaw: number | null;
}

export interface LineOptions {
  /** Ardışık iki parça arası (U; çapraz bacakta her eksende bu kadar). */
  spacing: number;
  /** 45 derecelik çapraz bacaklara izin (adımı 90 olan parça, ör. çit, yalnızca dik). */
  diagonal: boolean;
  /** En çok parça (başlangıç dahil); komut toplu sınırı `batchMax`. */
  max: number;
}

interface Leg {
  ox: number;
  oz: number;
  dx: number;
  dz: number;
  n: number;
}

/** Bir kare/hücre ızgarasında tek boyutlu yaslama: tek genişlik hücre ortasına, çift kenara. */
export function snapToGrid(u: number, cells: number, cell = 16): number {
  return cells % 2 === 1 ? Math.floor(u / cell) * cell + cell / 2 : Math.round(u / cell) * cell;
}

/** Yön vektörü -> 45/90 derecelik birim yön (her bileşen -1, 0, 1). */
export function snapDirection(vx: number, vz: number, diagonal: boolean): [number, number] {
  const step = diagonal ? 45 : 90;
  const k = Math.round((Math.atan2(vz, vx) * 180) / Math.PI / step) * step;
  const r = (k * Math.PI) / 180;
  return [Math.round(Math.cos(r)) || 0, Math.round(Math.sin(r)) || 0];
}

/**
 * Yön -> parçanın yerel +x'ini o yöne çeviren yaw. Core `rotY` (x' = x cos + z sin, z' = z cos - x sin):
 * yerel +x -> (cos, -sin); doğu 0, güney 90, batı 180, kuzey 270.
 */
export function directionYaw(dx: number, dz: number): number {
  const a = Math.round((Math.atan2(-dz, dx) * 180) / Math.PI);
  return ((a % 360) + 360) % 360;
}

/**
 * Dizi kipi çizgisi. Parmak başlangıç noktasından sürükledikçe parçalar ayak izi adımıyla belirir;
 * yön 90/45 derecelik eksene yumuşak kilitlidir (bacak boyunca küçük sapma yok sayılır). Parmak
 * eksenden belirgin ayrılınca son parçadan yeni bacak başlar (L şekli); geri dönünce bacak
 * kısalır, eksene dönünce bacak geri alınır (silgi gerekmez). Aynı noktaya ikinci parça konmaz.
 */
export class LineBuilder {
  private readonly legs: Leg[];
  private readonly turn: number;

  constructor(
    readonly start: GroundPoint,
    readonly opts: LineOptions,
  ) {
    this.legs = [{ ox: start.x, oz: start.z, dx: 0, dz: 0, n: 0 }];
    // Bacağı terk eşiği: aralığın 3/4'ü, 0.75..1.5 hücre arası (uzun aralıkta da kolay dönülsün).
    this.turn = Math.max(12, Math.min(opts.spacing * 0.75, 24));
  }

  /** Bacak sayısı (dönüşler + 1). */
  get legCount(): number {
    return this.legs.length;
  }

  update(p: GroundPoint): LinePiece[] {
    const s = this.opts.spacing;
    for (let guard = 0; guard < 12; guard++) {
      const leg = this.legs[this.legs.length - 1]!;
      const prev = this.legs.length > 1 ? this.legs[this.legs.length - 2]! : null;
      const vx = p.x - leg.ox;
      const vz = p.z - leg.oz;
      if (leg.dx === 0 && leg.dz === 0) {
        if (Math.hypot(vx, vz) < s * 0.5) {
          leg.n = 0;
          // Yeni bacak henüz yön almadıysa ve parmak önceki bacağın eksenine döndüyse bacak kalkar.
          if (prev && this.perp(prev, p) < this.turn) {
            this.legs.pop();
            continue;
          }
          break;
        }
        const [dx, dz] = snapDirection(vx, vz, this.opts.diagonal);
        if (prev && ((dx === prev.dx && dz === prev.dz) || (dx === -prev.dx && dz === -prev.dz))) {
          // Aynı eksen: önceki bacak uzar ya da kısalır.
          this.legs.pop();
          continue;
        }
        leg.dx = dx;
        leg.dz = dz;
      }
      const len = Math.hypot(leg.dx, leg.dz);
      const along = (vx * leg.dx + vz * leg.dz) / len;
      const off = this.perp(leg, p);
      const room = this.opts.max - 1 - this.legs.slice(0, -1).reduce((a, l) => a + l.n, 0);
      const n = Math.max(0, Math.min(room, Math.round(along / (s * len))));
      if (off > this.turn) {
        if (n === 0) {
          // Bacak boş: yönü yeniden seç (köşe oluşmaz).
          leg.dx = 0;
          leg.dz = 0;
          continue;
        }
        if (room - n > 0 && this.legs.length < 16) {
          leg.n = n;
          this.legs.push({ ox: leg.ox + leg.dx * n * s, oz: leg.oz + leg.dz * n * s, dx: 0, dz: 0, n: 0 });
          continue;
        }
      }
      if (n === 0 && prev && along < s * len * 0.5) {
        this.legs.pop();
        continue;
      }
      leg.n = n;
      break;
    }
    return this.pieces();
  }

  private perp(leg: Leg, p: GroundPoint): number {
    const len = Math.hypot(leg.dx, leg.dz) || 1;
    return Math.abs((p.x - leg.ox) * leg.dz - (p.z - leg.oz) * leg.dx) / len;
  }

  pieces(): LinePiece[] {
    const s = this.opts.spacing;
    const first = this.legs[0]!;
    const out: LinePiece[] = [{ x: this.start.x, z: this.start.z, yaw: first.dx || first.dz ? directionYaw(first.dx, first.dz) : null }];
    const seen = new Set<string>([`${this.start.x},${this.start.z}`]);
    for (const leg of this.legs) {
      const yaw = leg.dx || leg.dz ? directionYaw(leg.dx, leg.dz) : null;
      for (let i = 1; i <= leg.n && out.length < this.opts.max; i++) {
        const x = leg.ox + leg.dx * i * s;
        const z = leg.oz + leg.dz * i * s;
        const k = `${x},${z}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ x, z, yaw });
      }
    }
    return out;
  }
}

/** 0..359 aralığına sar. */
export const wrapDeg = (d: number): number => ((Math.round(d) % 360) + 360) % 360;

/** Serbest (1 derece) adımda 15'in katlarına mıknatıs yarıçapı (derece). */
export const YAW_MAGNET = 4;

/**
 * Ham açı -> tanımın döndürme adımına yumuşak snap (docs/15 §3.4, plan §4.5: 90 / 45 / 15 / 1).
 * 15 ve üstü adımda en yakın kata oturur; 1 derecede 15'in katlarına `YAW_MAGNET` içinde yapışır.
 * Sonuç her zaman adımın katıdır (doğrulayıcı `bad_yaw` vermez).
 */
export function snapYaw(raw: number, step: number): number {
  if (step <= 1) {
    const m = Math.round(raw / 15) * 15;
    return wrapDeg(Math.abs(raw - m) <= YAW_MAGNET ? m : Math.round(raw));
  }
  return wrapDeg(Math.round(raw / step) * step) % 360;
}

/** İki ham açı arasında geçilen 15 derecelik sınır sayısı (titreşim tıkları, docs/19 §3.2). */
export function yawTicks(prevRaw: number, nextRaw: number, every = 15): number {
  return Math.abs(Math.floor(nextRaw / every) - Math.floor(prevRaw / every));
}

/** İki açının farkı (derece, -180..180]: halka tutamacında sarmayı önler. */
export function angleDelta(from: number, to: number): number {
  let d = (to - from) % 360;
  if (d <= -180) d += 360;
  if (d > 180) d -= 360;
  return d;
}

/** Ekran noktasının merkeze göre açısı (derece; y aşağı olduğundan saat yönü pozitif = yaw yönü). */
export function screenAngle(cx: number, cy: number, x: number, y: number): number {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
}
