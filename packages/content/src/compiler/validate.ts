import { SCHEMA_BY_PREFIX, type Building, type Cost, type Decoration, type Item, type Recipe } from "@minik/schema";

/**
 * İçerik doğrulayıcı (docs/48 §3.7). Saf: girdi = tanım listesi, çıktı = hata listesi.
 * Faz 2 kural kümesi; kurallar ilgili sistemler geldikçe genişler.
 */

export interface SourceDef {
  file: string;
  data: unknown;
}

export interface Issue {
  rule: string;
  file: string;
  id?: string;
  message: string;
}

type Prefix = keyof typeof SCHEMA_BY_PREFIX;
const FORBIDDEN_KEYS = /^(timer|cooldown|finishAt|readyAt|durationMs|waitMs)$/;

export interface ValidatedSet {
  defs: Map<string, { prefix: Prefix; def: Record<string, unknown> }>;
  issues: Issue[];
}

function walkKeys(v: unknown, fn: (key: string) => void): void {
  if (Array.isArray(v)) v.forEach((x) => walkKeys(x, fn));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      fn(k);
      walkKeys(x, fn);
    }
  }
}

export function validateDefs(sources: readonly SourceDef[]): ValidatedSet {
  const issues: Issue[] = [];
  const defs = new Map<string, { prefix: Prefix; def: Record<string, unknown> }>();

  // 1) Şema, dosya adı = kimlik, benzersizlik, bekleme alanı yasağı.
  for (const s of sources) {
    const raw = s.data as { id?: unknown };
    const id = typeof raw?.id === "string" ? raw.id : undefined;
    if (!id) {
      issues.push({ rule: "V-S01", file: s.file, message: "id yok" });
      continue;
    }
    const base = s.file.replace(/^.*[\\/]/, "").replace(/\.json$/, "");
    if (base !== id) issues.push({ rule: "V-S02", file: s.file, id, message: `dosya adı kimlikle aynı olmalı (${base})` });
    const prefix = id.split(".")[0] as Prefix;
    const schema = SCHEMA_BY_PREFIX[prefix];
    if (!schema) {
      issues.push({ rule: "V-S03", file: s.file, id, message: `bilinmeyen önek "${prefix}"` });
      continue;
    }
    walkKeys(s.data, (k) => {
      if (FORBIDDEN_KEYS.test(k)) issues.push({ rule: "V-T01", file: s.file, id, message: `bekleme alanı yasak (K15): ${k}` });
    });
    const parsed = schema.safeParse(s.data);
    if (!parsed.success) {
      for (const i of parsed.error.issues.slice(0, 5)) issues.push({ rule: "V-S04", file: s.file, id, message: `${i.path.join(".")}: ${i.message}` });
      continue;
    }
    if (defs.has(id)) {
      issues.push({ rule: "V-S05", file: s.file, id, message: "kimlik iki kez tanımlı" });
      continue;
    }
    defs.set(id, { prefix, def: parsed.data as Record<string, unknown> });
  }

  const has = (id: string, ...prefixes: Prefix[]) => {
    const d = defs.get(id);
    return !!d && (prefixes.length === 0 || prefixes.includes(d.prefix));
  };
  const ref = (file: string, id: string, target: string, ...prefixes: Prefix[]) => {
    if (!has(target, ...prefixes)) issues.push({ rule: "V-R01", file, id, message: `çözülmeyen atıf: ${target}` });
  };
  const checkCost = (file: string, id: string, cost: Cost | undefined, allowPearl: boolean) => {
    for (const c of cost?.currencies ?? []) {
      ref(file, id, c.id, "cur");
      if (c.id.startsWith("cur.premium.") && !allowPearl) issues.push({ rule: "V-E03", file, id, message: "İnci yalnızca kozmetik/ücretli tanımlarda maliyet olabilir" });
    }
    for (const m of cost?.materials ?? []) ref(file, id, m.id, "res");
  };

  // 2) Çapraz kurallar.
  for (const [id, { prefix, def }] of defs) {
    const file = `${id}.json`;
    const base = def as { deprecated?: boolean; remapTo?: { id: string }; legacyMesh?: boolean };
    if (base.deprecated && !base.remapTo && !base.legacyMesh) issues.push({ rule: "V-C01", file, id, message: "deprecated tanım remapTo veya legacyMesh ister" });
    if (base.remapTo) {
      const seen = new Set([id]);
      let cur: string | undefined = base.remapTo.id;
      let steps = 0;
      while (cur) {
        if (seen.has(cur) || ++steps > 4) {
          issues.push({ rule: "V-C02", file, id, message: "remap zinciri döngülü veya 4 adımdan uzun" });
          break;
        }
        seen.add(cur);
        const next = defs.get(cur)?.def as { deprecated?: boolean; remapTo?: { id: string } } | undefined;
        if (!next) {
          issues.push({ rule: "V-R01", file, id, message: `çözülmeyen remap: ${cur}` });
          break;
        }
        cur = next.deprecated ? next.remapTo?.id : undefined;
      }
    }

    if (prefix === "part" || prefix === "item" || prefix === "deco") {
      const it = def as Item | Decoration;
      if (it.kind !== "token" && !it.spatial) issues.push({ rule: "V-P01", file, id, message: "yerleştirilebilir tanım spatial ister" });
      if (it.free && it.recipe) issues.push({ rule: "V-P02", file, id, message: "temel (free) parça tarif taşıyamaz (K20)" });
      if (!it.free && it.kind !== "token" && !it.recipe) issues.push({ rule: "V-P03", file, id, message: "temel olmayan yerleştirilebilir tanım tarif ister" });
      if (it.recipe) ref(file, id, it.recipe, "rcp");
      if (it.defaultColors.length !== it.colorChannels) issues.push({ rule: "V-P04", file, id, message: "defaultColors uzunluğu colorChannels'a eşit olmalı" });
      if (it.spatial?.interactionPoints?.length && it.spatial.scaleClass !== "FIXED") issues.push({ rule: "V-P06", file, id, message: "etkileşim noktalı nesne FIXED olmalı" });
      if (it.free && it.kind === "decoration") issues.push({ rule: "V-P07", file, id, message: "dekor bedelsiz olamaz; bedelsiz olan temel yapı parçalarıdır" });
    }

    if (prefix === "rcp") {
      const r = def as Recipe;
      for (const inp of r.inputs) ref(file, id, inp.id, "res");
      ref(file, id, r.output.id);
      if (r.station !== "none") ref(file, id, r.station, "bld");
      if (r.output.id.startsWith("cur.")) issues.push({ rule: "V-E03", file, id, message: "tarif para birimi üretemez (İnci -> Sikke dahil dönüşüm yasak)" });
      if (r.consume === "per_copy" && r.output.kind !== "placeable") issues.push({ rule: "V-E04", file, id, message: "per_copy yalnızca yerleştirilebilir çıktıda" });
    }

    if (prefix === "bld") {
      const b = def as Building;
      b.levels.forEach((lv, i) => {
        if (lv.level !== i + 1) issues.push({ rule: "V-B02", file, id, message: `seviyeler sıralı olmalı (L${lv.level} @${i})` });
        if (!lv.unlocks.some((u) => u.kind === "action")) issues.push({ rule: "V-B01", file, id, message: `L${lv.level}: en az bir yeni eylem açmalı ("sadece sayı" yükseltmesi yasak)` });
        checkCost(file, id, lv.cost, false);
        for (const u of lv.unlocks) if (u.kind === "recipe" || u.kind === "item") ref(file, id, u.id);
      });
    }

    if (prefix === "cur") {
      const c = def as { role: string; purchasable: boolean; cap?: { byBuildingLevel?: { building: string } } };
      if (c.purchasable) issues.push({ rule: "V-E05", file, id, message: "1.0'da satın alınabilir para birimi yok (K0, K11)" });
      if (c.cap?.byBuildingLevel) ref(file, id, c.cap.byBuildingLevel.building, "bld");
    }
  }

  return { defs, issues };
}
