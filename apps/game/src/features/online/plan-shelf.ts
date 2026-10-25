import { encodePlanFile } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import type { onlinePanel as O } from "@minik/ui";

/**
 * Yayın adayları ve plan dosyası (docs/30 §3.4/§3.9, B4). Saf: kayıt kökünden okur, hiçbir şeyi değiştirmez ve ağa dokunmaz.
 * Küçük resim ref'i YEREL yaratım ref'idir (`-<id>`); sunucuya gitmez (SHR-C05).
 */

/** Yerel plan rafı: her plan bir aday. İçe aktarılan planın yaratımı yoktur (küçük resim yok, yedek resim çıkar). */
export function planShelf(root: SaveRoot): O.PublishCandidate[] {
  const live = new Set(root.creations.map((c) => c.id));
  return root.blueprints.map((b) => ({
    id: b.id,
    name: b.body[2],
    parts: b.body[5].length,
    thumbRef: b.origin.kind === "self" && live.has(b.origin.creation) ? `-${b.origin.creation}` : null,
    draft: b.draft === true,
  }));
}

/**
 * Plan dosyası (`MNKP` zarfı). `withName` false ise ad gövdeden çıkarılır (yalnızca amblem): 13 altı ve 13-17 için sunucu aynısını
 * zorlar; yetişkin adı isteğe bağlı bırakabilir. Taslak (desteksiz parçalı) ve bilinmeyen plan yayınlanamaz: null.
 */
export function planFileOf(root: SaveRoot, id: number, withName: boolean): Uint8Array | null {
  const b = root.blueprints.find((x) => x.id === id);
  if (!b || b.draft === true) return null;
  const body = b.body;
  return encodePlanFile(withName ? body : [body[0], body[1], null, body[3], body[4], body[5], body[6], body[7], body[8], body[9]]);
}
