import { islandIndex, type ContentLookup, type Store } from "@minik/core";
import { targetsFromIndex } from "@minik/render";
import type { SubjectTarget } from "./subjects";

/** Pick targets of island objects (bounding sphere) + definition tags; same index as object picking. */
export function photoSubjectTargets(store: Store, content: ContentLookup): SubjectTarget[] {
  const idx = islandIndex(store.getRoot(), content, 0);
  const out: SubjectTarget[] = [];
  for (const t of targetsFromIndex(idx)) {
    const ref = idx.shapes.get(t.uid)?.ref;
    const tags = ref ? content.get<{ tags?: string[] }>(ref)?.tags : undefined;
    out.push({ uid: t.uid, cx: t.cx, cy: t.cy, cz: t.cz, radius: t.radius, tags: tags ?? [] });
  }
  return out;
}
