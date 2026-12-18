/**
 * On-device diagnostics log (plan §7.9): nothing is sent out. An in-memory ring buffer;
 * important events (errors, context loss, memory) are also persisted to localStorage so they
 * survive to the next launch after a crash. If storage is missing/unwritable, it silently stays in memory (the child sees no error).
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
    // A corrupt log is ignored.
  }
}

/** Writes the event to the ring; if `persist` is set, also persists it to storage. */
export function diagAdd(sys: string, ev: string, data?: Record<string, string | number | boolean>, persist = false): void {
  load();
  const e: DiagEntry = { n: ++seq, sys, ev, ...(data ? { data } : {}) };
  ring.push(e);
  if (ring.length > DIAG_MAX) ring = ring.slice(-DIAG_MAX);
  if (!persist) return;
  try {
    store()?.setItem(DIAG_KEY, JSON.stringify(ring));
  } catch {
    // Quota full or storage disabled: stays in memory.
  }
}

export function diagRead(): readonly DiagEntry[] {
  load();
  return ring;
}

/** Plain-text dump for support (manual export from the parent area). */
export function diagText(): string {
  return diagRead()
    .map((e) => `${e.n} ${e.sys}/${e.ev}${e.data ? ` ${JSON.stringify(e.data)}` : ""}`)
    .join("\n");
}

/** Test helper. */
export function diagReset(): void {
  ring = [];
  seq = 0;
  loaded = true;
  try {
    store()?.removeItem(DIAG_KEY);
  } catch {
    // ignore
  }
}
