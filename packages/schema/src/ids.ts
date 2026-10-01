import { z } from "zod";

/** İçerik kimliği `alan.kategori.isim_nn` (docs/47 §3.2). */
export const CONTENT_ID_RE = /^[a-z][a-z0-9]{1,7}\.[a-z][a-z0-9]{1,15}\.[a-z][a-z0-9_]{1,31}_[0-9]{2}$/;

export const ContentId = z.string().regex(CONTENT_ID_RE);
export type ContentId = z.infer<typeof ContentId>;

export function isContentId(s: string): boolean {
  return CONTENT_ID_RE.test(s);
}
