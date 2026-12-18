import { SAVE_VERSION } from "@minik/schema";

/**
 * Migration chain (docs/39 §3.7): `MIGRATIONS[n]` is saveVersion n -> n+1.
 * Pure; uses no time/randomness/content. A published migration is never changed.
 * Input is the plain object before Zod; each step reads the old schema with its own guards.
 */
export type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  // 1 -> 2 is added here when it ships. 1.0 is the first version.
};

export class MigrationError extends Error {
  constructor(
    readonly from: number,
    readonly detail: string,
  ) {
    super(`migration ${from}->${from + 1} başarısız: ${detail}`);
  }
}

export function migrate(raw: unknown, fromVersion: number, table: Readonly<Record<number, Migration>> = MIGRATIONS, target = SAVE_VERSION): Record<string, unknown> {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new MigrationError(fromVersion, "kök nesne değil");
  let cur = raw as Record<string, unknown>;
  for (let v = fromVersion; v < target; v++) {
    const step = table[v];
    if (!step) throw new MigrationError(v, "eksik adım");
    try {
      cur = step(cur);
    } catch (e) {
      throw new MigrationError(v, String(e));
    }
    const meta = cur["meta"] as Record<string, unknown> | undefined;
    if (meta) cur = { ...cur, meta: { ...meta, saveVersion: v + 1 } };
  }
  return cur;
}
