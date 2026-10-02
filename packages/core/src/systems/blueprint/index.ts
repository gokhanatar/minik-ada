import { Blueprint, int, Uid, type Creation, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import { reject, type Applied, type Command, type CommandHandler, type Ctx, type DomainEvent, type Reject } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { allRows, bodyHash as bodyHashOf, creationToBody } from "./body";
import { encodePlanCode, encodePlanFile, PLAN_TEXT_MAX } from "./codec";
import { ABS_PARTS, importPlan, missingRecipes, PLAN_SLOTS } from "./import";

/**
 * Plan (Blueprint) sistemi (docs/14 §3.18, docs/30, docs/46 §3.7 `blueprint`): kaydet, kur,
 * sil (çöp kutusu), içe aktar. Plan raf işlemleri ada yığınındadır (docs/14 §3.20).
 * Kurma, yaratım sistemine `creation.fromPlan` türetilmiş komutuyla gider (sistem yalıtımı).
 */

const TRASH_MAX = 200;
const ev = (type: string, data: unknown): DomainEvent => ({ type, data });
const cmd = (type: string, payload: unknown): Command => ({ type, payload });
const isReject = (x: unknown): x is Reject => typeof x === "object" && x !== null && (x as Reject).ok === false;

const BLUEPRINT_KEYS = ["id", "hash", "origin", "nameStatus", "visibility", "publish", "draft", "legacy", "body", "favorite", "shelf", "savedAtPlayMs"] as const;
function canonBlueprint(b: Record<string, unknown>): Blueprint {
  const out: Record<string, unknown> = {};
  for (const k of BLUEPRINT_KEYS) if (b[k] !== undefined) out[k] = b[k];
  for (const k of Object.keys(b).sort()) if (!(k in out) && b[k] !== undefined && !(BLUEPRINT_KEYS as readonly string[]).includes(k)) out[k] = b[k];
  return out as Blueprint;
}

function insertBlueprint(root: SaveRoot, b: Blueprint): SaveRoot {
  const list = [...root.blueprints];
  let i = list.length;
  while (i > 0 && list[i - 1]!.id > b.id) i--;
  list.splice(i, 0, b);
  return { ...root, blueprints: list };
}

// Yerel ad süzgeci (docs/33): yaratım sistemindeki kuralın aynısı (sistemler birbirini içe aktarmaz).
const MARK = /\p{M}/u;
function graphemes(s: string): number {
  let n = 0;
  let join = false;
  for (const ch of s) {
    if (ch === "‍") {
      join = true;
      continue;
    }
    if (join || MARK.test(ch)) {
      join = false;
      continue;
    }
    n++;
  }
  return n;
}
export function filterPlanName(raw: string, content: ContentLookup): string | null {
  if (/[\p{Cc}\p{Cf}]/u.test(raw.replace(/‍/gu, ""))) return null;
  const name = raw.normalize("NFC").replace(/\s+/gu, " ").trim();
  if (name.length === 0 || graphemes(name) > 24) return null;
  const low = name.toLocaleLowerCase("tr");
  for (const w of content.rule<{ blocked?: string[] }>("name-filter")?.blocked ?? []) if (w && low.includes(w.toLocaleLowerCase("tr"))) return null;
  return name;
}

function handler<P extends object>(spec: { type: string; schema: z.ZodType<P>; labelKey: string; undoable?: boolean; plan: (root: SaveRoot, p: P, ctx: Ctx) => Applied | Reject }): CommandHandler<P> {
  const memo = new WeakMap<object, { root: SaveRoot; out: Applied }>();
  return {
    type: spec.type,
    schema: spec.schema,
    undoable: spec.undoable ?? true,
    important: false,
    labelKey: spec.labelKey,
    validate(root, p, ctx) {
      const out = spec.plan(root, p, ctx);
      if (isReject(out)) return out;
      memo.set(p, { root, out });
      return null;
    },
    apply(root, p, ctx) {
      const m = memo.get(p);
      if (m && m.root === root) {
        memo.delete(p);
        return m.out;
      }
      const out = spec.plan(root, p, ctx);
      if (isReject(out)) throw new Error(`${spec.type}: ${out.code}`);
      return out;
    },
  };
}

// --- blueprint.save ------------------------------------------------------------------

const Save = z.object({ creation: Uid });

export const blueprintSave = handler({
  type: "blueprint.save",
  schema: Save,
  labelKey: "undo.blueprint.save",
  plan(root, p, ctx) {
    const c = root.creations.find((x) => x.id === p.creation);
    if (!c) return reject("unknown_creation");
    if (c.parts.length === 0) return reject("empty");
    if (root.blueprints.length >= PLAN_SLOTS) return reject("slots_full");
    const body = creationToBody(root, ctx.content, c);
    if (!body) return reject("bad_creation");
    const id = root.meta.nextUid;
    const rec = canonBlueprint({
      id,
      hash: bodyHashOf(body),
      origin: { kind: "self", creation: c.id },
      nameStatus: c.nameStatus,
      visibility: "private",
      publish: null,
      draft: c.unsupported.length + c.floating.length > 0,
      legacy: allRows(body).filter((r) => r[13] & 24).length,
      body,
      savedAtPlayMs: ctx.now,
    });
    const r = insertBlueprint({ ...root, meta: { ...root.meta, nextUid: id + 1 } }, rec);
    return { root: r, events: [ev("blueprint.saved", { blueprint: id, creation: c.id })], inverse: [cmd("blueprint.delete", { blueprint: id, mode: "undo" })] };
  },
});


// --- blueprint.delete / untrash / restore --------------------------------------------

const Delete = z.object({ blueprint: Uid, mode: z.enum(["trash", "undo"]).default("trash") });

export const blueprintDelete = handler({
  type: "blueprint.delete",
  schema: Delete,
  labelKey: "undo.blueprint.delete",
  plan(root, p, ctx) {
    const b = root.blueprints.find((x) => x.id === p.blueprint);
    if (!b) return reject("unknown_blueprint");
    let r: SaveRoot = { ...root, blueprints: root.blueprints.filter((x) => x !== b) };
    if (p.mode === "trash") {
      if (root.trash.length >= TRASH_MAX) return reject("trash_full");
      r = { ...r, trash: [...r.trash, { uid: b.id, at: ctx.now, kind: "blueprint", data: b }] };
      return { root: r, events: [ev("blueprint.deleted", { blueprint: b.id, mode: "trash" })], inverse: [cmd("blueprint.untrash", { blueprint: b.id })] };
    }
    return { root: r, events: [ev("blueprint.deleted", { blueprint: b.id, mode: "undo" })], inverse: [cmd("blueprint.restore", { record: b })] };
  },
});

const Untrash = z.object({ blueprint: Uid });
export const blueprintUntrash = handler({
  type: "blueprint.untrash",
  schema: Untrash,
  labelKey: "undo.blueprint.untrash",
  plan(root, p) {
    const e = root.trash.find((t) => t.uid === p.blueprint && t.kind === "blueprint");
    if (!e) return reject("not_in_trash");
    const parsed = Blueprint.safeParse(e.data);
    if (!parsed.success) return reject("bad_trash_entry");
    if (root.blueprints.some((b) => b.id === p.blueprint)) return reject("duplicate_blueprint");
    if (root.blueprints.length >= PLAN_SLOTS) return reject("slots_full");
    const r = insertBlueprint({ ...root, trash: root.trash.filter((t) => t !== e) }, canonBlueprint(parsed.data));
    return { root: r, events: [ev("blueprint.restored", { blueprint: p.blueprint })], inverse: [cmd("blueprint.delete", { blueprint: p.blueprint, mode: "trash" })] };
  },
});

const Restore = z.object({ record: Blueprint });
/** Ters komut yolu: kaydı aynen geri koyar (kaydet/içe aktar geri alındıktan sonra yinele). */
export const blueprintRestore = handler({
  type: "blueprint.restore",
  schema: Restore,
  labelKey: "undo.blueprint.restore",
  plan(root, p) {
    if (root.blueprints.some((b) => b.id === p.record.id)) return reject("duplicate_blueprint");
    if (root.blueprints.length >= PLAN_SLOTS) return reject("slots_full");
    const rec = canonBlueprint(p.record);
    return { root: insertBlueprint(root, rec), events: [ev("blueprint.restored", { blueprint: rec.id })], inverse: [cmd("blueprint.delete", { blueprint: rec.id, mode: "undo" })] };
  },
});

// --- blueprint.import ----------------------------------------------------------------

const Import = z.object({ code: z.string().min(1).max(PLAN_TEXT_MAX) });

/** İçe aktarma önizlemesi (UI sonuç ekranı): doğrulanmış gövde, eksik tarifler, miras sayısı. */
export function previewImport(root: SaveRoot, content: ContentLookup, code: string) {
  const res = importPlan(root, content, code, (n) => filterPlanName(n, content));
  if (isReject(res)) return res;
  const dup = root.blueprints.find((b) => b.hash === res.hash);
  return { ...res, duplicateOf: dup?.id ?? null, missing: missingRecipes(root, content, res.body), parts: res.body[5].length };
}

export const blueprintImport = handler({
  type: "blueprint.import",
  schema: Import,
  labelKey: "undo.blueprint.import",
  // docs/46 §3.3: içe aktarma geri al yığınına girmez (raftan silmek ayrı eylemdir).
  undoable: false,
  plan(root, p, ctx) {
    const res = importPlan(root, ctx.content, p.code, (n) => filterPlanName(n, ctx.content));
    if (isReject(res)) return res;
    const dup = root.blueprints.find((b) => b.hash === res.hash);
    if (dup) return reject("duplicate", String(dup.id));
    if (root.blueprints.length >= PLAN_SLOTS) return reject("slots_full");
    const id = root.meta.nextUid;
    const rec = canonBlueprint({
      id,
      hash: res.hash,
      origin: { kind: "import", importedAtPlayMs: ctx.now },
      nameStatus: res.nameDropped ? "local_blocked" : "local_ok",
      visibility: "private",
      publish: null,
      legacy: res.legacy,
      body: res.body,
      savedAtPlayMs: ctx.now,
    });
    const r = insertBlueprint({ ...root, meta: { ...root.meta, nextUid: id + 1 } }, rec);
    const events = [ev("blueprint.imported", { blueprint: id, legacy: res.legacy, nameDropped: res.nameDropped })];
    return { root: r, events, inverse: [cmd("blueprint.delete", { blueprint: id, mode: "undo" })] };
  },
});

// --- blueprint.build -----------------------------------------------------------------

const Build = z.object({
  blueprint: Uid,
  /** Oyuncunun Atölye parça bütçesi (bina sistemi gelince oradan). */
  maxParts: int().min(1).max(ABS_PARTS),
  tier: z.enum(["easy", "free", "master"]).default("free"),
  /** editor: taslak olarak açılır (yetim olabilir); island: bitmiş yaratım + yerleştirme hayaleti. */
  target: z.enum(["editor", "island"]).default("editor"),
});

export const blueprintBuild = handler({
  type: "blueprint.build",
  schema: Build,
  labelKey: "undo.blueprint.build",
  plan(root, p, ctx) {
    const b = root.blueprints.find((x) => x.id === p.blueprint);
    if (!b) return reject("unknown_blueprint");
    const missing = missingRecipes(root, ctx.content, b.body);
    if (missing.length > 0) return reject("missing_recipes", ...missing);
    if (b.body[5].length > p.maxParts) return reject("over_budget", String(b.body[5].length));
    if (p.target === "island" && b.draft === true) return reject("UNSUPPORTED");
    return {
      root,
      events: [ev("blueprint.built", { blueprint: b.id, target: p.target })],
      inverse: [],
      derived: [cmd("creation.fromPlan", { body: b.body, maxParts: p.maxParts, tier: p.tier, finish: p.target === "island" })],
    };
  },
});

export const blueprintHandlers: readonly CommandHandler[] = [blueprintSave, blueprintDelete, blueprintUntrash, blueprintRestore, blueprintImport, blueprintBuild] as readonly CommandHandler[];

/** Kayıtlı planın metin kodu (ebeveyn kapısı UI'da). Taslak (yetimli) plan dışa aktarılamaz. */
export function exportPlanCode(root: SaveRoot, blueprintId: number): string | null {
  const b = root.blueprints.find((x) => x.id === blueprintId);
  return b && b.draft !== true ? encodePlanCode(b.body) : null;
}

export function exportPlanFile(root: SaveRoot, blueprintId: number): Uint8Array | null {
  const b = root.blueprints.find((x) => x.id === blueprintId);
  return b && b.draft !== true ? encodePlanFile(b.body) : null;
}

/** Yaratımdan doğrudan plan kodu (önizleme, test). */
export function creationPlanCode(root: SaveRoot, content: ContentLookup, c: Creation): string | null {
  const body = creationToBody(root, content, c);
  return body ? encodePlanCode(body) : null;
}

export { allRows, bodyHash, creationToBody, FORMAT_VER } from "./body";
export {
  base32Decode,
  base32Encode,
  decodePlanCode,
  decodePlanFile,
  encodePlanCode,
  encodePlanFile,
  planFileToCode,
  PLAN_QR_TEXT_MAX,
  PLAN_TEXT_MAX,
  PLAN_TEXT_PREFIX,
  type PlanDecode,
  type PlanDecodeCode,
} from "./codec";
export { missingRecipes, PLAN_SLOTS, resolveAsset } from "./import";
