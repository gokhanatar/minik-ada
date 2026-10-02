import type { Result } from "../shared/result";

/**
 * Port arayüzleri (docs/46 §3.8). core yalnızca tanımlar; uygulamalar platform/services/testkit'te.
 * Yöntemler istisna fırlatmaz, `Result` döner.
 */

export type StorageErrorCode = "not_found" | "no_space" | "io" | "unsupported";
export interface StorageError {
  code: StorageErrorCode;
  detail?: string;
}
export type StorageResult<T> = Promise<Result<T, StorageError>>;

export interface FileStat {
  size: number;
}

/** Yerel dosya katmanı (docs/39 §3.4). Yollar `/` ayraçlı, köke göre görelidir. */
export interface Storage {
  /** Dosyayı baştan yazar; `sync` true ise dönmeden önce kalıcı diske indirilir (fsync). */
  write(path: string, bytes: Uint8Array, sync: boolean): StorageResult<void>;
  /** Sona ekler; dosya yoksa oluşturur. */
  append(path: string, bytes: Uint8Array, sync: boolean): StorageResult<void>;
  read(path: string): StorageResult<Uint8Array>;
  /** Aynı dizin içinde atomik yeniden adlandırma; hedef varsa üzerine yazar. */
  rename(from: string, to: string): StorageResult<void>;
  remove(path: string): StorageResult<void>;
  /** Dizindeki dosya adları (yalnızca ad, yol değil). Dizin yoksa boş liste. */
  list(dir: string): StorageResult<string[]>;
  stat(path: string): StorageResult<FileStat>;
  /** Dizin girdilerini kalıcı hale getirir (yeniden adlandırmadan sonra). */
  syncDir(dir: string): StorageResult<void>;
  freeSpace(): StorageResult<number>;
}

/** Tanılama günlüğü (serbest metin ve kişisel veri içermez, docs/39 §4). */
export interface Log {
  event(sys: string, ev: string, data?: Record<string, string | number | boolean>): void;
}

export const nullLog: Log = { event() {} };

/** Gerçek saat yalnızca bilgi amaçlı alanlar için (yedek adı, writtenAt). */
export interface WallClock {
  nowMs(): number;
}

/** İçerik sorgusu (docs/46 §3.3 Ctx.content). ContentDb yapısal olarak uyar; core content paketini içe aktarmaz. */
export interface ContentLookup {
  get<T = Record<string, unknown>>(id: string): T | undefined;
  rule<T = unknown>(name: string): T | undefined;
  /** Önekli kimlikler, sıralı (ContentDb verir; görev tepkisi tüm `qst.*` tanımlarını tarar). */
  withPrefix?(prefix: string): string[];
}

export const emptyContent: ContentLookup = { get: () => undefined, rule: () => undefined };
