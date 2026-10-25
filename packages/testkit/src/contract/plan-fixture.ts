import { decodePlanFile, encodePlanFile, exportPlanFile } from "@minik/core";
import type { PlanBody } from "@minik/schema";
import { creationFixture } from "../creation-fixture";

/**
 * Plan yayını sözleşmesi için geçerli plan dosyaları (`MNKP` zarfı, docs/30 §3.4). Gerçek bir yaratımdan üretilir (aynı kod yolu:
 * `blueprint.save` -> `exportPlanFile`); ad ve amblem sonradan değiştirilir, böylece sunucu doğrulayıcısı gerçek bir planı görür.
 */
let body: PlanBody | null = null;

function baseBody(): PlanBody {
  if (body) return body;
  const fx = creationFixture({ copies: 0 });
  const r = fx.store.dispatch({ type: "blueprint.save", payload: { creation: fx.creation } });
  if (!r.ok) throw new Error(`plan fixture: ${r.code}`);
  const root = fx.store.getRoot();
  const dec = decodePlanFile(exportPlanFile(root, root.blueprints[root.blueprints.length - 1]!.id)!);
  if (!dec.ok) throw new Error(`plan fixture decode: ${dec.code}`);
  body = dec.body;
  return body;
}

/** Geçerli plan dosyası; `name` null ise adsız (yalnız amblem). */
export function planFileBytes(name: string | null): Uint8Array {
  const b = baseBody();
  return encodePlanFile([b[0], b[1], name, b[3], b[4], b[5], b[6], b[7], b[8], b[9]]);
}

/** Gövdedeki üst düzey parça sayısı (sunucunun `parts` alanıyla aynı). */
export const planPartCount = (): number => baseBody()[5].length;
