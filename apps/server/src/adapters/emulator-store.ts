import { fail, ok, type Res } from "../ports";
import type { AppStoreVerifier, PlayVerifier, Store, StoreTxState, VerifiedPurchase, Verifiers } from "../pure/purchase";
import { decodeJws } from "./apple";

/**
 * EMULATOR ONLY: verifiers that make no real store calls (contract test, `pnpm --filter @minik/server test:contract`).
 * Real App Store/Play verification needs the network and Apple/Google keys; the emulator has neither. These verifiers
 * implement the same `AppStoreVerifier`/`PlayVerifier` interface, so delivery, idempotency, refunds and error classes
 * go through EXACTLY the same code path as production. Only "what the store says" is scripted.
 *
 * Proof format (same as testkit `contract/fake-store.ts`):
 *  - appstore: `base64url({"alg":"none"}).base64url({txId,productId,state,fault?}).fake`
 *  - play:     `{"productId","token":"fake:<state>:<txId>[:unavailable]"}`
 *
 * GUARD: `fakeStoreAllowed` is enabled only in the Functions emulator, with a `demo-` project ID and an explicit flag.
 */

/** Never enabled in a real project: emulator + `demo-*` project + `MINIK_EMULATOR_FAKE_STORE=1`. */
export function fakeStoreAllowed(env: NodeJS.ProcessEnv): boolean {
  return env["FUNCTIONS_EMULATOR"] === "true" && /^demo-/.test(env["GCLOUD_PROJECT"] ?? "") && env["MINIK_EMULATOR_FAKE_STORE"] === "1";
}

const STATES = ["purchased", "pending", "refunded", "revoked"] as const;
const asState = (x: unknown): StoreTxState | null => (typeof x === "string" && (STATES as readonly string[]).includes(x) ? (x as StoreTxState) : null);

function build(store: Store, txId: string, productId: string, state: StoreTxState, needsAck: boolean): VerifiedPurchase {
  return { store, txId, productId, purchasedAtMs: 1, state, needsAck, environment: "sandbox" };
}

export class EmulatorAppStore implements AppStoreVerifier {
  async verifySignedTransaction(jws: string): Promise<Res<VerifiedPurchase>> {
    const d = decodeJws(jws);
    if (!d) return fail("bad_jws");
    const { txId, productId, state, fault } = d.payload as { txId?: unknown; productId?: unknown; state?: unknown; fault?: unknown };
    const st = asState(state);
    if (typeof txId !== "string" || typeof productId !== "string" || !st) return fail("bad_payload");
    if (fault === "unavailable") return fail("store_unavailable", "503");
    return ok(build("appstore", txId, productId, st, false));
  }
}

export class EmulatorPlay implements PlayVerifier {
  async verifyProduct(productId: string, purchaseToken: string): Promise<Res<VerifiedPurchase>> {
    const [prefix, state, txId, fault] = purchaseToken.split(":");
    const st = asState(state);
    if (prefix !== "fake" || !st || !txId) return fail("tx_not_found");
    if (fault === "unavailable") return fail("store_unavailable", "503");
    return ok(build("play", txId, productId, st, true));
  }
  async acknowledge(): Promise<Res<void>> {
    return ok(undefined);
  }
}

export function emulatorVerifiers(): Verifiers {
  return { appstore: new EmulatorAppStore(), play: new EmulatorPlay() };
}
