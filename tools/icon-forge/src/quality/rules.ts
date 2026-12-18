// Q6 grammar, Q7 lexicon consistency, Q8 animation, Q9 forbidden characters / text elements.
import { createHash } from "node:crypto";
import { MAX_SHAPES, MIN_DETAIL, MIN_SHAPES, RADIUS_FAMILY, SAFE_MAX, SAFE_MIN, WEDGE_RADII } from "../grammar/grid.ts";
import { ramp, resolve } from "../grammar/palette.ts";
import type { Shape } from "../grammar/shapes.ts";
import type { Key, Part, Recipe } from "../recipe.ts";
import { renderSvg } from "../render/svg.ts";

export interface RuleResult {
  id: string;
  shapes: number;
  families: string[];
  errors: string[];
}

export function shapeCount(r: Recipe): number {
  let n = 0;
  const reps = new Set<string>();
  for (const p of r.parts) {
    if (p.rep) {
      if (!reps.has(p.rep)) {
        reps.add(p.rep);
        n += 1 + (p.cut?.length ?? 0);
      }
    } else n += p.shapes.length + (p.cut?.length ?? 0);
  }
  return n;
}

// ui.* colors (including ui.accent) do not count as a tone family: "2 tone families + ui.ink + ui.paper", arrow = ui.accent (docs/35 §3.9).
function familyOfPart(p: Part): string | null {
  if (p.paint.style === "clay") return "ui" in p.paint.ramp ? null : ramp(p.paint.ramp).family;
  const ref = p.paint.color;
  if (ref.startsWith("ui.") || ref.startsWith("emit.")) return null;
  if (ref.startsWith("signal.")) return ref;
  return ref.split(".")[0] ?? null;
}

function colorsOfPart(p: Part): string[] {
  if (p.paint.style === "clay") {
    const rp = ramp(p.paint.ramp);
    return [rp.main, rp.shade, rp.rim];
  }
  return [resolve(p.paint.color)];
}

function minDim(s: Shape): number | null {
  const P = s.params;
  switch (s.kind) {
    case "disc":
      return P["d"] ?? null;
    case "rbox":
      return Math.min(P["w"] ?? 0, P["h"] ?? 0);
    case "capsule":
    case "ring":
    case "arc":
    case "wave":
    case "arrow":
      return s.stroke;
    default:
      return null;
  }
}

/** Q6: docs/35 §3.9 grammar rules. */
export function grammar(r: Recipe): RuleResult {
  const errors: string[] = [];
  const n = shapeCount(r);
  if (n < MIN_SHAPES || n > MAX_SHAPES) errors.push(`şekil sayısı ${n} (izin ${MIN_SHAPES}-${MAX_SHAPES})`);
  const fams = new Set<string>();
  for (const p of r.parts) {
    const f = familyOfPart(p);
    if (f && f !== `signal.${r.state ?? "-"}`) fams.add(f);
    for (const c of colorsOfPart(p)) if (/^#(000000|FFFFFF)$/i.test(c)) errors.push(`${p.id}: saf siyah/beyaz renk`);
    for (const s of [...p.shapes, ...(p.cut ?? [])]) {
      const b = s.box;
      const eps = 0.05;
      if (b.x0 < SAFE_MIN - eps || b.y0 < SAFE_MIN - eps || b.x1 > SAFE_MAX + eps || b.y1 > SAFE_MAX + eps) {
        errors.push(`${p.id}/${s.kind}: güvenli alan dışı [${b.x0.toFixed(1)},${b.y0.toFixed(1)},${b.x1.toFixed(1)},${b.y1.toFixed(1)}]`);
      }
      if (s.kind === "rbox") {
        const rr = s.params["r"] ?? 0;
        if (rr !== -1 && !(RADIUS_FAMILY as readonly number[]).includes(rr)) errors.push(`${p.id}: rbox köşe ${rr} ailede değil`);
      }
      if (s.kind === "wedge" && !(WEDGE_RADII as readonly number[]).includes(s.params["r"] ?? 0)) errors.push(`${p.id}: wedge köşe ailede değil`);
      if (s.stroke !== null && !(s.stroke === 4 || s.stroke === 2 || s.stroke >= 6)) errors.push(`${p.id}/${s.kind}: çizgi kalınlığı ${s.stroke} (4; motif izi 2; kütle >= 6)`);
      const md = minDim(s);
      if (md !== null && md < MIN_DETAIL && (p.minSize ?? 0) < 32) errors.push(`${p.id}/${s.kind}: ${md} birimlik ayrıntı 24 px'te gizlenmeli (minSize)`);
      for (const [pk, v] of Object.entries(s.params)) {
        // The length of a slanted capsule is the distance between two grid points; it does not need to fall on the grid.
        const diagonal = s.kind === "capsule" && pk === "len" && Math.abs((s.params["angle"] ?? 0) % 90) > 1e-6;
        if (pk !== "cut" && pk !== "angle" && !diagonal && Math.abs(v * 2 - Math.round(v * 2)) > 1e-6) errors.push(`${p.id}/${s.kind}: ölçü ${pk}=${v} 0.5 birim ızgarasında değil`);
      }
      if (s.kind === "arrow" && !(p.paint.style === "clay" && "ui" in p.paint.ramp && p.paint.ramp.ui === "accent")) errors.push(`${p.id}: ok ui.accent olmalı`);
    }
  }
  for (const p of r.parts) if (p.clip && p.gap) errors.push(`${p.id}: kırpılmış parçada boşluk açma desteklenmez`);
  const maxF = r.maxFamilies ?? 2;
  if (fams.size > maxF) errors.push(`ton ailesi ${fams.size} > ${maxF} (${[...fams].join(", ")})`);
  if (r.maxFamilies && r.maxFamilies > 2 && !r.deviation) errors.push("ton ailesi istisnası gerekçesiz");
  return { id: r.id, shapes: n, families: [...fams], errors };
}

/** Q7: lexicon consistency (one concept = one icon, one icon = one concept). */
export function lexicon(icons: readonly Recipe[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const concepts = new Map<string, string>();
  const hashes = new Map<string, string>();
  for (const r of icons) {
    if (!/^icon\.[a-z]+\.[a-z_]+$/.test(r.id)) errors.push(`${r.id}: kimlik biçimi icon.alan.isim değil`);
    if (ids.has(r.id)) errors.push(`${r.id}: kimlik tekrarı`);
    ids.add(r.id);
    const c = concepts.get(r.concept);
    if (c) errors.push(`kavram "${r.concept}" iki ikonda: ${c}, ${r.id}`);
    concepts.set(r.concept, r.id);
    const h = createHash("sha256").update(renderSvg(r, { prefix: "x" })).digest("hex");
    const prev = hashes.get(h);
    if (prev) errors.push(`aynı çizim iki kavramda: ${prev}, ${r.id}`);
    hashes.set(h, r.id);
  }
  for (const r of icons) {
    for (const o of r.coOccurs) if (!ids.has(o)) errors.push(`${r.id}: coOccurs tanımsız kimlik ${o}`);
    if (r.mirrorOf && !ids.has(r.mirrorOf)) errors.push(`${r.id}: mirrorOf tanımsız kimlik ${r.mirrorOf}`);
  }
  return errors;
}

function isIdentity(k: Key, hidden: boolean): boolean {
  const z = (v: number | undefined): boolean => v === undefined || Math.abs(v) < 1e-9;
  const one = (v: number | undefined): boolean => v === undefined || Math.abs(v - 1) < 1e-9;
  const op = hidden ? k.o === 0 : one(k.o);
  return z(k.x) && z(k.y) && z(k.r) && one(k.s) && one(k.sx) && one(k.sy) && op;
}

/** Q8: animation rules (docs/35 §3.11). */
export function animation(r: Recipe): string[] {
  const errors: string[] = [];
  const a = r.anim;
  const parts = new Map(r.parts.map((p) => [p.id, p]));
  if (a.kind === "act" && (a.durMs > 600 || a.durMs < 300)) errors.push(`act süresi ${a.durMs} ms (300-600)`);
  if (a.kind === "loop" && (a.durMs < 1200 || a.durMs > 2000)) errors.push(`döngü süresi ${a.durMs} ms (1200-2000)`);
  if (r.family === 3 && a.kind !== "loop") errors.push("durum piktogramı döngülü olmalı");
  if (r.family !== 3 && a.kind !== "act") errors.push("eylem ikonu act animasyonu taşımalı");
  if (a.parts.length === 0) errors.push("animasyon yok");
  if (a.parts.length > 4) errors.push(`aynı anda hareket eden parça ${a.parts.length} > 4`);
  for (const pa of a.parts) {
    const p = parts.get(pa.part);
    if (!p) {
      errors.push(`animasyon hedefi yok: ${pa.part}`);
      continue;
    }
    const ks = pa.keys;
    const first = ks[0];
    const last = ks[ks.length - 1];
    if (!first || first.t !== 0) errors.push(`${pa.part}: ilk anahtar t=0 değil`);
    if (!last || last.t !== 1) errors.push(`${pa.part}: son anahtar t=1 değil`);
    for (let i = 1; i < ks.length; i++) if ((ks[i]?.t ?? 0) < (ks[i - 1]?.t ?? 0)) errors.push(`${pa.part}: anahtarlar sıralı değil`);
    if (first && !isIdentity(first, !!p.hidden)) errors.push(`${pa.part}: ilk kare statik ikon değil`);
    if (last && !isIdentity(last, !!p.hidden)) errors.push(`${pa.part}: son kare statik ikona dönmüyor`);
    let flips = 0;
    for (let i = 1; i < ks.length; i++) {
      const o0 = ks[i - 1]?.o ?? (p.hidden ? 0 : 1);
      const o1 = ks[i]?.o ?? (p.hidden ? 0 : 1);
      if (o0 >= 0.5 !== o1 >= 0.5) flips++;
    }
    const hz = flips / 2 / (a.durMs / 1000);
    if (a.kind === "loop" && hz > 2) errors.push(`${pa.part}: yanıp sönme ${hz.toFixed(2)} Hz > 2`);
  }
  const css = renderSvg(r, { anim: true });
  if (!css.includes("prefers-reduced-motion")) errors.push("azaltılmış hareket karşılığı yok");
  return errors;
}

/** Q9: no letter/digit/text elements and no non-ASCII characters inside an icon. */
export function noText(svg: string): string[] {
  const errors: string[] = [];
  if (/<\s*(text|tspan|textPath|foreignObject|font|glyph|image)\b/i.test(svg)) errors.push("SVG metin/görsel öğesi içeriyor");
  if (/font-family|@font-face|@import|url\((?!#)/i.test(svg)) errors.push("SVG yazı tipi veya dış kaynak içeriyor");
  // There must be no plain text nodes between elements
  const between = svg.replace(/<style>[\s\S]*?<\/style>/g, "").match(/>([^<]+)</g) ?? [];
  if (between.some((m) => m.slice(1, -1).trim().length > 0)) errors.push("SVG metin düğümü içeriyor");
  for (const ch of svg) {
    if (ch.charCodeAt(0) > 126) {
      errors.push(`ASCII dışı karakter U+${ch.charCodeAt(0).toString(16).toUpperCase()}`);
      break;
    }
  }
  return errors;
}
