import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import { printAST } from "@formatjs/icu-messageformat-parser/printer.js";

/**
 * ICU MessageFormat syntax helpers (docs/45 §3.4): parsing, placeholder extraction,
 * transforming plain-text branches (pseudo-locales) and the length of the longest branch (maxLen).
 */

export type AstNode = MessageFormatElement;

export interface ParseOk {
  ok: true;
  ast: AstNode[];
}
export interface ParseErr {
  ok: false;
  error: string;
}

export function parseMessage(msg: string): ParseOk | ParseErr {
  try {
    // The `other` branch check is reported by the validator under a separate code (L05).
    return { ok: true, ast: parse(msg, { ignoreTag: true, requiresOtherClause: false }) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export type PlaceholderKind = "argument" | "number" | "date" | "time" | "select" | "plural" | "selectordinal";

/** Placeholder name -> type. "mixed" if the same name appears with different types. */
export function placeholders(ast: readonly AstNode[]): Map<string, PlaceholderKind | "mixed"> {
  const out = new Map<string, PlaceholderKind | "mixed">();
  const add = (name: string, kind: PlaceholderKind) => {
    const prev = out.get(name);
    out.set(name, prev === undefined || prev === kind ? kind : "mixed");
  };
  const walk = (nodes: readonly AstNode[]) => {
    for (const n of nodes) {
      switch (n.type) {
        case TYPE.argument:
          add(n.value, "argument");
          break;
        case TYPE.number:
          add(n.value, "number");
          break;
        case TYPE.date:
          add(n.value, "date");
          break;
        case TYPE.time:
          add(n.value, "time");
          break;
        case TYPE.select:
          add(n.value, "select");
          for (const o of Object.values(n.options)) walk(o.value);
          break;
        case TYPE.plural:
          add(n.value, n.pluralType === "ordinal" ? "selectordinal" : "plural");
          for (const o of Object.values(n.options)) walk(o.value);
          break;
        case TYPE.tag:
          walk(n.children);
          break;
        default:
          break;
      }
    }
  };
  walk(ast);
  return out;
}

export interface BranchIssue {
  kind: "no_other" | "missing_category";
  arg: string;
  detail?: string;
}

/** `other` and the plural categories the language requires in `plural`/`select` branches (L05). */
export function branchIssues(ast: readonly AstNode[], pluralCategories: readonly string[], ordinalCategories: readonly string[]): BranchIssue[] {
  const out: BranchIssue[] = [];
  const walk = (nodes: readonly AstNode[]) => {
    for (const n of nodes) {
      if (n.type === TYPE.select || n.type === TYPE.plural) {
        if (!("other" in n.options)) out.push({ kind: "no_other", arg: n.value });
        if (n.type === TYPE.plural) {
          const need = n.pluralType === "ordinal" ? ordinalCategories : pluralCategories;
          for (const c of need) if (!(c in n.options)) out.push({ kind: "missing_category", arg: n.value, detail: c });
        }
        for (const o of Object.values(n.options)) walk(o.value);
      } else if (n.type === TYPE.tag) {
        walk(n.children);
      }
    }
  };
  walk(ast);
  return out;
}

/** Nested plural/select depth (docs/45 §8: at most 2). */
export function nestingDepth(ast: readonly AstNode[]): number {
  let max = 0;
  const walk = (nodes: readonly AstNode[], d: number) => {
    for (const n of nodes) {
      if (n.type === TYPE.select || n.type === TYPE.plural) {
        max = Math.max(max, d + 1);
        for (const o of Object.values(n.options)) walk(o.value, d + 1);
      }
    }
  };
  walk(ast, 0);
  return max;
}

/** Transforms only plain-text nodes; placeholders and ICU syntax are preserved. */
export function mapLiterals(ast: readonly AstNode[], fn: (text: string) => string): AstNode[] {
  return ast.map((n): AstNode => {
    if (n.type === TYPE.literal) return { ...n, value: fn(n.value) };
    if (n.type === TYPE.select || n.type === TYPE.plural) {
      const options: typeof n.options = {};
      for (const [k, o] of Object.entries(n.options)) options[k] = { ...o, value: mapLiterals(o.value, fn) };
      return { ...n, options } as AstNode;
    }
    if (n.type === TYPE.tag) return { ...n, children: mapLiterals(n.children, fn) };
    return n;
  });
}

export function printMessage(ast: readonly AstNode[]): string {
  return printAST([...ast]);
}

/**
 * Visible text of the longest branch: the longest option in selects, `sample(name)` in place of
 * placeholders. The maxLen check (L06) measures its grapheme count.
 */
export function longestRendering(ast: readonly AstNode[], sample: (name: string) => string, measure: (s: string) => number): string {
  const render = (nodes: readonly AstNode[]): string => {
    let s = "";
    for (const n of nodes) {
      switch (n.type) {
        case TYPE.literal:
          s += n.value;
          break;
        case TYPE.pound:
          s += "00";
          break;
        case TYPE.select:
        case TYPE.plural: {
          let best = "";
          for (const o of Object.values(n.options)) {
            const r = render(o.value);
            if (measure(r) > measure(best)) best = r;
          }
          s += best;
          break;
        }
        case TYPE.tag:
          s += render(n.children);
          break;
        default:
          s += sample(n.value);
      }
    }
    return s;
  };
  return render(ast);
}

/** All plain-text fragments of a message, from every branch (for banned-character and whitespace checks). */
export function literals(ast: readonly AstNode[]): string[] {
  const out: string[] = [];
  const walk = (nodes: readonly AstNode[]) => {
    for (const n of nodes) {
      if (n.type === TYPE.literal) out.push(n.value);
      else if (n.type === TYPE.select || n.type === TYPE.plural) for (const o of Object.values(n.options)) walk(o.value);
      else if (n.type === TYPE.tag) walk(n.children);
    }
  };
  walk(ast);
  return out;
}
