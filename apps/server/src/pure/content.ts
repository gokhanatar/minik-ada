import type { ContentLookup } from "@minik/core";

/**
 * Sunucunun icerik gorunumu. Functions paketi, `scripts/build-functions.mjs` ile uretilen
 * `content-pack.json` dosyasini tasir (tanimlar + kurallar + surum). Gercek ContentDb derlemesi
 * Functions'a girmez; core dogrulayicilari yalnizca `ContentLookup` ister.
 */
export interface ContentPack {
  version: string;
  defs: Record<string, Record<string, unknown>>;
  rules: Record<string, unknown>;
}

export type ServerContent = ContentLookup & { resolve?(id: string): string | undefined };

export function packContent(pack: ContentPack): ServerContent {
  const ids = Object.keys(pack.defs).sort();
  return {
    get: <T = Record<string, unknown>>(id: string) => pack.defs[id] as T | undefined,
    rule: <T = unknown>(name: string) => pack.rules[name] as T | undefined,
    withPrefix: (prefix: string) => ids.filter((i) => i.startsWith(prefix)),
  };
}

export function isContentPack(v: unknown): v is ContentPack {
  if (v === null || typeof v !== "object") return false;
  const o = v as Partial<ContentPack>;
  return typeof o.version === "string" && typeof o.defs === "object" && o.defs !== null && typeof o.rules === "object" && o.rules !== null;
}
