/**
 * Parent gate (single definition docs/42 §3.3; flow docs/25 §3.5). Pure and deterministic: clock and
 * randomness are passed in. The question is a multiplication given in words (first factor 11-19,
 * second 3-9); the number words come from the locale pack (K17), so only numbers and an ICU key are
 * produced here. A 4-year-old who cannot read or multiply cannot understand the question; since the
 * digit keypad has no ready-made options, the chance of passing by random tapping is below one in a
 * thousand per attempt, and after 3 wrong answers the gate closes for 30 s (a safety delay; not a
 * game timer, outside K15).
 *
 * The gate token (`GateToken`) lives only in memory; it is never written to the save/log. The
 * `purchase` scope is single-use (every purchase needs a new gate); other scopes stay valid for their
 * lifetime. When the gate closes (leaving the parent area, going to background), all tokens are dropped.
 */

export type GateScope = "purchase" | "share" | "import_export" | "settings" | "external_link" | "camera_permission" | "delete_data";

export const GATE_RULES = {
  factorA: [11, 19],
  factorB: [3, 9],
  maxWrong: 3,
  cooldownMs: 30_000,
  tokenTtlMs: 5 * 60_000,
  maxDigits: 3,
} as const;

/** The UI writes the question via `messageKey`, with numbers as words from the locale pack (no digits shown). */
export interface GateQuestion {
  messageKey: "parent_gate.question.multiply";
  a: number;
  b: number;
}

export type GateState =
  | { kind: "closed" }
  | { kind: "asking"; scope: GateScope; question: GateQuestion; wrong: number }
  | { kind: "open"; scope: GateScope; until: number }
  | { kind: "cooldown"; until: number };

export type GateAnswer =
  | { kind: "pass"; token: GateToken }
  | { kind: "retry"; question: GateQuestion; wrong: number }
  | { kind: "cooldown"; until: number }
  | { kind: "not_asking" };

declare const GATE_BRAND: unique symbol;
/** Opaque token: only `ParentGate.answer` creates it on a correct answer (enforced at the type level). */
export interface GateToken {
  readonly scope: GateScope;
  readonly [GATE_BRAND]: true;
}

export interface GateDeps {
  /** Wall clock (ms). */
  now(): number;
  /** Number in [0, 1); seeded in tests. */
  random(): number;
}

interface TokenInfo {
  gate: ParentGate;
  generation: number;
  scope: GateScope;
  until: number;
  used: boolean;
}

const TOKENS = new WeakMap<GateToken, TokenInfo>();

function pick(random: () => number, [lo, hi]: readonly [number, number]): number {
  const r = random();
  const x = Number.isFinite(r) ? Math.min(Math.max(r, 0), 0.999999) : 0;
  return lo + Math.floor(x * (hi - lo + 1));
}

export class ParentGate {
  private st: GateState = { kind: "closed" };
  private generation = 0;
  private last: GateQuestion | null = null;
  /** Local diagnostics counter only (docs/25 §3.5-4); the answer is never recorded anywhere. */
  attempts = 0;

  constructor(private readonly deps: GateDeps) {}

  state(): GateState {
    const now = this.deps.now();
    if ((this.st.kind === "cooldown" || this.st.kind === "open") && now >= this.st.until) this.st = { kind: "closed" };
    return this.st;
  }

  /** The gate was tapped: a new question (null while the cooldown runs). */
  ask(scope: GateScope): GateQuestion | null {
    if (this.state().kind === "cooldown") return null;
    const question = this.newQuestion();
    this.st = { kind: "asking", scope, question, wrong: 0 };
    return question;
  }

  /** Answer from the digit keypad. */
  answer(input: string): GateAnswer {
    const st = this.state();
    if (st.kind === "cooldown") return { kind: "cooldown", until: st.until };
    if (st.kind !== "asking") return { kind: "not_asking" };
    this.attempts++;
    const digits = /^[0-9]{1,3}$/.test(input) ? Number(input) : -1;
    if (digits === st.question.a * st.question.b) {
      const now = this.deps.now();
      const until = now + GATE_RULES.tokenTtlMs;
      this.st = { kind: "open", scope: st.scope, until };
      const token = Object.freeze({ scope: st.scope }) as GateToken;
      TOKENS.set(token, { gate: this, generation: this.generation, scope: st.scope, until, used: false });
      return { kind: "pass", token };
    }
    const wrong = st.wrong + 1;
    if (wrong >= GATE_RULES.maxWrong) {
      const until = this.deps.now() + GATE_RULES.cooldownMs;
      this.st = { kind: "cooldown", until };
      return { kind: "cooldown", until };
    }
    const question = this.newQuestion();
    this.st = { kind: "asking", scope: st.scope, question, wrong };
    return { kind: "retry", question, wrong };
  }

  /** Leaving the parent area, going to background: the gate closes and all tokens are dropped. The cooldown continues. */
  close(): void {
    this.generation++;
    if (this.state().kind !== "cooldown") this.st = { kind: "closed" };
  }

  /** @internal for token checks. */
  isLive(info: TokenInfo): boolean {
    return info.generation === this.generation && this.deps.now() < info.until;
  }

  private newQuestion(): GateQuestion {
    // The same question never comes twice in a row (docs/42 §3.3 "the same question cannot be retried").
    for (let i = 0; i < 8; i++) {
      const a = pick(this.deps.random, GATE_RULES.factorA);
      const b = pick(this.deps.random, GATE_RULES.factorB);
      if (!this.last || this.last.a !== a || this.last.b !== b) return (this.last = { messageKey: "parent_gate.question.multiply", a, b });
    }
    const a = this.last!.a === GATE_RULES.factorA[1] ? GATE_RULES.factorA[0] : this.last!.a + 1;
    return (this.last = { messageKey: "parent_gate.question.multiply", a, b: this.last!.b });
  }
}

/** Whether the token is still valid (without consuming it). If `scopes` is given, its scope must be one of them. */
export function isGateTokenValid(token: GateToken, ...scopes: GateScope[]): boolean {
  const info = TOKENS.get(token);
  if (!info || info.used || !info.gate.isLive(info)) return false;
  return scopes.length === 0 || scopes.includes(info.scope);
}

/** Use the token: the `purchase` scope is single-use, so a second call returns false. */
export function redeemGateToken(token: GateToken, scope: GateScope): boolean {
  const info = TOKENS.get(token);
  if (!info || !isGateTokenValid(token, scope)) return false;
  if (scope === "purchase") info.used = true;
  return true;
}
