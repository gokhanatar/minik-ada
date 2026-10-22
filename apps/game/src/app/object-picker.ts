import { islandIndex, type ContentLookup, type Store } from "@minik/core";
import type { Point } from "@minik/input";
import { MIN_PICK_SIZE, MIN_PICK_SIZE_EASY, pickObject, PICK_TOLERANCE, PICK_TOLERANCE_EASY, PoseProjector, targetsFromIndex, uidLookup, type CameraRig } from "@minik/render";

/**
 * Ekran noktasındaki ada nesnesi; yerleştirme denetleyicisinin seçimiyle aynı kurallar
 * (dokunma payı, en küçük boyut). Denetleyiciye dokunmadan dışarıdan kullanılır.
 */
export function createObjectPicker(o: { store: Store; content: ContentLookup; rig: CameraRig; easy: boolean; viewport: () => { width: number; height: number } }) {
  const proj = new PoseProjector();
  const opts = o.easy ? { tolerancePx: PICK_TOLERANCE_EASY, minSizePx: MIN_PICK_SIZE_EASY } : { tolerancePx: PICK_TOLERANCE, minSizePx: MIN_PICK_SIZE };
  return (p: Point): { uid: number; ref: string } | null => {
    proj.set(o.rig.current, o.viewport());
    const root = o.store.getRoot();
    const hit = pickObject(proj.ray(p.x, p.y), targetsFromIndex(islandIndex(root, o.content, 0)), opts, proj, p);
    if (!hit) return null;
    const tuple = uidLookup(root.islands[0]!.objects)(hit.uid);
    // Yaratım kopyası (ref < 0): `-<kimlik>`; dokunmalı Canlandır işleyicisi bunu bekler.
    const ref = tuple ? (tuple[1] < 0 ? String(tuple[1]) : root.idTable[tuple[1]]) : undefined;
    return ref ? { uid: hit.uid, ref } : null;
  };
}
