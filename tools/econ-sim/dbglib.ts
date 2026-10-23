import { cloneConfig, DEFAULT_CONFIG } from "./src/config";
import { loadContent } from "./src/content";
import { buildCatalog } from "./src/catalog";
import { withContent } from "./src/sim";
function mergeDeep(dst: any, src: any): void {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === "object" && !Array.isArray(v) && dst[k] && typeof dst[k] === "object") mergeDeep(dst[k], v);
    else dst[k] = v;
  }
}
export function setup() {
  const content = loadContent();
  const base = cloneConfig(DEFAULT_CONFIG);
  if (process.env.AYAR) mergeDeep(base, JSON.parse(process.env.AYAR));
  const cfg = withContent(base, content);
  const cat = buildCatalog(cfg, content);
  return { content, cfg, cat };
}
