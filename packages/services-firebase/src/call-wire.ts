import { sErr, sOk, type ServiceResult } from "@minik/services";
import { guarded } from "./errors";
import type { CallableName, Runtime } from "./ports";

/**
 * Callable Function call + the SHARED wire contract (`@minik/schema`): the request is built type-checked and the
 * response is parsed with the same schema. If the response does not match the schema, `internal` is returned (no
 * silent mismatch). Never throws, never hangs (`guarded`).
 */
/** Narrow view of the `@minik/schema` Zod schemas (this package does not depend on Zod directly). */
export interface WireSchema<T> {
  safeParse(x: unknown): { success: true; data: T } | { success: false };
}

export async function callWire<T>(rt: Runtime, name: CallableName, request: unknown, response: WireSchema<T>, timeoutMs?: number): Promise<ServiceResult<T>> {
  const raw = await guarded(() => rt.calls.call(name, request), timeoutMs);
  if (!raw.ok) return raw;
  const parsed = response.safeParse(raw.value);
  return parsed.success ? sOk(parsed.data) : sErr("internal", `${name}_response`);
}
