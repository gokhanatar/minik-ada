import type { IconSprite } from "@minik/ui";

/**
 * Prosedürel ikon sprite'ı (`assets/icons/`, icon-forge çıktısı). Dosya yoksa null döner ve
 * UI geometrik yedeği çizer. Manifest biçimi üreticiye aittir; burada savunmacı okunur:
 * `{ icons: [{ id, symbol? }] }`, `[{ id, symbol? }]` ya da `{ "<id>": { symbol? } | string }`.
 */
const sprites = import.meta.glob("../../../../assets/icons/sprite.svg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const manifests = import.meta.glob("../../../../assets/icons/manifest.json", { import: "default", eager: true }) as Record<string, unknown>;

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

function symbolTable(manifest: unknown): Map<string, string> {
  const out = new Map<string, string>();
  const add = (id: unknown, sym: unknown) => {
    if (typeof id !== "string") return;
    out.set(id, typeof sym === "string" && sym ? sym : id);
  };
  const list = Array.isArray(manifest) ? manifest : isRec(manifest) && Array.isArray(manifest["icons"]) ? manifest["icons"] : null;
  if (list) {
    for (const e of list) if (isRec(e)) add(e["id"], e["symbol"] ?? e["symbolId"]);
  } else if (isRec(manifest)) {
    for (const [id, v] of Object.entries(manifest)) add(id, typeof v === "string" ? v : isRec(v) ? (v["symbol"] ?? v["symbolId"]) : undefined);
  }
  return out;
}

export function loadIconSprite(): IconSprite | null {
  const url = Object.values(sprites)[0];
  const manifest = Object.values(manifests)[0];
  if (!url || manifest === undefined) return null;
  const table = symbolTable(manifest);
  if (table.size === 0) return null;
  return { url, symbol: (id) => table.get(id) ?? null };
}
