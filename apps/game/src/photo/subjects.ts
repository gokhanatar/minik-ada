/**
 * Subject tags in the frame (docs/31 §3.13; pure, no Babylon). At capture time, collects the definition tags of island objects
 * that appear large enough in the frame; the order is deterministic (screen area
 * largest to smallest, ties by uid). The tags become `photo.record.subjects`; core treats the dominant tag
 * (most frequent, ties broken by the first in lexical order) as the AS 21+ novelty key.
 */

export interface ProjectorLike {
  /** World point -> screen pixel + depth; null if behind the camera. */
  project(x: number, y: number, z: number): { x: number; y: number; depth: number } | null;
  /** How many pixels 1 m is at this depth. */
  pxPerM(depth: number): number;
}

export interface SubjectTarget {
  uid: number;
  /** Bounding sphere (m). */
  cx: number;
  cy: number;
  cz: number;
  radius: number;
  tags: readonly string[];
}

export interface FrameBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The object's screen projection must cover at least this share of the frame area (docs/31 §3.13 item 2). */
export const MIN_FRAME_SHARE = 0.02;
export const MAX_SUBJECTS = 32;

/** Tags that do not count as subjects: material, geometry and variant hints (attributes, not subjects). */
export const NON_SUBJECT_TAGS: ReadonlySet<string> = new Set(["variant", "line", "cell", "surface", "edge", "prop", "round", "wood", "stone", "metal", "fabric", "tile", "floor", "wall", "pole"]);

const TAG = /^[a-z][a-z0-9_]{0,31}$/;

/** Subject tags of a definition: valid format, non-subjects removed, deduplicated, sorted. */
export function subjectTagsOf(tags: readonly string[] | undefined): string[] {
  return [...new Set((tags ?? []).filter((t) => TAG.test(t) && !NON_SUBJECT_TAGS.has(t)))].sort();
}

/**
 * Subject tags in the frame. Objects whose center is inside the frame and whose screen area (bounding circle) exceeds
 * `minShare` of the frame area are counted; each object adds its tags once (repetition = count
 * for dominance). At most `cap` tags.
 */
export function subjectsInFrame(targets: readonly SubjectTarget[], proj: ProjectorLike, frame: FrameBox, minShare = MIN_FRAME_SHARE, cap = MAX_SUBJECTS): string[] {
  const need = frame.w * frame.h * minShare;
  const seen: Array<{ uid: number; area: number; tags: string[] }> = [];
  for (const t of targets) {
    const tags = subjectTagsOf(t.tags);
    if (tags.length === 0) continue;
    const p = proj.project(t.cx, t.cy, t.cz);
    if (!p) continue;
    if (p.x < frame.x || p.x > frame.x + frame.w || p.y < frame.y || p.y > frame.y + frame.h) continue;
    const r = t.radius * proj.pxPerM(p.depth);
    const area = Math.PI * r * r;
    if (area < need) continue;
    seen.push({ uid: t.uid, area, tags });
  }
  seen.sort((a, b) => b.area - a.area || a.uid - b.uid);
  const out: string[] = [];
  for (const s of seen) for (const tag of s.tags) if (out.length < cap) out.push(tag);
  return out;
}
