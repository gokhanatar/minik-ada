/**
 * Dayanıklılık kuralları (docs/56; plan §7.8): saf, DOM'suz karar işlevleri. Özellik (`index.ts`)
 * ve hata ekranı (`fatal.ts`) bunları kullanır; birim testleri `rules.test.ts`.
 */

/** Kalıcı kayıt hatası sayılan günlük olayları. */
export function isPersistFailEvent(sys: string, ev: string): boolean {
  return sys === "save" && (ev === "persist_fail" || ev === "save_write_fail" || ev === "journal_append_fail");
}

/** Başarılı yazma: hata ikonunu kaldırır. */
export function isPersistOkEvent(sys: string, ev: string): boolean {
  return sys === "save" && ev === "save_write_ok";
}

/** Tanılama günlüğüne kalıcı inecek olaylar (hata/kayıp/bellek). */
export function isDiagPersistEvent(sys: string, ev: string): boolean {
  return isPersistFailEvent(sys, ev) || /fail|error|lost|restored|memory_trim|rejected/.test(ev);
}

export interface MemoryReading {
  used: number;
  limit: number;
}

/** Yığın kullanım oranı eşiği aşıyor mu (limit bilinmiyorsa hayır). */
export function memoryPressure(m: MemoryReading | null, ratio = 0.85): boolean {
  if (!m || !(m.limit > 0)) return false;
  return m.used / m.limit >= ratio;
}

/** Tarayıcı bellek ölçümü (yalnız Chromium `performance.memory`); yoksa null. */
export function readMemory(): MemoryReading | null {
  const mem = (typeof performance !== "undefined" ? (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory : undefined) ?? null;
  return mem ? { used: mem.usedJSHeapSize, limit: mem.jsHeapSizeLimit } : null;
}

/** WebGL2 bağlamı kurulabiliyor mu (desteklenmeyen cihaz ekranının ölçütü). */
export function webgl2Supported(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
}

/** Hata ekranı türü: WebGL2 yoksa cihaz ekranı, aksi halde genel hata. */
export function fatalKind(webgl2: boolean): "device" | "oops" {
  return webgl2 ? "oops" : "device";
}
