import { fail, ok, type Res } from "../ports";
import type { AppStoreVerifier, PlayVerifier, Store, StoreTxState, VerifiedPurchase, Verifiers } from "../pure/purchase";
import { decodeJws } from "./apple";

/**
 * YALNIZCA EMULATOR: gercek magaza cagrisi yapmayan dogrulayicilar (sozlesme testi, `pnpm --filter @minik/server test:contract`).
 * Gercek App Store/Play dogrulamasi ag ve Apple/Google anahtari ister; emulatorde bunlar yoktur. Bu dogrulayicilar
 * ayni `AppStoreVerifier`/`PlayVerifier` arayuzunu uygular, bu yuzden teslim, idempotency, iade ve hata siniflari
 * uretimle AYNI kod yolundan gecer. Yalnizca "magazanin ne dedigi" betiklenir.
 *
 * Kanit bicimi (testkit `contract/fake-store.ts` ile aynidir):
 *  - appstore: `base64url({"alg":"none"}).base64url({txId,productId,state,fault?}).fake`
 *  - play:     `{"productId","token":"fake:<state>:<txId>[:unavailable]"}`
 *
 * KORUMA: `fakeStoreAllowed` yalnizca Functions emulatorunde, `demo-` proje kimligiyle ve acik bayrakla acilir.
 */

/** Gercek bir projede asla acilmaz: emulator + `demo-*` proje + `MINIK_EMULATOR_FAKE_STORE=1`. */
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
