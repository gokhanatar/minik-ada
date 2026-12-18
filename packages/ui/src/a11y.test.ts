import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Accessible name check (docs/66 İP-24, docs/44): every button visible in the source has a Turkish label.
 * Without the Svelte compiler, it scans the component sources:
 *  - `<button>`: carries an `aria-label` or visible content (only, e.g., digit keys),
 *  - `<IconButton>`: provides `label` or `aria`; `<Btn>` / `<ArtButton>`: provide `aria`,
 *  - if the label comes from a constant key, that key exists (non-empty) in the `locales/tr` pack,
 *  - the `labelKey` / `a11yKey` constants in the registries exist in the tr pack too.
 * For dynamic keys (`ui.board.tool.${id}`) at least one key's prefix must match.
 */
const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..", "..", "..");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (/node_modules|dist/.test(p)) continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function loadTrUi(): Record<string, string> {
  const dir = join(repo, "locales", "tr");
  const merged: Record<string, string> = JSON.parse(readFileSync(join(dir, "ui.json"), "utf8"));
  for (const f of readdirSync(join(dir, "ui"))) Object.assign(merged, JSON.parse(readFileSync(join(dir, "ui", f), "utf8")));
  return merged;
}
const tr = loadTrUi();
const trKeys = Object.keys(tr);
const hasKey = (k: string) => typeof tr[k] === "string" && tr[k]!.length > 0;
const hasPrefix = (p: string) => trKeys.some((k) => k.startsWith(p) && tr[k]);

interface Tag {
  name: string;
  attrs: string;
  inner: string;
  file: string;
  line: number;
}

/** Finds the end of the tag by counting `{...}` and quote nesting. */
function tagsOf(file: string, text: string): Tag[] {
  const out: Tag[] = [];
  const re = /<(button|IconButton|Btn|ArtButton)(?=[\s/>])/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    let i = m.index + m[0].length;
    let depth = 0;
    let quote = "";
    for (; i < text.length; i++) {
      const c = text[i]!;
      if (quote) {
        if (c === quote) quote = "";
        continue;
      }
      if (depth > 0) {
        if (c === "{") depth++;
        else if (c === "}") depth--;
        else if (c === '"' || c === "'" || c === "`") quote = c;
        continue;
      }
      if (c === "{") depth++;
      else if (c === '"') quote = c;
      else if (c === ">") break;
    }
    const attrs = text.slice(m.index + m[0].length, i);
    const selfClosing = attrs.trimEnd().endsWith("/");
    let inner = "";
    if (!selfClosing && m[1] === "button") {
      const end = text.indexOf("</button>", i);
      inner = end < 0 ? "" : text.slice(i + 1, end);
    }
    out.push({ name: m[1]!, attrs, inner, file, line: text.slice(0, m.index).split("\n").length });
  }
  return out;
}

/** Attribute value: the raw text of `name="..."` or `name={...}`; null if missing. */
function attr(attrs: string, name: string): string | null {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*`, "g");
  const m = re.exec(attrs);
  if (!m) return null;
  let i = m.index + m[0].length;
  const c = attrs[i];
  if (c === '"') return attrs.slice(i + 1, attrs.indexOf('"', i + 1));
  if (c === "{") {
    let depth = 0;
    const start = i;
    let quote = "";
    for (; i < attrs.length; i++) {
      const d = attrs[i]!;
      if (quote) {
        if (d === quote) quote = "";
      } else if (d === '"' || d === "'" || d === "`") quote = d;
      else if (d === "{") depth++;
      else if (d === "}" && --depth === 0) break;
    }
    return attrs.slice(start + 1, i);
  }
  return "";
}

const svelte = walk(join(here)).filter((f) => f.endsWith(".svelte"));
const tags = svelte.flatMap((f) => tagsOf(relative(repo, f), readFileSync(f, "utf8")));

/** `m.t("...")` / `m.t(\`...\`)` keys in the label expression (constant and prefix). */
function keysIn(expr: string): { literal: string[]; prefix: string[] } {
  const literal: string[] = [];
  const prefix: string[] = [];
  for (const k of expr.matchAll(/\bt\(\s*"([^"]+)"/g)) literal.push(k[1]!);
  for (const k of expr.matchAll(/\bt\(\s*`([^`]*)`/g)) {
    const body = k[1]!;
    const cut = body.indexOf("${");
    if (cut < 0) literal.push(body);
    else prefix.push(body.slice(0, cut));
  }
  return { literal, prefix };
}

describe("düğme etiketleri (tr)", () => {
  it("tarayıcı düğmeleri bulundu (örnek sayısı sıfır değil)", () => {
    expect(tags.length).toBeGreaterThan(100);
  });

  it("her düğmenin erişilebilir adı var", () => {
    const missing: string[] = [];
    for (const t of tags) {
      const where = `${t.file}:${t.line} <${t.name}>`;
      if (t.name === "button") {
        const aria = attr(t.attrs, "aria-label");
        const text = t.inner.replace(/<[^>]*>/g, "").trim();
        const inner = text.length > 0 || /\{\s*m\.t\(/.test(t.inner);
        if ((aria === null || aria === "") && !inner) missing.push(where);
      } else if (t.name === "IconButton") {
        const label = attr(t.attrs, "label");
        const aria = attr(t.attrs, "aria");
        // An empty `label=""` is accepted only together with `aria` (visible text off, the name is for the screen reader).
        if ((label === null || label === "") && (aria === null || aria === "")) missing.push(where);
      } else if (attr(t.attrs, "aria") === null && attr(t.attrs, "aria-label") === null && attr(t.attrs, "label") === null) {
        missing.push(where);
      }
    }
    expect(missing, missing.join("\n")).toEqual([]);
  });

  it("etiket anahtarları tr paketinde var", () => {
    const bad: string[] = [];
    for (const t of tags) {
      for (const name of ["aria-label", "label", "aria"]) {
        const v = attr(t.attrs, name);
        if (!v) continue;
        const { literal, prefix } = keysIn(v);
        for (const k of literal) if (!hasKey(k)) bad.push(`${t.file}:${t.line} ${name} -> ${k}`);
        for (const p of prefix) if (!hasPrefix(p)) bad.push(`${t.file}:${t.line} ${name} -> ${p}\${...}`);
      }
    }
    expect(bad, bad.join("\n")).toEqual([]);
  });

  it("kayıtlardaki labelKey / a11yKey sabitleri tr paketinde var", () => {
    const files = [...walk(join(repo, "packages", "ui", "src")), ...walk(join(repo, "apps", "game", "src"))].filter((f) => /\.(ts|svelte)$/.test(f) && !/\.test\.ts$/.test(f));
    const bad: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      for (const m of text.matchAll(/\b(?:labelKey|a11yKey)\s*:\s*"([^"]+)"/g)) if (!hasKey(m[1]!)) bad.push(`${relative(repo, f)} -> ${m[1]}`);
    }
    expect(bad, bad.join("\n")).toEqual([]);
  });
});
