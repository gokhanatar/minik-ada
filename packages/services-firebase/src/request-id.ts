/**
 * Idempotency key generation (docs/40 §3.10): `[A-Za-z0-9_-]{8,64}`. Generated once per LOGICAL operation and reused
 * as is when the same operation is retried (if the response was lost); the server returns the first result.
 */
export function newRequestId(tag: string): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  const rnd = c?.randomUUID ? c.randomUUID() : `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  return `${tag}-${rnd}`.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
}
