import { childMode, idIndex, type Store } from "@minik/core";
import { isGateTokenValid, type GateToken, type ParentGate } from "@minik/platform";
import type { DispatchResult, LocaleOption, OnlineParentPort, SettingsPort, SupportInfo } from "@minik/ui";
import { encodeSupportCode, type DiagSummary } from "./support-code";

/**
 * Game side of the Settings panel (docs/66 İP-02): ParentGate, locale switching and support code.
 * The gate token lives only here, in memory; `gate: "settings"` is put on `settings.set` only while the token
 * is valid (core settings system, docs/42 §3.3).
 */

/** First Master tool: unlocks the Master tier (docs/14 §3.3 "Unlock" column). */
export const MASTER_RESEARCH = "research.editor.serbest_dondurme_01";

export interface LocaleHost {
  available(): string[];
  setLocale(code: string): Promise<boolean>;
}

export interface SettingsPortDeps {
  store: Pick<Store, "getRoot" | "dispatch">;
  gate: ParentGate;
  i18n: LocaleHost;
  /** Device language (when `"auto"` is chosen); the first pack if not found. */
  deviceLocale(available: readonly string[]): string;
  /** The language's own name (endonym). */
  localeName(code: string): string;
  diag(): DiagSummary;
  /** Extra summary lines on the support screen (counters/state only). */
  diagLines?(d: DiagSummary): SupportInfo["lines"];
  /** Online parent entries (only in the `VITE_ONLINE=1` build once the layer is set up); re-queried on every read. */
  online?(): OnlineParentPort | null;
}

export interface SettingsPortHandle extends SettingsPort {
  /** Leaving the parent area / background: the gate closes, the token is dropped. */
  closeGate(): void;
}

const res = (r: { ok: boolean; code?: string }): DispatchResult => (r.ok ? { ok: true } : { ok: false, code: r.code ?? "rejected" });

export function createSettingsPort(d: SettingsPortDeps): SettingsPortHandle {
  let token: GateToken | null = null;
  const tokenLive = () => token !== null && isGateTokenValid(token, "settings");
  const set = (patch: Record<string, unknown>, gated: boolean) => res(d.store.dispatch({ type: "settings.set", payload: { set: patch, ...(gated ? { gate: "settings" } : {}) } }));

  return {
    get online() {
      return d.online?.() ?? undefined;
    },
    locales(): LocaleOption[] {
      return d.i18n.available().map((code) => ({ code, name: d.localeName(code) }));
    },
    async setLocale(code) {
      const available = d.i18n.available();
      const target = code === "auto" ? d.deviceLocale(available) : code;
      if (!available.includes(target)) return { ok: false, code: "unknown_locale" };
      if (!(await d.i18n.setLocale(target))) return { ok: false, code: "locale_load_failed" };
      return d.store.getRoot().player.settings.locale === code ? { ok: true } : set({ locale: code }, false);
    },
    masterUnlocked() {
      const root = d.store.getRoot();
      const ix = idIndex(root, MASTER_RESEARCH);
      return root.player.tier === "master" || (ix >= 0 && root.research.done.includes(ix));
    },
    gate: {
      isOpen: tokenLive,
      ask() {
        token = null;
        const q = d.gate.ask("settings");
        return q ? { a: q.a, b: q.b } : null;
      },
      answer(input) {
        const r = d.gate.answer(input);
        if (r.kind === "pass") {
          token = r.token;
          return { kind: "pass" };
        }
        if (r.kind === "retry") return { kind: "retry", question: { a: r.question.a, b: r.question.b }, wrong: r.wrong };
        if (r.kind === "cooldown") return { kind: "cooldown" };
        return { kind: "closed" };
      },
    },
    setGated(patch) {
      // Tried even without a token: a tightening patch needs no gate, a relaxing one is rejected in core.
      return set(patch, tokenLive());
    },
    resetProtections() {
      const cur = d.store.getRoot().player.settings;
      const patch: Record<string, unknown> = { relaxations: [] };
      if (childMode.loosensSpendLimit(childMode.SPEND_LIMIT_DEFAULT, cur.monthlySpendLimit)) patch["monthlySpendLimit"] = childMode.SPEND_LIMIT_DEFAULT;
      return set(patch, false);
    },
    supportInfo() {
      const s = d.diag();
      return { code: encodeSupportCode(s), lines: d.diagLines?.(s) ?? [] };
    },
    closeGate() {
      token = null;
      d.gate.close();
    },
  };
}
