/**
 * Resilience rules (docs/56; plan §7.8): pure decision functions with no DOM. The feature (`index.ts`)
 * and the error screen (`fatal.ts`) use them; unit tests in `rules.test.ts`.
 */

/** Log events that count as a persistent save error. */
export function isPersistFailEvent(sys: string, ev: string): boolean {
  return sys === "save" && (ev === "persist_fail" || ev === "save_write_fail" || ev === "journal_append_fail");
}

/** Successful write: removes the error icon. */
export function isPersistOkEvent(sys: string, ev: string): boolean {
  return sys === "save" && ev === "save_write_ok";
}

/** Events persisted to the diagnostics log (error/loss/memory). */
export function isDiagPersistEvent(sys: string, ev: string): boolean {
  return isPersistFailEvent(sys, ev) || /fail|error|lost|restored|memory_trim|rejected/.test(ev);
}

export interface MemoryReading {
  used: number;
  limit: number;
}

/** Whether the heap usage ratio exceeds the threshold (no if the limit is unknown). */
export function memoryPressure(m: MemoryReading | null, ratio = 0.85): boolean {
  if (!m || !(m.limit > 0)) return false;
  return m.used / m.limit >= ratio;
}

/** Browser memory measurement (Chromium `performance.memory` only); otherwise null. */
export function readMemory(): MemoryReading | null {
  const mem = (typeof performance !== "undefined" ? (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory : undefined) ?? null;
  return mem ? { used: mem.usedJSHeapSize, limit: mem.jsHeapSizeLimit } : null;
}

/** Whether a WebGL2 context can be created (criterion for the unsupported device screen). */
export function webgl2Supported(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
}

/** Error screen kind: the device screen if there is no WebGL2, otherwise the generic error. */
export function fatalKind(webgl2: boolean): "device" | "oops" {
  return webgl2 ? "oops" : "device";
}
