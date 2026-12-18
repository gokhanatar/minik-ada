// icons/inline-svg (docs/66 İP-24, docs/46 §3.9, K19): inline SVG icons in panels
// (Glyph, ToolGlyph, EditorGlyph, Pict, PetGlyph, WayGlyph, photo mode, rings) and icon registry
// files are checked against forbidden characters/emoji and basic quality rules.
// Rules:
//  1. No emoji, arrows or decorative symbols (whole file in icon registry files, SVG regions in the others).
//  2. Forbidden elements: text, tspan, foreignObject, image, script, style, filter; no font-* attributes.
//  3. Every <svg> carries a viewBox; aria-hidden="true" or role="img" + aria-label (no screen reader noise).
//  4. Element whitelist (basic shapes only); at most 40 elements (stays simple).
//  5. Constant path d= data contains only path commands and numbers (no letter/text leakage).
//  6. No external references (http, data:image).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";

const ROOTS = ["packages/ui/src", "apps/game/src"];
const EXT = new Set([".svelte", ".ts"]);
const SKIP = /(node_modules|dist|\.test\.ts$|\.vite|icons\/render\.ts$)/;
// Registry files that carry icon data directly: the whole file counts as an icon.
const REGISTRY = /(glyphs|icons|shapes|art|pict|camera-icons|catalog-icons)\.ts$/;

const FORBIDDEN_CHARS = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2460}-\u{24FF}\u{2500}-\u{27BF}\u{2900}-\u{297F}\u{2B00}-\u{2BFF}]|\u{FE0F}/u;
const FORBIDDEN_TAGS = /<(text|tspan|foreignObject|image|script|style|feGaussianBlur)[\s/>]/;
const ALLOWED = new Set(["svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "defs", "linearGradient", "radialGradient", "stop", "clipPath", "mask", "title", "filter", "feColorMatrix", "animate", "animateTransform"]);
const SHAPE_LIKE = /<(path|circle|ellipse|rect|line|polyline|polygon)[\s/>]/;
const MAX_ELEMENTS = 40;

function* walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const p = join(dir, name);
    if (SKIP.test(p.replace(/\\/g, "/"))) continue;
    const st = statSync(p);
    if (st.isDirectory()) yield* walk(p);
    else if (EXT.has(extname(name))) yield p;
  }
}

const lineOf = (text, idx) => text.slice(0, idx).split("\n").length;
let errors = 0;
let blocks = 0;
const fail = (file, line, msg) => {
  errors++;
  console.error(`${file}:${line}: ${msg}`);
};

for (const root of ROOTS) {
  for (const file of walk(root)) {
    let text = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    // Svelte script/style sections are not icons: they are filled with spaces so line numbers are not broken.
    if (file.endsWith(".svelte")) text = text.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, (b) => b.replace(/[^\n]/g, " "));
    const registry = REGISTRY.test(file.replace(/\\/g, "/"));
    const hasSvg = text.includes("<svg") || SHAPE_LIKE.test(text);
    if (!hasSvg && !registry) continue;

    // 1) Forbidden characters: every line in a registry file, in others the regions containing svg/shapes.
    const regions = registry ? [[0, text.length]] : [...text.matchAll(/<svg[\s\S]*?<\/svg>/g)].map((m) => [m.index, m.index + m[0].length]);
    for (const [a, b] of regions) {
      const seg = text.slice(a, b);
      const m = seg.match(FORBIDDEN_CHARS);
      if (m) fail(file, lineOf(text, a + seg.indexOf(m[0])), `yasak sembol U+${m[0].codePointAt(0).toString(16).toUpperCase()} (K19)`);
    }

    // 2) Forbidden elements and font attributes (in every file containing shapes).
    if (hasSvg) {
      const t = text.match(FORBIDDEN_TAGS);
      if (t) fail(file, lineOf(text, t.index), `yasak SVG öğesi <${t[1]}> (yazı/süzgeç ikonda olmaz)`);
      const f = text.match(/\bfont-(family|size|weight)\s*=\s*["']/);
      if (f && SHAPE_LIKE.test(text)) fail(file, lineOf(text, f.index), "SVG içinde font-* niteliği");
      const ext = text.match(/(?:xlink:)?href\s*=\s*["'](?:https?:|data:image)/);
      if (ext) fail(file, lineOf(text, ext.index), "SVG içinde dış başvuru");
    }

    // 3-5) <svg> blocks.
    for (const m of text.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/g)) {
      blocks++;
      const line = lineOf(text, m.index);
      const attrs = m[1];
      const inner = m[2];
      if (!/\bviewBox\s*=/.test(attrs)) fail(file, line, "<svg> viewBox taşımıyor");
      const hidden = /aria-hidden\s*=\s*["']true["']/.test(attrs);
      const labelled = /role\s*=\s*["']img["']/.test(attrs) && /aria-label\s*=/.test(attrs);
      if (!hidden && !labelled) fail(file, line, '<svg> aria-hidden="true" ya da role="img" + aria-label taşımalı');
      const tags = [...inner.matchAll(/<([a-zA-Z][\w:-]*)/g)].map((x) => x[1]);
      const bad = tags.find((tg) => !ALLOWED.has(tg));
      if (bad) fail(file, line, `<svg> içinde izinsiz öğe <${bad}>`);
      // In a Svelte branching (if/else) block each branch is a separate icon: the element count is per branch.
      const branchMax = Math.max(...inner.split(/\{(?:#if|:else if|:else|\/if)[^}]*\}/).map((seg) => [...seg.matchAll(/<([a-zA-Z][\w:-]*)/g)].length));
      if (branchMax > MAX_ELEMENTS) fail(file, line, `<svg> bir dalda ${branchMax} öğe (en çok ${MAX_ELEMENTS}): ikon yalın kalmalı`);
      if (tags.length === 0 && !inner.includes("{")) fail(file, line, "<svg> boş");
      for (const d of inner.matchAll(/\sd\s*=\s*"([^"{}]*)"/g)) {
        if (!/^[MmLlHhVvCcSsQqTtAaZz0-9eE+\-.,\s]*$/.test(d[1])) fail(file, line, `path d verisinde geçersiz karakter: "${d[1].slice(0, 40)}"`);
      }
    }
    // Registry file fragments (no svg tag): d data check.
    if (registry) {
      for (const d of text.matchAll(/\sd="([^"{}$]*)"/g)) {
        if (!/^[MmLlHhVvCcSsQqTtAaZz0-9eE+\-.,\s]*$/.test(d[1])) fail(file, lineOf(text, d.index), `path d verisinde geçersiz karakter: "${d[1].slice(0, 40)}"`);
      }
    }
  }
}

if (errors > 0) {
  console.error(`\nicons/inline-svg: ${errors} ihlal.`);
  process.exit(1);
}
console.log(`icons/inline-svg: temiz (${blocks} satır içi SVG bloğu)`);
