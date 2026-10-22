/**
 * Cihaz içi tanılama günlüğü (plan §7.9): dışarı hiçbir şey gönderilmez. Bellekte halka tampon;
 * önemli olaylar (hata, bağlam kaybı, bellek) localStorage'a da iner ki çökme sonrası açılışta
 * kalsın. Depolama yoksa/yazılamıyorsa sessizce bellekte kalır (çocuk hata görmez).
 */

export interface DiagEntry {
  n: number;
  sys: string;
  ev: string;
  data?: Record<string, string | number | boolean>;
}

export const DIAG_KEY = "minik.diag.v1";
export const DIAG_MAX = 200;

let ring: DiagEntry[] = [];
let seq = 0;
let loaded = false;

function store(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function load(): void {
  if (loaded) return;
  loaded = true;
  try {
    const raw = store()?.getItem(DIAG_KEY);
    if (!raw) return;
    const prev = JSON.parse(raw) as DiagEntry[];
    if (Array.isArray(prev)) ring = prev.slice(-DIAG_MAX);
    seq = ring.reduce((m, e) => Math.max(m, e.n), 0);
  } catch {
    // Bozuk günlük yok sayılır.
  }
}

/** Olayı halkaya yazar; `persist` doluysa depolamaya da indirir. */
export function diagAdd(sys: string, ev: string, data?: Record<string, string | number | boolean>, persist = false): void {
  load();
  const e: DiagEntry = { n: ++seq, sys, ev, ...(data ? { data } : {}) };
  ring.push(e);
  if (ring.length > DIAG_MAX) ring = ring.slice(-DIAG_MAX);
  if (!persist) return;
  try {
    store()?.setItem(DIAG_KEY, JSON.stringify(ring));
  } catch {
    // Kota dolu ya da depolama kapalı: bellekte kalır.
  }
}

export function diagRead(): readonly DiagEntry[] {
  load();
  return ring;
}

/** Destek için düz metin dökümü (ebeveyn alanından elle dışa aktarma). */
export function diagText(): string {
  return diagRead()
    .map((e) => `${e.n} ${e.sys}/${e.ev}${e.data ? ` ${JSON.stringify(e.data)}` : ""}`)
    .join("\n");
}

/** Test yardımcısı. */
export function diagReset(): void {
  ring = [];
  seq = 0;
  loaded = true;
  try {
    store()?.removeItem(DIAG_KEY);
  } catch {
    // yok say
  }
}
