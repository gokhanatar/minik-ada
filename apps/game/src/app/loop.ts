/**
 * Oyun döngüsü kancaları (docs/66 İP-00). Bootstrap her karede `frame(dt, nowMs)` çağırır:
 * önce kare kancaları (`onFrame`), ardından birikmiş süre kadar sabit adımlı sim tikleri
 * (`onSimTick`, 4 Hz). Sekme arka plandan dönünce en çok `MAX_CATCH_UP` tik yetişilir;
 * kaçan süre atılır (bekleme/zamanlayıcı yok, K-kuralları).
 */

export const SIM_HZ = 4;
export const SIM_STEP_MS = 1000 / SIM_HZ;
const MAX_CATCH_UP = 4;

/** `dt`: saniye (kırpılmış, en çok 0.1); `nowMs`: performans saati. */
export type FrameHook = (dt: number, nowMs: number) => void;
/** `tick`: oturum başından beri sim tiki sayısı. */
export type SimHook = (tick: number) => void;

export class GameLoop {
  private readonly frameHooks = new Set<FrameHook>();
  private readonly simHooks = new Set<SimHook>();
  private acc = 0;
  private tickNo = 0;
  private play = 0;
  private frameMs = 0;

  constructor(private readonly onError: (where: string, e: unknown) => void = () => {}) {}

  onFrame(fn: FrameHook): () => void {
    this.frameHooks.add(fn);
    return () => this.frameHooks.delete(fn);
  }

  onSimTick(fn: SimHook): () => void {
    this.simHooks.add(fn);
    return () => this.simHooks.delete(fn);
  }

  /**
   * Bu karenin gerçek süresi (ms, en çok 250: oyun saatiyle aynı kırpma). `onFrame` dt'si 0.1 sn'de kırpılır
   * (animasyon sıçramasın); yavaş cihazda hareketin oyun saatinden yavaş akmaması için yürüyüş gibi yol-izleyen
   * işler bunu kullanır (3 kare/sn'de yürüyüş 2,5 kat hızlı akar; konum yolu izlediği için sıçrama olmaz).
   */
  get frameElapsedMs(): number {
    return this.frameMs;
  }

  get ticks(): number {
    return this.tickNo;
  }

  /**
   * Oyun saati (oynama süresi, tamsayı ms): depo `gameClock`'u. Yalnızca kareler akarken ilerler;
   * arka planda geçen süre sayılmaz (kare başına en çok 250 ms).
   */
  get playMs(): number {
    return Math.floor(this.play);
  }

  /** Yüklemeden sonra kayıttaki son bilinen oyun saatinden devam. */
  resumePlayAt(ms: number): void {
    this.play = Math.max(this.play, ms);
  }

  /** Bir kare: `dtSec` ham kare süresi (saniye). */
  frame(dtSec: number, nowMs: number): void {
    const dt = Math.min(Math.max(dtSec, 0), 0.1);
    this.frameMs = Math.min(Math.max(dtSec, 0), 0.25) * 1000;
    this.play += this.frameMs;
    for (const fn of this.frameHooks) this.run("frame", () => fn(dt, nowMs));
    this.acc = Math.min(this.acc + Math.max(dtSec, 0) * 1000, SIM_STEP_MS * MAX_CATCH_UP);
    while (this.acc >= SIM_STEP_MS) {
      this.acc -= SIM_STEP_MS;
      const t = ++this.tickNo;
      for (const fn of this.simHooks) this.run("sim", () => fn(t));
    }
  }

  // Bir özelliğin hatası döngüyü ve diğer özellikleri durdurmaz.
  private run(where: string, f: () => void): void {
    try {
      f();
    } catch (e) {
      this.onError(where, e);
    }
  }
}
