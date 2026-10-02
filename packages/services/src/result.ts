/**
 * Servis sözleşmesinin ortak tipleri (docs/29 §3.5, docs/40 §3.3, docs/46 §3.8).
 * Her uzak yöntem `Promise<ServiceResult<T>>` döner, istisna fırlatmaz, asla askıda kalmaz.
 * `unavailable` hata değil normal 1.0 yanıtıdır (docs/46'daki `unsupported` ile aynı anlam;
 * kod kümesi docs/29 ve docs/40'taki daha ayrıntılı listeyi izler).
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

/** Yerel uygulamaların hemen çözülen yanıtı (OFF-C03: <= 50 ms; ağ yok, zamanlayıcı yok). */
export const now = <T>(r: ServiceResult<T>): Promise<ServiceResult<T>> => Promise.resolve(r);

export const UNAVAILABLE: ServiceResult<never> = { ok: false, error: { code: "unavailable", retryable: false } };

/** Abonelik listesi; yerel uygulamalar çoğunlukla hiç yaymaz. */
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
        // Dinleyici hatası servisi düşürmez.
      }
    }
  }

  get size(): number {
    return this.set.size;
  }
}
