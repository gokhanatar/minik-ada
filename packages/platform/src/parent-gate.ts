/**
 * Ebeveyn kapısı (tek tanım docs/42 §3.3; akış docs/25 §3.5). Saf ve belirleyici: saat ve rastgelelik
 * dışarıdan verilir. Soru yazıyla verilen bir çarpmadır (ilk çarpan 11-19, ikinci 3-9); sayı
 * sözcükleri dil paketinden gelir (K17), bu yüzden burada yalnızca sayılar ve ICU anahtarı üretilir.
 * Okuma ve çarpım bilmeyen 4 yaşındaki çocuk soruyu anlayamaz; rakam tuş takımında hazır seçenek
 * olmadığından rastgele tuşlamayla geçme olasılığı denemede binde birin altındadır, 3 yanlıştan
 * sonra kapı 30 sn kapanır (güvenlik gecikmesi; oyun zamanlayıcısı değildir, K15 dışı).
 *
 * Kapı belirteci (`GateToken`) yalnızca bellekte yaşar; kayda/günlüğe yazılmaz. `purchase` kapsamı
 * tek kullanımlıktır (her satın alma yeni kapı ister); diğer kapsamlar ömrü boyunca geçerlidir.
 * Kapı kapanınca (ebeveyn alanından çıkış, arka plana geçiş) bütün belirteçler düşer.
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

/** UI soruyu `messageKey` ile, sayıları dil paketindeki sözcüklerle yazar (rakam gösterilmez). */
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
/** Opak belirteç: yalnızca `ParentGate.answer` doğru yanıtta üretir (tip düzeyinde zorunlu). */
export interface GateToken {
  readonly scope: GateScope;
  readonly [GATE_BRAND]: true;
}

export interface GateDeps {
  /** Duvar saati (ms). */
  now(): number;
  /** [0, 1) aralığında sayı; testte tohumlu. */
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
  /** Yalnızca yerel tanılama sayacı (docs/25 §3.5-4); yanıt hiçbir yere kaydedilmez. */
  attempts = 0;

  constructor(private readonly deps: GateDeps) {}

  state(): GateState {
    const now = this.deps.now();
    if ((this.st.kind === "cooldown" || this.st.kind === "open") && now >= this.st.until) this.st = { kind: "closed" };
    return this.st;
  }

  /** Kapıya dokunuldu: yeni soru (bekleme sürerken null). */
  ask(scope: GateScope): GateQuestion | null {
    if (this.state().kind === "cooldown") return null;
    const question = this.newQuestion();
    this.st = { kind: "asking", scope, question, wrong: 0 };
    return question;
  }

  /** Rakam tuş takımından gelen yanıt. */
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

  /** Ebeveyn alanından çıkış, arka plana geçiş: kapı kapanır, bütün belirteçler düşer. Bekleme sürer. */
  close(): void {
    this.generation++;
    if (this.state().kind !== "cooldown") this.st = { kind: "closed" };
  }

  /** @internal belirteç denetimi için. */
  isLive(info: TokenInfo): boolean {
    return info.generation === this.generation && this.deps.now() < info.until;
  }

  private newQuestion(): GateQuestion {
    // Aynı soru art arda gelmez (docs/42 §3.3 "aynı soru yeniden denenemez").
    for (let i = 0; i < 8; i++) {
      const a = pick(this.deps.random, GATE_RULES.factorA);
      const b = pick(this.deps.random, GATE_RULES.factorB);
      if (!this.last || this.last.a !== a || this.last.b !== b) return (this.last = { messageKey: "parent_gate.question.multiply", a, b });
    }
    const a = this.last!.a === GATE_RULES.factorA[1] ? GATE_RULES.factorA[0] : this.last!.a + 1;
    return (this.last = { messageKey: "parent_gate.question.multiply", a, b: this.last!.b });
  }
}

/** Belirteç hâlâ geçerli mi (tüketmeden). `scopes` verilirse kapsamı bunlardan biri olmalı. */
export function isGateTokenValid(token: GateToken, ...scopes: GateScope[]): boolean {
  const info = TOKENS.get(token);
  if (!info || info.used || !info.gate.isLive(info)) return false;
  return scopes.length === 0 || scopes.includes(info.scope);
}

/** Belirteci kullan: `purchase` kapsamı tek kullanımlıktır, ikinci çağrı false döner. */
export function redeemGateToken(token: GateToken, scope: GateScope): boolean {
  const info = TOKENS.get(token);
  if (!info || !isGateTokenValid(token, scope)) return false;
  if (scope === "purchase") info.used = true;
  return true;
}
