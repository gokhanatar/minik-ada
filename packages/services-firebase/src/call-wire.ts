import { sErr, sOk, type ServiceResult } from "@minik/services";
import { guarded } from "./errors";
import type { CallableName, Runtime } from "./ports";

/**
 * Çağrılabilir Function çağrısı + ORTAK tel sözleşmesi (`@minik/schema`): istek tür denetimli kurulur, yanıt aynı
 * şemayla ayrıştırılır. Yanıt şemaya uymazsa `internal` döner (sessiz uyumsuzluk olmaz). Asla fırlatmaz, asla
 * askıda kalmaz (`guarded`).
 */
/** `@minik/schema` Zod şemalarının dar görünümü (bu paket Zod'a doğrudan bağlı değildir). */
export interface WireSchema<T> {
  safeParse(x: unknown): { success: true; data: T } | { success: false };
}

export async function callWire<T>(rt: Runtime, name: CallableName, request: unknown, response: WireSchema<T>, timeoutMs?: number): Promise<ServiceResult<T>> {
  const raw = await guarded(() => rt.calls.call(name, request), timeoutMs);
  if (!raw.ok) return raw;
  const parsed = response.safeParse(raw.value);
  return parsed.success ? sOk(parsed.data) : sErr("internal", `${name}_response`);
}
