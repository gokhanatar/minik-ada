import { PlanBody, SCHEMA_BY_PREFIX, type Achievement, type Building, type Collection, type Condition, type Cost, type Decoration, type EventDef, type Item, type Pet, type Purchase, type Recipe, type Research } from "@minik/schema";
import { z } from "zod";
import { parseActionRoute } from "../building-actions";

/**
 * Content validator (docs/48 §3.7). Pure: input = list of definitions, output = list of errors.
 * Phase 2 rule set; rules grow as the relevant systems land.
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

  // 1) Schema, file name = ID, uniqueness, ban on placeholder fields.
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

  // Deep reference (V-R02): any text shaped like a content ID anywhere in the definition must resolve
  // (NPC home, request image, quest target ...). Localization keys have 4+ parts, so they do not match.
  const ID_LIKE = new RegExp(`^(${Object.keys(SCHEMA_BY_PREFIX).join("|")})\\.[a-z0-9]+\\.[a-z0-9_]+_[0-9]{2}$`);
  const walkRefs = (file: string, id: string, v: unknown): void => {
    if (typeof v === "string") {
      if (v !== id && ID_LIKE.test(v) && !defs.has(v)) issues.push({ rule: "V-R02", file, id, message: `çözülmeyen atıf: ${v}` });
    } else if (Array.isArray(v)) for (const x of v) walkRefs(file, id, x);
    else if (v && typeof v === "object") for (const x of Object.values(v)) walkRefs(file, id, x);
  };
  for (const [id, { def }] of defs) walkRefs(`${id}.json`, id, def);

  // V-U02: a locked variant (progress_gte) cannot be an unreachable target for the child; requests, quests, rewards etc. reference only unlocked definitions.
  const lockedVariants = new Set<string>();
  for (const [id, { def }] of defs) {
    const d = def as { variantOf?: string; unlock?: unknown };
    if (d.variantOf && d.unlock) lockedVariants.add(id);
  }
  const walkLocked = (file: string, id: string, v: unknown): void => {
    if (typeof v === "string") {
      if (lockedVariants.has(v)) issues.push({ rule: "V-U02", file, id, message: `kilitli varyanta atıf (ulaşılamaz hedef olur): ${v}` });
    } else if (Array.isArray(v)) for (const x of v) walkLocked(file, id, x);
    else if (v && typeof v === "object") for (const x of Object.values(v)) walkLocked(file, id, x);
  };
  for (const [id, { prefix, def }] of defs) if (prefix !== "deco") walkLocked(`${id}.json`, id, def);

  // 2) Cross-cutting rules.
  const buildings: { id: string; file: string; def: Building }[] = [];
  const researchNodes: { id: string; file: string; def: Research }[] = [];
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
      if (it.variantOf) {
        // Variant family: an option points to the family root; the root cannot be an option itself, CP comes only from the root.
        const root = defs.get(it.variantOf);
        const rd = root?.def as { variantOf?: string; category?: string } | undefined;
        if (!root || root.prefix !== prefix) issues.push({ rule: "V-P13", file, id, message: `variantOf aynı türde bir tanıma işaret etmeli: ${it.variantOf}` });
        else if (rd?.variantOf) issues.push({ rule: "V-P13", file, id, message: "varyantın varyantı olmaz (aile tek basamaklı)" });
        else if (rd?.category !== it.category) issues.push({ rule: "V-P13", file, id, message: "varyant ailesiyle aynı kategoride olmalı" });
        if (prefix === "deco" && (it as Decoration).cpValue !== 0) issues.push({ rule: "V-P13", file, id, message: "varyant CP vermez (cpValue 0): aile kökü bir kez sayılır" });
        if (it.bakedColors && it.bakedColors.length !== it.colorChannels) issues.push({ rule: "V-P13", file, id, message: "bakedColors uzunluğu colorChannels'a eşit olmalı" });
        // Intermediate unlocks (docs/24 §3.12): a variant option is locked only by a progress threshold, and the threshold does not exceed the end of version 1.0 (AS 25, P 20.304).
        const un = it.unlock as { type?: string; value?: number } | undefined;
        if (un && (un.type !== "progress_gte" || (un.value ?? 0) > 20_304)) issues.push({ rule: "V-U01", file, id, message: "varyant kilidi yalnızca progress_gte olabilir ve 20.304'ü aşmaz" });
      } else {
        if (it.bakedColors) issues.push({ rule: "V-P13", file, id, message: "bakedColors yalnızca varyantta olur" });
        if (JSON.stringify(it.unlock ?? {}).includes('"progress_gte"')) issues.push({ rule: "V-U01", file, id, message: "progress_gte yalnızca varyantta kullanılır (ailenin kökü her zaman açık)" });
      }
      if (it.sourcePlan) {
        // Open and modify (docs/14 §3.11): the source blueprint is built from structure parts, <= 40 parts, no modules.
        const pl = PlanBody.safeParse(it.sourcePlan);
        if (!pl.success) issues.push({ rule: "V-P14", file, id, message: `sourcePlan plan gövdesi değil: ${pl.error.issues[0]?.message ?? "?"}` });
        else {
          const [, , , , assets, rows, mods, , drawings, from] = pl.data;
          if (!it.openable) issues.push({ rule: "V-P14", file, id, message: "sourcePlan openable: true ister" });
          if (rows.length === 0 || rows.length > 40) issues.push({ rule: "V-P14", file, id, message: "sourcePlan 1..40 parça içermeli (Atölye L1 bütçesi)" });
          if (mods.length > 0 || drawings.length > 0) issues.push({ rule: "V-P14", file, id, message: "sourcePlan modül ya da çizim taşımaz" });
          if (from !== id) issues.push({ rule: "V-P14", file, id, message: "sourcePlan derivedFrom kendi kimliği olmalı" });
          for (const [a] of assets) {
            if (!a.startsWith("part.")) issues.push({ rule: "V-P14", file, id, message: `sourcePlan yalnızca yapı parçası kullanır: ${a}` });
            else ref(file, id, a, "part");
          }
          for (const r of rows) if (r[0] < 0 || r[0] >= assets.length) issues.push({ rule: "V-P14", file, id, message: "sourcePlan varlık indeksi aralık dışı" });
        }
      }
      if (it.kind === "part") {
        // Structure part rules (docs/14 §3.6, §3.22; docs/15 §3.1, §3.12).
        if (!it.family || !it.geo?.recipe) issues.push({ rule: "V-P08", file, id, message: "parça aile ve geometri reçetesi ister" });
        const seen = new Set<string>();
        for (const h of it.handles ?? []) {
          if (seen.has(h.id)) issues.push({ rule: "V-P09", file, id, message: `tutamaç kimliği iki kez: ${h.id}` });
          seen.add(h.id);
          if (!(h.min <= h.default && h.default <= h.max) || (h.default - h.min) % h.step !== 0 || (h.max - h.min) % h.step !== 0) {
            issues.push({ rule: "V-P09", file, id, message: `tutamaç ${h.id}: min <= varsayılan <= max ve tamsayı adım olmalı` });
          }
        }
        const sp = it.spatial;
        if (sp && sp.placementRule !== "free") issues.push({ rule: "V-P10", file, id, message: "yapı parçası serbest yerleşir (placementRule: free)" });
        if (sp && sp.scaleClass !== "FIXED") {
          const coords = sp.collision.flatMap((b) => ("min" in b ? [...b.min, ...b.size] : [...b.c, ...b.half]));
          if (coords.some((x) => x % 4 !== 0)) issues.push({ rule: "V-P11", file, id, message: "FREE/LIMITED parçada çarpışma 4 U katı olmalı (ölçek sonrası tamsayı)" });
        }
        const hasResearch = JSON.stringify(it.unlock ?? {}).includes('"type":"research"');
        if (it.origin === "research" && !hasResearch) issues.push({ rule: "V-P12", file, id, message: "araştırma kökenli parça araştırma koşuluyla açılmalı" });
        if (it.free && hasResearch && it.origin !== "research") issues.push({ rule: "V-P12", file, id, message: "araştırmayla açılan parçanın kökeni research olmalı" });
      }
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
        // V-B05: every action key must have a handler (panel/sub-screen/activity) or a deferral.
        for (const u of lv.unlocks) {
          if (u.kind !== "action" || !u.key) continue;
          const route = parseActionRoute(u.key);
          if (!route) issues.push({ rule: "V-B05", file, id, message: `L${lv.level}: "${u.key}" eyleminin işleyicisi/ertelemesi yok (building-actions.ts)` });
          else if (route.via === "act") {
            const have = new Set((lv.spatial?.interactionPoints ?? []).filter((p) => p.for.includes("player")).map((p) => p.animKey));
            if (!route.anims.some((a) => have.has(a))) issues.push({ rule: "V-B05", file, id, message: `L${lv.level}: "${u.key}" için etkileşim noktası yok (${route.anims.join("/")})` });
          }
        }
      });
      buildings.push({ id, file, def: b });
    }

    if (prefix === "research") researchNodes.push({ id, file, def: def as Research });

    if (prefix === "cur") {
      const c = def as { role: string; purchasable: boolean; cap?: { byBuildingLevel?: { building: string } } };
      if (c.purchasable) issues.push({ rule: "V-E05", file, id, message: "1.0'da satın alınabilir para birimi yok (K0, K11)" });
      if (c.cap?.byBuildingLevel) ref(file, id, c.cap.byBuildingLevel.building, "bld");
    }
  }

  checkBuildingsAndResearch(defs, buildings, researchNodes, issues, ref);
  checkQuests(defs, issues);
  checkCollections(defs, issues, ref);
  checkPurchases(defs, issues, ref);
  checkPets(defs, issues);
  checkEvents(defs, issues);
  return { defs, issues };
}

// ---------------------------------------------------------------------------------------------
// Event rules (docs/28 §3.2 validator rules, §3.4 calendar).

/** Integer day ordinal (2027 = non-leap year, for within-year comparison). */
function eventDayOfYear(m: number, d: number): number {
  const cum = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  return cum[m - 1]! + d - 1;
}

function checkEvents(defs: ValidatedSet["defs"], issues: Issue[]): void {
  const push = (rule: string, id: string, message: string) => issues.push({ rule, file: `${id}.json`, id, message });
  const spans: { id: string; template: string; start: number; end: number }[] = [];
  for (const [id, { prefix, def }] of defs) {
    if (prefix !== "evt") continue;
    const e = def as unknown as EventDef;
    if (e.template === "creative_week") continue;
    if ((e.minAs ?? 0) < 5) push("V-V01", id, "etkinlik en düşük AS 5 olmalı (öğretici bölünmez)");
    if (e.window) {
      if (e.window.days < 14) push("V-V02", id, "pencere en az 14 gün");
      const start = eventDayOfYear(e.window.startMonth, e.window.startDay);
      spans.push({ id, template: e.template, start, end: start + e.window.days - 1 });
    }
    const tok = e.token ? defs.get(e.token.currency) : undefined;
    const td = tok?.def as { role?: string; expiresWithEvent?: string; convertOnExpire?: unknown } | undefined;
    if (!tok || tok.prefix !== "cur" || td?.role !== "event" || td.expiresWithEvent !== id || !td.convertOnExpire) {
      push("V-V03", id, "jeton: role event, expiresWithEvent bu etkinlik ve convertOnExpire taşıyan para birimi olmalı");
    }
    for (const q of e.questChain) {
      const qd = defs.get(q);
      if (!qd || qd.prefix !== "qst" || (qd.def as { kind?: string }).kind !== "season") push("V-V04", id, `zincir görevi season türünde görev olmalı: ${q}`);
    }
    if (e.photoQuest && !e.questChain.includes(e.photoQuest)) push("V-V04", id, `foto görevi zincirde değil: ${e.photoQuest}`);
    const page = e.collectionPage ? defs.get(e.collectionPage) : undefined;
    const entries = new Set(((page?.def as { entries?: { ref: string }[] } | undefined)?.entries ?? []).map((x) => x.ref));
    if (!page || page.prefix !== "col") push("V-V05", id, "collectionPage bir col sayfası olmalı");
    for (const item of [...e.shop.map((s) => s.id), ...(e.stall ? [e.stall] : [])]) {
      const it = defs.get(item);
      const d = it?.def as { recipe?: string; origin?: string } | undefined;
      if (!it || !d?.recipe) push("V-V05", id, `dükkân/tezgah ürünü tarifli yerleştirilebilir olmalı: ${item}`);
      if (d?.origin === "paid") push("V-V05", id, `etkinlik ürünü ücretli olamaz: ${item}`);
      if (!entries.has(item)) push("V-V05", id, `ürün etkinlik sayfasının girdisi değil: ${item}`);
    }
    for (const n of e.tokenNodes ?? []) {
      const g = (defs.get(n.id)?.def as { gather?: { res: string } } | undefined)?.gather;
      if (g?.res !== e.token?.currency) push("V-V06", id, `jeton noktası etkinlik jetonu vermeli: ${n.id}`);
    }
  }
  // Calendar (docs/28 §3.1): at most 1 season + 1 festival at a time; a year rollover counts as two parts.
  const parts = (s: { start: number; end: number }): [number, number][] => (s.end < 365 ? [[s.start, s.end]] : [[s.start, 364], [0, s.end - 365]]);
  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      const a = spans[i]!;
      const b = spans[j]!;
      if (a.template !== b.template) continue;
      const hit = parts(a).some(([s1, e1]) => parts(b).some(([s2, e2]) => s1 <= e2 && s2 <= e1));
      if (hit) push("V-V07", b.id, `takvim çakışması: ${a.id}`);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Building, research and resource node rules (docs/10 §6, docs/11 §3.1, docs/24 §3.6–3.9, docs/65 §4).

type Ref = (file: string, id: string, target: string, ...prefixes: Prefix[]) => void;
interface Entry<T> {
  id: string;
  file: string;
  def: T;
}

/** Kademe bedelleri (docs/24 §3.6, docs/65 §3.1). */
const TIER_COST = [20, 40, 70, 140, 200, 240, 290];
const RESEARCH_UNLOCK_KINDS = new Set(["tool", "family", "recipe", "item", "feature"]);
/** Research gate (docs/11 §3.4): L3 needs II in any branch, L5 needs IV in any branch; other levels need no research. */
const RESEARCH_GATE: Record<number, number> = { 3: 2, 5: 4 };
const SIKKE_ID = "cur.soft.sikke_01";

function walkCond(c: Condition | undefined, fn: (c: Condition) => void): void {
  if (!c) return;
  fn(c);
  if (c.type === "all" || c.type === "any") c.of.forEach((x) => walkCond(x, fn));
  else if (c.type === "not") walkCond(c.of, fn);
}

function asGate(c: Condition | undefined): number {
  let as = 1;
  walkCond(c, (x) => {
    if (x.type === "as_gte") as = Math.max(as, x.value);
  });
  return as;
}

const sameShape = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function checkBuildingsAndResearch(defs: ValidatedSet["defs"], buildings: Entry<Building>[], nodes: Entry<Research>[], issues: Issue[], ref: Ref): void {
  const levelAs = (b: Building, i: number) => (i === 0 ? Math.max(asGate(b.unlock), asGate(b.levels[0]!.requires)) : asGate(b.levels[i]!.requires));

  // AS values at which each Storehouse level and Library tier is reached (from the `capacity` field of building levels).
  const storageAs: { as: number; level: number }[] = [{ as: 1, level: 0 }];
  const tierAs = new Map<number, number>();
  const tierCap = new Map<number, number>();
  for (const { def } of buildings) {
    def.levels.forEach((lv, i) => {
      const as = levelAs(def, i);
      const st = lv.capacity?.["storage.level"];
      if (st !== undefined) storageAs.push({ as, level: st });
      const tier = lv.capacity?.["research.tier"];
      if (tier !== undefined) {
        tierAs.set(tier, Math.min(tierAs.get(tier) ?? 99, as));
        tierCap.set(tier, Math.max(tierCap.get(tier) ?? 0, lv.capacity?.["ilham.cap"] ?? 0));
      }
    });
  }
  const storageLevelAt = (as: number) => storageAs.filter((s) => s.as <= as).reduce((m, s) => Math.max(m, s.level), 0);

  for (const { id, file, def: b } of buildings) {
    let prevAs = 0;
    const sp0 = b.levels[0]!.spatial;
    b.levels.forEach((lv, i) => {
      const L = i + 1;
      const as = levelAs(b, i);
      // D6: the AS gate never decreases.
      if (as < prevAs) issues.push({ rule: "V-B03", file, id, message: `L${L}: AS kapısı önceki seviyeden küçük (${as} < ${prevAs})` });
      prevAs = as;
      // D4: lot and gate same as L1 (an upgrade must never report "no room", docs/10 §3.4).
      if (!sameShape(lv.spatial.footprint, sp0.footprint) || !sameShape(lv.spatial.door ?? null, sp0.door ?? null)) {
        issues.push({ rule: "V-B04", file, id, message: `L${L}: arsa/kapı L1 ile aynı olmalı` });
      }
      if (lv.spatial.overlapClass !== "building" || lv.spatial.scaleClass !== "FIXED") issues.push({ rule: "V-B05", file, id, message: `L${L}: bina "building" sınıfı ve FIXED olmalı` });
      // Research rule: building does not require it; L3/L5 require one of all nodes of the relevant tier (any branch).
      const refs: string[] = [];
      walkCond(lv.requires, (c) => {
        if (c.type === "research") refs.push(c.id);
      });
      if (L === 1) {
        walkCond(b.unlock, (c) => {
          if (c.type === "research") refs.push(c.id);
        });
      }
      for (const r of refs) ref(file, id, r, "research");
      const gate = RESEARCH_GATE[L];
      if (gate === undefined) {
        if (refs.length) issues.push({ rule: "V-B06", file, id, message: `L${L}: araştırma şartı taşıyamaz (yalnızca L3/L5)` });
      } else {
        const want = nodes.filter((n) => n.def.tier === gate).map((n) => n.id).sort();
        const got = [...new Set(refs)].sort();
        if (!sameShape(want, got)) issues.push({ rule: "V-B06", file, id, message: `L${L}: kademe ${gate} düğümlerinin tamamı "any" ile istenmeli` });
      }
      // 60% rule (docs/24 §3.9-4): a single cost line cannot exceed 60% of the storehouse cap at the AS where it unlocks.
      const st = storageLevelAt(as);
      for (const m of lv.cost.materials ?? []) {
        const caps = (defs.get(m.id)?.def as { caps?: number[] } | undefined)?.caps;
        const cap = caps?.[Math.min(st, caps.length - 1)];
        if (cap !== undefined && m.n * 10 > cap * 6) issues.push({ rule: "V-B07", file, id, message: `L${L}: ${m.id} ${m.n} > tavan ${cap} x %60 (AS ${as})` });
      }
      for (const gp of lv.gather ?? []) ref(file, id, gp.res, "res");
      if (lv.needsSpec && L !== 4) issues.push({ rule: "V-B08", file, id, message: `needsSpec yalnızca L4'te (L${L})` });
    });
    // D9: specialization choice at L4, exactly 2 options; switching costs L4 Coins / 2, no materials (docs/11 §3.6).
    const l4 = b.levels[3];
    if (l4) {
      if (!l4.needsSpec) issues.push({ rule: "V-B08", file, id, message: "L4 uzmanlaşma seçimi ister (needsSpec)" });
      if (b.specializations?.length !== 2) issues.push({ rule: "V-B08", file, id, message: "L4'te tam 2 uzmanlaşma olmalı" });
      const coin = l4.cost.currencies?.find((c) => c.id === SIKKE_ID)?.n ?? 0;
      for (const sp of b.specializations ?? []) {
        const sw = sp.switchCost.currencies?.find((c) => c.id === SIKKE_ID)?.n ?? 0;
        if (sw !== Math.floor(coin / 2) || (sp.switchCost.materials?.length ?? 0) > 0) issues.push({ rule: "V-B08", file, id, message: `uzmanlık ${sp.key}: değiştirme bedeli L4 Sikke / 2, malzemesiz` });
        for (const r of sp.recipes) ref(file, id, r, "rcp");
      }
    }
  }

  // Research (docs/65 §4, R01–R07).
  const byId = new Map(nodes.map((n) => [n.id, n.def]));
  const atelierTools = new Set<string>();
  for (const { def } of buildings) for (const lv of def.levels) for (const u of lv.unlocks) if (u.kind === "tool") atelierTools.add(u.key);
  const spine = new Map<string, number>();
  for (const { id, file, def: n } of nodes) {
    if (id.split(".")[1] !== n.branch) issues.push({ rule: "R01", file, id, message: `dal kimlikteki dalla aynı olmalı (${n.branch})` });
    if (n.cost.inspire !== TIER_COST[n.tier - 1]) issues.push({ rule: "R02", file, id, message: `bedel kademe ${n.tier} için ${TIER_COST[n.tier - 1]} olmalı` });
    const cap = tierCap.get(n.tier);
    if (cap !== undefined && n.cost.inspire > cap) issues.push({ rule: "R02", file, id, message: `bedel Kütüphane kademe ${n.tier} İlham tavanını (${cap}) aşıyor` });
    const minAs = tierAs.get(n.tier);
    if (minAs === undefined) issues.push({ rule: "R03", file, id, message: `kademe ${n.tier} için Kütüphane seviyesi yok` });
    else if (n.minAs < minAs) issues.push({ rule: "R03", file, id, message: `minAs >= ${minAs} olmalı` });
    for (const r of n.requires) {
      const req = byId.get(r);
      if (!req) ref(file, id, r, "research");
      else if (req.branch !== n.branch || req.tier >= n.tier) issues.push({ rule: "R04", file, id, message: `ön koşul aynı dalda alt kademe olmalı: ${r}` });
      else if (req.side) issues.push({ rule: "R04", file, id, message: `yan düğüm ön koşul olamaz: ${r}` });
    }
    for (const u of n.unlocks) {
      if (!RESEARCH_UNLOCK_KINDS.has(u.kind)) issues.push({ rule: "R06", file, id, message: `açılım türü yasak: ${u.kind}` });
      if (u.kind === "recipe" || u.kind === "item") ref(file, id, u.id);
      if (u.kind === "tool" && atelierTools.has(u.key)) issues.push({ rule: "R07", file, id, message: `araç hem bina seviyesinde hem araştırmada: ${u.key}` });
    }
    if (!n.side && n.since === "1.0.0") spine.set(`${n.branch}:${n.tier}`, (spine.get(`${n.branch}:${n.tier}`) ?? 0) + 1);
  }
  if (nodes.length) {
    for (const branch of ["yapi", "editor", "renk", "arazi", "doga", "yasam"]) {
      for (let t = 1; t <= 5; t++) {
        const c = spine.get(`${branch}:${t}`) ?? 0;
        if (c !== 1) issues.push({ rule: "R05", file: "research", message: `${branch} dalı kademe ${t}: ${c} omurga düğümü (1 olmalı)` });
      }
    }
  }

  // Resource nodes (docs/24 §3.8): raw materials; a single charge cost per type; the "gather only" loop fades out.
  const regen = new Map<string, number>();
  const addGather = (file: string, id: string, res: string, T: number) => {
    const r = defs.get(res);
    if (r && (r.def as { class?: string }).class !== "raw") issues.push({ rule: "V-G01", file, id, message: `kaynak noktası yalnızca ham malzeme verir: ${res}` });
    const prev = regen.get(res);
    if (prev !== undefined && prev !== T) issues.push({ rule: "V-G02", file, id, message: `${res} için şarj bedeli tutarsız (${prev} / ${T})` });
    if (prev === undefined) regen.set(res, T);
  };
  for (const [id, { prefix, def }] of defs) {
    const file = `${id}.json`;
    if (prefix === "deco") {
      const gd = (def as Decoration).gather;
      // Event token node (docs/28 §3.5): event-specific EP pool; excluded from raw material convergence.
      const token = gd ? defs.get(gd.res) : undefined;
      if (gd && token?.prefix === "cur" && (token.def as { role?: string }).role === "event") {
        if ((def as Decoration).origin !== "event") issues.push({ rule: "V-G01", file, id, message: `jeton noktası yalnızca etkinlik dekoru olabilir: ${gd.res}` });
      } else if (gd) {
        ref(file, id, gd.res, "res");
        addGather(file, id, gd.res, gd.regen);
      }
    }
    if (prefix === "bld") for (const lv of (def as Building).levels) for (const gp of lv.gather ?? []) addGather(file, id, gp.res, gp.regen);
  }
  // Convergence: max_r sum_{s != r} 1/T[s] < 1 (integer, using a common denominator).
  const Ts = [...regen.values()];
  const denom = Ts.reduce((a, t) => a * t, 1);
  for (let i = 0; i < Ts.length; i++) {
    let sum = 0;
    for (let j = 0; j < Ts.length; j++) if (j !== i) sum += denom / Ts[j]!;
    if (sum >= denom) {
      issues.push({ rule: "V-G03", file: "gather", message: "yenilenme yakınsamıyor: diğer türlerin 1/T toplamı >= 1" });
      break;
    }
  }
}


// ---------------------------------------------------------------------------------------------
// Quest rules (docs/27 §3.6-3.9, docs/47 §3.4 / §4.1.9, docs/20 §3.6).

/** Objective types measurable in state mode (same as core `STATE_OBJECTIVE_TYPES`). */
const QUEST_STATE_TYPES = new Set(["place", "build", "upgrade", "research", "unlock_parcel"]);
/** Expected prefixes of target IDs; for a type not in the list the ID only has to resolve. */
const QUEST_OBJECTIVE_PREFIX: Record<string, Prefix[]> = {
  place: ["deco", "item", "part"],
  remove_to_storage: ["deco", "item", "part"],
  craft: ["rcp"],
  gather: ["res"],
  build: ["bld"],
  upgrade: ["bld"],
  research: ["research"],
  npc_request_done: ["npc"],
  earn: ["cur", "res"],
  spend: ["cur", "res"],
  sell: ["res"],
};
/** Objectives whose tag is an action key rather than a content tag (activity, outfit slot...). */
const QUEST_KEY_TAG_TYPES = new Set(["activity_do", "outfit_change", "zone_label", "behavior_attach", "paint_terrain", "minigame_play"]);
/** Reward types allowed in quests: Affinity XP is banned until it has an owner; CP never comes from quests (docs/27 §3.7, G0). */
const QUEST_REWARD_KINDS = new Set(["currency", "material", "recipe", "item", "cpart", "emblem", "card", "pet"]);
const QUEST_REWARD_PREFIX: Record<string, Prefix[]> = { currency: ["cur"], material: ["res"], recipe: ["rcp"], item: ["item", "deco", "part"], pet: ["pet"] };

interface QuestLike {
  id: string;
  kind: string;
  giver?: string;
  nameKey: string;
  descKey?: string;
  unlock?: Condition;
  steps: { id: string; objectives: { type: string; mode: string; id?: string; tag?: string; count: number; where?: Condition }[]; rewards?: { kind: string; id?: string }[] }[];
  onStart?: { kind: string; id?: string }[];
  rewards: { kind: string; id?: string }[];
  repeat: string;
  skippable?: boolean;
}

function condDepth(c: Condition): number {
  if (c.type === "all" || c.type === "any") return 1 + Math.max(0, ...c.of.map(condDepth));
  if (c.type === "not") return 1 + condDepth(c.of);
  return 1;
}

function checkQuests(defs: ValidatedSet["defs"], issues: Issue[]): void {
  const tags = new Set<string>();
  for (const { def } of defs.values()) for (const t of (def["tags"] as string[] | undefined) ?? []) tags.add(t);
  const quests = [...defs].filter(([, d]) => d.prefix === "qst").map(([id, d]) => ({ id, q: d.def as unknown as QuestLike }));
  const push = (rule: string, id: string, message: string) => issues.push({ rule, file: `${id}.json`, id, message });
  const prefixOk = (target: string, prefixes: Prefix[] | undefined) => {
    const d = defs.get(target);
    return !!d && (!prefixes || prefixes.includes(d.prefix));
  };

  // NPC story step -> quest link.
  const boundBy = new Map<string, string[]>();
  for (const [npcId, { prefix, def }] of defs) {
    if (prefix !== "npc") continue;
    for (const step of (def["story"] as { quest?: string }[] | undefined) ?? []) {
      if (!step.quest) continue;
      boundBy.set(step.quest, [...(boundBy.get(step.quest) ?? []), npcId]);
      const target = defs.get(step.quest);
      if (!target || target.prefix !== "qst") {
        issues.push({ rule: "V-Q10", file: `${npcId}.json`, id: npcId, message: `öykü adımı görevi çözülmüyor: ${step.quest}` });
        continue;
      }
      const q = target.def as unknown as QuestLike;
      if (q.kind !== "story" || q.giver !== npcId) issues.push({ rule: "V-Q10", file: `${npcId}.json`, id: npcId, message: `öykü görevi ${step.quest} story türünde ve giver=${npcId} olmalı` });
      if (q.rewards.length || q.onStart?.length || q.steps.some((s) => s.rewards?.length)) push("V-Q10", step.quest, "NPC öyküsüne bağlı görevin ödülü boş olmalı (ödülü öykü adımı verir; çift ödül yok)");
    }
  }

  for (const { id, q } of quests) {
    if (q.nameKey !== `${id}.name`) push("V-Q05", id, `nameKey "${id}.name" olmalı`);
    if (q.descKey !== undefined && q.descKey !== `${id}.desc`) push("V-Q05", id, `descKey "${id}.desc" olmalı`);
    if ((q.kind === "tutorial") !== (q.skippable === true)) push("V-Q06", id, "yalnızca öğretici atlanabilir ve her öğretici atlanabilir");
    if ((q.kind === "daily") !== (q.repeat === "pool")) push("V-Q07", id, "günlük öneri havuzu = kind daily + repeat pool");
    if (q.kind === "daily" && q.steps.length !== 1) push("V-Q07", id, "günlük öneri tek adımlıdır");
    if (q.giver && !prefixOk(q.giver, ["npc"])) push("V-Q01", id, `giver NPC değil: ${q.giver}`);
    if (q.kind === "story" && q.giver && !(boundBy.get(id) ?? []).includes(q.giver)) push("V-Q10", id, `öykü görevi ${q.giver} öyküsünde bir adıma bağlanmalı`);
    if ((boundBy.get(id)?.length ?? 0) > 1) push("V-Q10", id, "görev birden çok öykü adımına bağlı");

    // Lock condition: depth, quest references, self-reference.
    if (q.unlock) {
      if (condDepth(q.unlock) > 3) push("V-Q09", id, "unlock derinliği 3'ü aşıyor");
      walkCond(q.unlock, (c) => {
        if (c.type !== "quest_done") return;
        if (c.id === id) push("V-Q09", id, "görev kendi tamamlanmasına bağlı");
        else if (!prefixOk(c.id, ["qst"])) push("V-Q01", id, `quest_done görev değil: ${c.id}`);
      });
    }

    const stepIds = q.steps.map((s) => s.id);
    if (new Set(stepIds).size !== stepIds.length) push("V-Q02", id, "adım kimlikleri benzersiz olmalı");
    q.steps.forEach((s, si) => {
      for (const o of s.objectives) {
        const at = `adım ${si + 1} ${o.type}`;
        if (o.id && !prefixOk(o.id, QUEST_OBJECTIVE_PREFIX[o.type])) push("V-Q01", id, `${at}: hedef kimliği çözülmüyor ya da türü yanlış: ${o.id}`);
        if (o.tag && !QUEST_KEY_TAG_TYPES.has(o.type) && !tags.has(o.tag)) push("V-Q03", id, `${at}: etiket hiçbir tanımda yok: ${o.tag}`);
        if (o.mode === "state" && !QUEST_STATE_TYPES.has(o.type)) push("V-Q08", id, `${at}: durum kipinde ölçülemez`);
        if (o.mode === "state" && o.id && (o.type === "build" || o.type === "research") && o.count !== 1) push("V-Q08", id, `${at}: kimlikli durum hedefi count 1 olmalı`);
        if (o.mode === "state" && o.type === "upgrade" && o.id && o.count > 7) push("V-Q08", id, `${at}: bina seviyesi en çok 7`);
        if (o.where && condDepth(o.where) > 3) push("V-Q09", id, `${at}: where derinliği 3'ü aşıyor`);
      }
    });

    const checkRewards = (list: { kind: string; id?: string }[] | undefined, where: string, final: boolean) => {
      for (const r of list ?? []) {
        if (!QUEST_REWARD_KINDS.has(r.kind)) push("V-Q04", id, `${where}: görevde izinsiz ödül türü ${r.kind}`);
        if (r.id && !prefixOk(r.id, QUEST_REWARD_PREFIX[r.kind])) push("V-Q04", id, `${where}: ödül kimliği çözülmüyor ya da türü yanlış: ${r.id}`);
        if (r.id?.startsWith("cur.premium.") && !(final && (q.kind === "story" || q.kind === "season"))) push("V-Q04", id, `${where}: İnci yalnızca hikaye zinciri sonu ve mevsim görevi ödülü`);
        if (r.kind === "pet" && r.id && (defs.get(r.id)?.def as { paid?: string } | undefined)?.paid) push("V-Q04", id, `${where}: ücretli hayvan ödül olamaz: ${r.id}`);
      }
    };
    checkRewards(q.onStart, "onStart", false);
    q.steps.forEach((s, i) => checkRewards(s.rewards, `adım ${i + 1}`, i === q.steps.length - 1));
    checkRewards(q.rewards, "ödül", true);
  }

  // quest_done cycle (the quest can never unlock).
  const deps = new Map<string, string[]>();
  for (const { id, q } of quests) {
    const out: string[] = [];
    walkCond(q.unlock, (c) => {
      if (c.type === "quest_done") out.push(c.id);
    });
    deps.set(id, out);
  }
  const state = new Map<string, 1 | 2>();
  const visit = (id: string): boolean => {
    if (state.get(id) === 2) return false;
    if (state.get(id) === 1) return true;
    state.set(id, 1);
    const cyc = (deps.get(id) ?? []).some(visit);
    state.set(id, 2);
    return cyc;
  };
  for (const { id } of quests) if (visit(id)) push("V-Q09", id, "quest_done zinciri döngülü");
}

// ---------------------------------------------------------------------------------------------
// Island Notebook and achievement rules (docs/26 §3.1-3.6, §5, §6).

/** Page type -> entry prefixes (docs/26 §3.2). `pack` is free-form, `creation` has no entries. */
const ENTRY_PREFIX: Record<string, string[]> = {
  furniture: ["deco"], decor: ["deco"], clothing: ["cpart"], hair: ["cpart"], pet: ["pet"], building: ["bld"],
  material: ["res"], theme: ["item.theme"], music: ["item.music"], sea: ["item.sea"], seed: ["item.seed"], discovery: ["item.disc"],
  recipe: ["rcp"], card: ["item.card"], creation: [],
};
const PAGE_CP = 60; // docs/24 §3.1 `cp.collection.page`
const PAGE_PEARL = [2, 5] as const; // docs/26 §8
const TIER_PEARL = [1, 3, 5]; // docs/26 §3.6
/** (type:distinct) pairs whose counter can be produced today; same as core `collection.SUPPORTED_COUNTERS` (testkit checks). */
const ACH_COUNTERS = new Set([
  "place:true", "craft:true", "build:true", "discovery_find:true", "creation_finish:true", "photo_take:true", "outfit_change:true", "behavior_attach:true", "drawing_make:true",
  "npc_request_done:false", "creation_finish:false", "blueprint_save:false", "unlock_parcel:false",
]);
/** 1.0 totals (docs/26 §3.4, §3.6, §6.1): 43 rewarded pages, 136 Pearls; 12 achievement families x 3 tiers, 108 Pearls. */
const TOTALS = { pages: 43, pagePearls: 136, achFamilies: 12, achTiers: 36, achPearls: 108 } as const;

function checkCollections(defs: ValidatedSet["defs"], issues: Issue[], ref: Ref): void {
  const entryPage = new Map<string, string>();
  const pages: Entry<Collection>[] = [];
  for (const [id, { prefix, def }] of defs) {
    const file = `${id}.json`;
    if ((prefix === "col" || prefix === "ach") && (def as { nameKey: string }).nameKey !== `${id}.name`) {
      issues.push({ rule: "V-K06", file, id, message: `yerelleştirme anahtarı "${id}.name" olmalı` });
    }
    if (prefix === "ach") {
      const a = def as Achievement;
      a.tiers.forEach((t, i) => {
        if (i > 0 && t.at <= a.tiers[i - 1]!.at) issues.push({ rule: "V-A01", file, id, message: "kademe eşikleri artan olmalı" });
        if (t.inci !== TIER_PEARL[i]) issues.push({ rule: "V-A01", file, id, message: `kademe ${i + 1} İnci ${TIER_PEARL[i]} olmalı` });
      });
      if (!ACH_COUNTERS.has(`${a.counter.type}:${a.counter.distinct}`)) issues.push({ rule: "V-A02", file, id, message: `sayaç kaynağı yok: ${a.counter.type} (distinct=${a.counter.distinct})` });
      continue;
    }
    if (prefix !== "col") continue;
    const c = def as Collection;
    pages.push({ id, file, def: c });
    const allowed = ENTRY_PREFIX[c.kind];
    if (c.dynamic) {
      if (c.entries.length > 0 || c.rewards.length > 0) issues.push({ rule: "V-K07", file, id, message: "dinamik sayfa (portfolyo) girdi ve ödül taşımaz" });
    } else if (c.entries.length === 0) {
      issues.push({ rule: "V-K02", file, id, message: "sayfa en az bir girdi ister" });
    }
    const seen = new Set<string>();
    for (const e of c.entries) {
      if (seen.has(e.ref)) issues.push({ rule: "V-K02", file, id, message: `girdi sayfada iki kez: ${e.ref}` });
      seen.add(e.ref);
      if (allowed && !allowed.some((p) => e.ref.startsWith(`${p}.`))) issues.push({ rule: "V-K01", file, id, message: `${c.kind} sayfasına uymayan girdi: ${e.ref}` });
      ref(file, id, e.ref);
      if (c.kind !== "pack") {
        const other = entryPage.get(e.ref);
        if (other) issues.push({ rule: "V-K03", file, id, message: `girdi iki sayfada: ${e.ref} (${other})` });
        else entryPage.set(e.ref, id);
      }
      if (c.rewards.length > 0 && (defs.get(e.ref)?.def as { origin?: string } | undefined)?.origin === "paid") {
        issues.push({ rule: "V-K08", file, id, message: `ücretli varlık ödüllü sayfada olamaz: ${e.ref}` });
      }
    }
    // Reward: frozen pages only; exactly 60 CP + 2..5 Pearls. Cosmetic rewards open up once a delivery path (inventory/character) exists.
    if (c.rewards.length > 0 && !c.frozen) issues.push({ rule: "V-K04", file, id, message: "taslak (frozen:false) sayfa ödül taşıyamaz: girdileri değişebilir" });
    if (c.kind === "pack" && c.rewards.length > 0) issues.push({ rule: "V-K04", file, id, message: "paket sayfası ödülsüzdür (yalnızca damga)" });
    if (c.frozen && !c.dynamic && c.kind !== "pack") {
      const cp = c.rewards.flatMap((r) => (r.kind === "cp" ? [r] : []));
      const pearl = c.rewards.flatMap((r) => (r.kind === "currency" && r.id.startsWith("cur.premium.") ? [r] : []));
      if (cp.length !== 1 || cp[0]!.n !== PAGE_CP) issues.push({ rule: "V-K04", file, id, message: `sayfa tam bir kez ${PAGE_CP} CP verir` });
      if (pearl.length !== 1 || pearl[0]!.n < PAGE_PEARL[0] || pearl[0]!.n > PAGE_PEARL[1]) issues.push({ rule: "V-K04", file, id, message: `sayfa ${PAGE_PEARL[0]}..${PAGE_PEARL[1]} İnci verir` });
    }
    for (const r of c.rewards) {
      if (r.kind !== "cp" && !(r.kind === "currency" && r.id.startsWith("cur.premium."))) issues.push({ rule: "V-K04", file, id, message: `ödül türü desteklenmiyor: ${r.kind}` });
    }
  }
  // Totals: checked only in the full 1.0 bundle (when there is at least one rewarded page and achievement).
  const paid = pages.filter(({ def }) => def.frozen && !def.dynamic && def.kind !== "pack" && def.rewards.length > 0 && (def as { origin?: string }).origin === "base");
  const achs = [...defs.entries()].flatMap(([id, d]) => (d.prefix === "ach" ? [{ id, def: d.def as Achievement }] : []));
  if (paid.length > 0 && achs.length > 0) {
    const pearls = paid.reduce((n, { def }) => n + def.rewards.reduce((m, r) => m + (r.kind === "currency" && r.id.startsWith("cur.premium.") ? r.n : 0), 0), 0);
    if (paid.length !== TOTALS.pages) issues.push({ rule: "V-K09", file: "col", message: `ödüllü sayfa sayısı ${TOTALS.pages} olmalı (${paid.length})` });
    if (pearls !== TOTALS.pagePearls) issues.push({ rule: "V-K09", file: "col", message: `sayfa İnci toplamı ${TOTALS.pagePearls} olmalı (${pearls})` });
    const tiers = achs.reduce((n, { def }) => n + def.tiers.length, 0);
    const achPearls = achs.reduce((n, { def }) => n + def.tiers.reduce((m, t) => m + t.inci, 0), 0);
    if (achs.length !== TOTALS.achFamilies || tiers !== TOTALS.achTiers) issues.push({ rule: "V-A03", file: "ach", message: `${TOTALS.achFamilies} aile / ${TOTALS.achTiers} kademe olmalı (${achs.length} / ${tiers})` });
    if (achPearls !== TOTALS.achPearls) issues.push({ rule: "V-A03", file: "ach", message: `başarım İnci toplamı ${TOTALS.achPearls} olmalı (${achPearls})` });
  }
  // Circular requirement: a page reward can never be an entry of any page.
  for (const { id, file, def } of pages) {
    for (const r of def.rewards) if ("id" in r && entryPage.has(r.id)) issues.push({ rule: "V-K05", file, id, message: `ödül bir sayfanın girdisi: ${r.id}` });
  }
}

// ---------------------------------------------------------------------------------------------
// Expansion rule file `rules/parcels.json` (docs/09 §3.4, §3.7, §3.8; docs/24 §3.5).

/** `base * (num/den)^n`, rounded half up to a digit chosen by the magnitude of the raw value (integer, BigInt). */
export function roundedPow(base: number, num: number, den: number, n: number, steps: readonly { below?: number | undefined; step: number }[], tail?: { from: number; num: number; den: number }): number {
  // Tail (piecewise curve): for n > from the growth factor is tail.num/tail.den instead of num/den (docs/24 §8 item 4).
  const head = tail && n > tail.from ? tail.from : n;
  let N = BigInt(base) * BigInt(num) ** BigInt(head);
  let D = BigInt(den) ** BigInt(head);
  if (tail && n > tail.from) {
    N *= BigInt(tail.num) ** BigInt(n - tail.from);
    D *= BigInt(tail.den) ** BigInt(n - tail.from);
  }
  const st = steps.find((s) => s.below === undefined || N < BigInt(s.below) * D) ?? steps[steps.length - 1]!;
  const step = BigInt(st.step);
  return Number(((2n * N + step * D) / (2n * step * D)) * step);
}

const PInt = z.number().int();
/** Integrality of the amount is reported together with the reference in `resRef`. */
const PAmount = z.object({ id: z.string(), n: z.number() });
/** Shape check: a broken file does not crash the compiler, it is reported as an issue; numbers are integers. */
const ParcelRulesFile = z.looseObject({
  formula: z.object({
    base: PInt.min(1),
    growthNum: PInt.min(1),
    growthDen: PInt.min(1),
    round: z.array(z.object({ below: PInt.optional(), step: PInt.min(1) })).min(1),
    tail: z.object({ from: PInt.min(1), growthNum: PInt.min(1), growthDen: PInt.min(1) }).optional(),
    /** n -> Coins override for early/middle rows (wood/stone cost was shifted to Coins, docs/09 §3.4). */
    overrides: z.record(z.string(), PInt.min(1)).optional(),
  }),
  field: z.object({ min: PInt, max: PInt }),
  start: z.array(z.tuple([PInt, PInt])),
  cap: PInt,
  rows: z.array(z.object({ total: PInt, as: PInt.min(1), sikke: PInt, materials: z.array(PAmount).optional(), milestone: z.string().optional() })),
  milestones: z.array(
    z.object({ key: z.string(), total: PInt, steps: z.array(z.object({ kind: z.string(), materials: z.array(PAmount).optional(), station: z.string().optional() })) }),
  ),
  discovery: z.object({
    cp: PInt.min(0),
    sikkeByAs: z.object({ base: PInt.min(1), growthNum: PInt.min(1), growthDen: PInt.min(1), round: PInt.min(1), table: z.array(PInt) }),
    rings: z.object({ innerEdge: PInt.min(0), innerCorner: PInt.min(0), outer: PInt.min(0) }),
    kinds: z.array(z.object({ key: z.string(), count: PInt.min(0), rewards: z.array(z.array(PAmount)) })),
  }),
});

/** Parcel counts of the discovery rings; same as the ring definition in core (`core/systems/expansion/model.ts`, docs/09 §3.8). */
function ringSizes(field: { min: number; max: number }, start: [number, number][]): { innerEdge: number; innerCorner: number; outer: number } {
  const own = new Set(start.map(([x, z]) => `${x},${z}`));
  const xs = start.map((p) => p[0]);
  const zs = start.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const out = { innerEdge: 0, innerCorner: 0, outer: 0 };
  for (let z = field.min; z <= field.max; z++) {
    for (let x = field.min; x <= field.max; x++) {
      if (own.has(`${x},${z}`)) continue;
      const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
      const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
      if (dx + dz === 1) out.innerEdge++;
      else if (dx === 1 && dz === 1) out.innerCorner++;
      else if (x === field.min || x === field.max || z === field.min || z === field.max) out.outer++;
    }
  }
  return out;
}

const MILESTONE_TOTALS = [9, 14, 19, 24, 29, 34];
const DISCOVERY_KINDS = ["wreck", "rocks", "ancient"];

/**
 * Parcel rules: the P(n) table matches the formula + rounding exactly, AS gates never decrease, rows 5..cap
 * are contiguous, every 5th unlock is a milestone (no materials), references resolve, discovery distribution 4/3/3 and 2/1/7.
 */
export function validateParcelRules(raw: unknown, file: string, defs: ValidatedSet["defs"]): Issue[] {
  const out: Issue[] = [];
  const bad = (message: string) => out.push({ rule: "V-X01", file, message });
  const parsed = ParcelRulesFile.safeParse(raw);
  if (!parsed.success) {
    for (const i of parsed.error.issues.slice(0, 8)) bad(`şekil ${i.path.join(".")}: ${i.message}`);
    return out;
  }
  const d = parsed.data;
  const f = d.formula;
  const ms = d.milestones;
  const resRef = (where: string, list: { id: string; n: number }[] | undefined) => {
    for (const m of list ?? []) {
      if (defs.get(m.id)?.prefix !== "res") out.push({ rule: "V-X02", file, message: `${where}: çözülmeyen malzeme ${m.id}` });
      if (!Number.isInteger(m.n) || m.n < 1) bad(`${where}: miktar pozitif tamsayı olmalı (${m.id})`);
    }
  };
  if (d.field.min < -6 || d.field.max > 5 || d.field.min > d.field.max) bad("alan kayıt aralığının (-6..5) içinde olmalı");
  if (d.start.length !== 4) bad("başlangıç 4 parsel olmalı");
  if (d.start.some(([x, z]) => x < d.field.min || x > d.field.max || z < d.field.min || z > d.field.max)) bad("başlangıç parselleri alan içinde olmalı");
  const cells = (d.field.max - d.field.min + 1) ** 2;
  if (d.cap > 36 || d.cap > cells) bad(`parsel tavanı ${d.cap} > min(36, alan ${cells})`);
  let prevAs = 0;
  let prevSikke = 0;
  d.rows.forEach((r, i) => {
    const where = `toplam ${r.total}`;
    if (r.total !== i + 5) bad(`${where}: satırlar 5'ten kesintisiz artmalı`);
    const n = r.total - 5;
    const formulaP = roundedPow(f.base, f.growthNum, f.growthDen, n, f.round, f.tail ? { from: f.tail.from, num: f.tail.growthNum, den: f.tail.growthDen } : undefined);
    const want = f.overrides?.[String(n)] ?? formulaP;
    if (r.sikke !== want) bad(`${where}: Sikke ${r.sikke} != P(${n}) = ${want}`);
    if (prevSikke > 0 && r.sikke < prevSikke) bad(`${where}: Sikke azalamaz (${r.sikke} < ${prevSikke})`);
    prevSikke = r.sikke;
    if (r.as < prevAs) bad(`${where}: AS kapısı azalamaz (${r.as} < ${prevAs})`);
    if (r.as > 40) bad(`${where}: AS kapısı 40'ı aşamaz`);
    prevAs = r.as;
    const isMs = MILESTONE_TOTALS.includes(r.total);
    if (isMs !== !!r.milestone) bad(`${where}: kilometre taşı satırları ${MILESTONE_TOTALS.join("/")}`);
    if (r.milestone && r.materials?.length) bad(`${where}: kilometre taşı satırında malzeme proje adımlarında ödenir`);
    if (!r.milestone && (!r.materials || r.materials.length < 1 || r.materials.length > 2)) bad(`${where}: 1-2 malzeme`);
    resRef(where, r.materials);
    if (r.milestone && !ms.some((m) => m.key === r.milestone && m.total === r.total)) bad(`${where}: proje tanımı yok (${r.milestone})`);
  });
  if (d.rows.length && d.rows[d.rows.length - 1]!.total !== d.cap) bad(`son satır tavana (${d.cap}) eşit olmalı`);
  const features = new Set<string>();
  for (const [, { prefix, def }] of defs) {
    if (prefix !== "bld") continue;
    for (const lv of (def as Building).levels) for (const u of lv.unlocks) if (u.kind === "feature") features.add(u.key);
  }
  for (const m of ms) {
    const where = `proje ${m.key}`;
    const kinds = m.steps.map((s) => s.kind).join(",");
    if (kinds !== "deliver,component,assemble") bad(`${where}: adımlar teslim, bileşen, kurulum (${kinds})`);
    for (const s of m.steps) {
      resRef(where, s.materials);
      if (s.station && defs.get(s.station)?.prefix !== "bld") out.push({ rule: "V-X02", file, message: `${where}: çözülmeyen istasyon ${s.station}` });
      if (s.kind !== "assemble" && !s.materials?.length) bad(`${where}: ${s.kind} adımı malzeme ister`);
    }
    if (features.size && !features.has(`milestone.${m.key}`)) out.push({ rule: "V-X03", file, message: `${where}: hiçbir bina seviyesi "milestone.${m.key}" açmıyor` });
  }
  const disc = d.discovery;
  const sb = disc.sikkeByAs;
  if (sb.table.length !== 40) bad("keşif Sikke tablosu 40 AS satırı olmalı");
  sb.table.forEach((v, i) => {
    const want = roundedPow(sb.base, sb.growthNum, sb.growthDen, i, [{ step: sb.round }]);
    if (v !== want) bad(`keşif Sikke AS ${i + 1}: ${v} != ${want}`);
  });
  if (disc.kinds.map((k) => k.key).join(",") !== DISCOVERY_KINDS.join(",")) bad(`keşif türleri sırası ${DISCOVERY_KINDS.join(",")} olmalı (kayıtta dizinle tutulur)`);
  const total = disc.kinds.reduce((a, k) => a + k.count, 0);
  if (total !== disc.rings.innerEdge + disc.rings.innerCorner + disc.rings.outer) bad("keşif adedi halka toplamına eşit olmalı");
  // A marker that does not fit would be silently dropped in core (distribution picks at most as many as the ring has parcels).
  if (d.start.length > 0) {
    const room = ringSizes(d.field, d.start);
    for (const k of ["innerEdge", "innerCorner", "outer"] as const) if (disc.rings[k] > room[k]) bad(`keşif halkası ${k}: ${disc.rings[k]} işaret > ${room[k]} parsel`);
  }
  for (const k of disc.kinds) {
    if (k.rewards.length !== k.count) bad(`keşif ${k.key}: her keşif sırası için ödül satırı`);
    k.rewards.forEach((r, i) => resRef(`keşif ${k.key}#${i + 1}`, r));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Store products (docs/25 §3.3, §3.4, §4; docs/42 §3.4). Being non-consumable and "money does not buy
// progress" are enforced by the schema (`type` is fixed, reward types are cosmetic only).

/** The 1.0 showcase fits on one screen (docs/25 §3.3-6). */
const PRODUCTS_MAX_1_0 = 10;
/** K7 is reserved, unused in 1.0 (docs/25 §3.4). */
const RESERVED_TIERS = new Set(["K7"]);
const GIFT_SECTIONS = new Set(["decor", "creator", "bundle"]);

function checkPurchases(defs: ValidatedSet["defs"], issues: Issue[], ref: Ref): void {
  const owner = new Map<string, string>();
  let count10 = 0;
  for (const [id, { prefix, def }] of defs) {
    if (prefix !== "iap") continue;
    const file = `${id}.json`;
    const p = def as Purchase;
    if (p.productId !== id) issues.push({ rule: "V-M01", file, id, message: "productId kimlikle aynı olmalı (iki mağazada aynı ad)" });
    if (p.since.startsWith("1.0.") && RESERVED_TIERS.has(p.priceTier)) issues.push({ rule: "V-M02", file, id, message: `fiyat kademesi ${p.priceTier} 1.0'da kullanılmaz` });
    if (p.origin !== "paid") issues.push({ rule: "V-M03", file, id, message: 'ürün origin "paid" olmalı' });
    if (p.oneTime && p.section !== "bundle") issues.push({ rule: "V-M04", file, id, message: "oneTime yalnızca Kurucu Paketi gibi demetlerde" });
    if (p.giftCopies > 0 && !GIFT_SECTIONS.has(p.section)) issues.push({ rule: "V-M04", file, id, message: `hediye kopya yalnızca dekor/parça paketlerinde (${p.section})` });
    if (p.since.startsWith("1.0.")) count10++;
    for (const g of p.grants) {
      ref(file, id, g.id);
      const target = defs.get(g.id)?.def as { origin?: string } | undefined;
      // Free content cannot be sold (K20; variety is sold, capability is not).
      if (target && target.origin !== "paid") issues.push({ rule: "V-M05", file, id, message: `ücretsiz içerik pakete konamaz: ${g.id}` });
      const prev = owner.get(g.id);
      if (prev && prev !== id) issues.push({ rule: "V-M06", file, id, message: `${g.id} iki üründe birden (${prev}); örtüşme yasak` });
      else owner.set(g.id, id);
    }
  }
  if (count10 > PRODUCTS_MAX_1_0) issues.push({ rule: "V-M07", file: "iap", message: `1.0 ürün sayısı ${count10} > ${PRODUCTS_MAX_1_0}` });
}

// ---------------------------------------------------------------------------------------------
// Pet rules (docs/21 §3.3 "path design rules", docs/47 §4.1.11).

/** Objective types allowed on a path (same as core `PATH_EVENT_MAP`) and those measurable in state mode. */
const PET_PATH_TYPES = new Set(["place", "pet_interact", "craft", "gather", "build", "activity_do"]);
const PET_PATH_STATE_TYPES = new Set(["place", "build"]);
/** Upper bound on total gifts (path interactions) per species (docs/21 §3.3 rule 2). */
const PET_GIFT_MAX = 10;

function checkPets(defs: ValidatedSet["defs"], issues: Issue[]): void {
  const tags = new Set<string>();
  for (const { def } of defs.values()) for (const t of (def["tags"] as string[] | undefined) ?? []) tags.add(t);
  const push = (rule: string, id: string, message: string) => issues.push({ rule, file: `${id}.json`, id, message });
  for (const [id, { prefix, def }] of defs) {
    if (prefix !== "pet") continue;
    const p = def as unknown as Pet;
    if (p.nameKey !== `${id}.name`) push("V-H01", id, `nameKey "${id}.name" olmalı`);
    if (id.split(".")[1] !== p.species) push("V-H01", id, `kimliğin ikinci parçası tür olmalı (${p.species})`);
    if (p.paid) {
      if (defs.get(p.paid)?.prefix !== "iap") push("V-H04", id, `paid bir mağaza ürünü olmalı: ${p.paid}`);
      if (p.origin !== "paid") push("V-H04", id, 'ücretli hayvanın origin değeri "paid" olmalı');
    } else if (p.origin === "paid") push("V-H04", id, "paid ürünü olmayan hayvan ücretli olamaz");
    let gifts = 0;
    p.friendship.steps.forEach((s, si) => {
      if (!defs.has(s.picture)) push("V-H02", id, `adım ${si + 1}: resim çözülmüyor: ${s.picture}`);
      for (const o of s.objectives) {
        const at = `adım ${si + 1} ${o.type}`;
        if (!PET_PATH_TYPES.has(o.type)) push("V-H02", id, `${at}: yolda izinsiz hedef tipi`);
        if (o.mode === "state" && !PET_PATH_STATE_TYPES.has(o.type)) push("V-H02", id, `${at}: durum kipinde ölçülemez`);
        if (o.type === "pet_interact") {
          if (o.id !== id) push("V-H02", id, `${at}: hayvan etkileşimi kendi kimliğini taşımalı`);
          gifts += o.count;
        }
        if (o.id && !defs.has(o.id)) push("V-H02", id, `${at}: hedef kimliği çözülmüyor: ${o.id}`);
        if (o.tag && o.type !== "activity_do" && !tags.has(o.tag)) push("V-H02", id, `${at}: etiket hiçbir tanımda yok: ${o.tag}`);
      }
    });
    if (gifts > PET_GIFT_MAX) push("V-H03", id, `toplam armağan ${gifts} > ${PET_GIFT_MAX}`);
    // The first stage (Trace) is a placement: the animal appears only with an object the player places.
    const first = p.friendship.steps[0];
    if (first && !first.objectives.some((o) => o.type === "place")) push("V-H02", id, "ilk aşama (İz) bir yerleştirme hedefi içermeli");
  }
}
