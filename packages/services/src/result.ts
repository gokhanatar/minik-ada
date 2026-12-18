/**
 * Shared types of the service contract (docs/29 §3.5, docs/40 §3.3, docs/46 §3.8).
 * Every remote method returns `Promise<ServiceResult<T>>`, never throws and never hangs.
 * `unavailable` is not an error but the normal 1.0 response (same meaning as `unsupported` in docs/46;
 * the code set follows the more detailed list in docs/29 and docs/40).
 */

export type ServiceErrorCode =
  | "unavailable"
  | "offline"
  | "timeout"
  | "denied"
  | "invalid"
  | "conflict"
  | "rate_limited"
  | "not_found"
  | "consent_required"
  | "internal";

export interface ServiceError {
  code: ServiceErrorCode;
  retryable: boolean;
  detail?: string;
}

export type ServiceResult<T> = { ok: true; value: T } | { ok: false; error: ServiceError };

export type Unsubscribe = () => void;

export const sOk = <T>(value: T): ServiceResult<T> => ({ ok: true, value });

export const sErr = (code: ServiceErrorCode, detail?: string, retryable = false): ServiceResult<never> => ({
  ok: false,
  error: detail === undefined ? { code, retryable } : { code, retryable, detail },
});

/** Immediately resolved response of local implementations (OFF-C03: <= 50 ms; no network, no timers). */
export const now = <T>(r: ServiceResult<T>): Promise<ServiceResult<T>> => Promise.resolve(r);

export const UNAVAILABLE: ServiceResult<never> = { ok: false, error: { code: "unavailable", retryable: false } };

/** Subscriber list; local implementations mostly never emit. */
export class Listeners<T> {
  private readonly set = new Set<(v: T) => void>();

  add(fn: (v: T) => void): Unsubscribe {
    this.set.add(fn);
    return () => {
      this.set.delete(fn);
    };
  }

  emit(v: T): void {
    for (const fn of [...this.set]) {
      try {
        fn(v);
      } catch {
        // A listener error never takes the service down.
      }
    }
  }

  get size(): number {
    return this.set.size;
  }
}
