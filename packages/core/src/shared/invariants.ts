/**
 * State invariants (docs/46 §3.3 step 6): no non-integer numbers, NaN or infinity.
 * The save encoder uses the same check (floats cannot be written, docs/39 §3.2.1).
 */
export interface InvariantViolation {
  path: string;
  value: unknown;
}

export function findNonInteger(value: unknown, path = "$", depth = 0): InvariantViolation | null {
  if (depth > 64) return { path, value: "derinlik sınırı" };
  if (typeof value === "number") return Number.isSafeInteger(value) ? null : { path, value };
  if (value === null || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const v = findNonInteger(value[i], `${path}[${i}]`, depth + 1);
      if (v) return v;
    }
    return null;
  }
  if (value instanceof Uint8Array) return null;
  for (const [k, v] of Object.entries(value)) {
    const r = findNonInteger(v, `${path}.${k}`, depth + 1);
    if (r) return r;
  }
  return null;
}

/** Deep-freezes state in development/test builds (catches accidental mutation). */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v);
  }
  return value;
}
