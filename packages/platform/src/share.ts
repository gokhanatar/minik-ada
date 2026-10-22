import { isGateTokenValid, type GateToken } from "./parent-gate";

/**
 * Paylaşım (docs/30 §3.2): tek çıkış kapısı `ShareGateway` -> ebeveyn kapısı -> sistem paylaşım
 * sayfası. Sosyal ağ SDK'si yok (K12); 1.0'da bağlantı/URL yok, paylaşım metni boş. Ağ isteği
 * yapılmaz: Web Share API ve yerel paylaşım sayfası işletim sisteminindir.
 */

export type ShareOutcome = "completed" | "dismissed" | "unknown";
export type ShareErrorCode = "gate_required" | "unavailable" | "denied" | "internal";
export type ShareResult<T> = { ok: true; value: T } | { ok: false; code: ShareErrorCode };

export interface ShareImageInput {
  /** Kodlanmış görsel (üst verisiz; tuvalden yeni üretilmiş JPEG/PNG). */
  data: Blob;
  mime: "image/png" | "image/jpeg";
  /** Nötr dosya adı: `minik-ada-kart-0001.png` (ada adı/takma ad girmez). */
  fileName: string;
}

/** Düz metin dosyası (tanılama dökümü): ebeveyn alanından elle dışa aktarma; kendiliğinden hiçbir yere gitmez. */
export interface ShareTextFileInput {
  text: string;
  /** Nötr dosya adı: `minik-tanilama-0001.txt`. */
  fileName: string;
}

export interface Share {
  canShare(kind: "image" | "file" | "text"): boolean;
  shareImage(input: ShareImageInput): Promise<ShareResult<ShareOutcome>>;
  shareTextFile(input: ShareTextFileInput): Promise<ShareResult<ShareOutcome>>;
}

/** Nötr tanılama dosya adı. */
export function diagFileName(n: number): string {
  return `minik-tanilama-${String(Math.max(0, Math.floor(n)) % 10000).padStart(4, "0")}.txt`;
}

/** Nötr dosya adı (docs/30 §3.2 kural 7). */
export function neutralFileName(kind: "kart" | "foto", n: number, mime: ShareImageInput["mime"]): string {
  const ext = mime === "image/png" ? "png" : "jpg";
  return `minik-ada-${kind}-${String(Math.max(0, Math.floor(n)) % 10000).padStart(4, "0")}.${ext}`;
}

interface WebShareNavigator {
  share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>;
  canShare?: (data: { files?: File[] }) => boolean;
}

/**
 * Web: `navigator.share` dosya paylaşımını destekliyorsa onu kullanır; yoksa `unavailable`
 * (indirme yapılmaz). İptal (`AbortError`) hata değildir: `dismissed`.
 */
export class WebShare implements Share {
  constructor(private readonly nav: WebShareNavigator = (globalThis as { navigator?: WebShareNavigator }).navigator ?? {}) {}

  canShare(kind: "image" | "file" | "text"): boolean {
    if (typeof this.nav.share !== "function") return false;
    return kind === "text" || typeof this.nav.canShare === "function";
  }

  shareImage(input: ShareImageInput): Promise<ShareResult<ShareOutcome>> {
    return this.shareBlob(input.data, input.fileName, input.mime);
  }

  shareTextFile(input: ShareTextFileInput): Promise<ShareResult<ShareOutcome>> {
    return this.shareBlob(new Blob([input.text], { type: "text/plain" }), input.fileName, "text/plain");
  }

  private async shareBlob(data: Blob, fileName: string, mime: string): Promise<ShareResult<ShareOutcome>> {
    if (typeof this.nav.share !== "function" || typeof File === "undefined") return { ok: false, code: "unavailable" };
    const file = new File([data], fileName, { type: mime });
    if (this.nav.canShare && !this.nav.canShare({ files: [file] })) return { ok: false, code: "unavailable" };
    try {
      await this.nav.share({ files: [file] });
      return { ok: true, value: "completed" };
    } catch (e) {
      const name = (e as { name?: string })?.name;
      if (name === "AbortError") return { ok: true, value: "dismissed" };
      if (name === "NotAllowedError") return { ok: false, code: "denied" };
      return { ok: false, code: "internal" };
    }
  }
}

/** Test/geliştirme sahtesi: çağrıları kaydeder, gerçek paylaşım yapmaz. */
export class FakeShare implements Share {
  readonly calls: { fileName: string; mime: string; bytes: number }[] = [];
  readonly textCalls: { fileName: string; text: string }[] = [];
  constructor(private outcome: ShareResult<ShareOutcome> = { ok: true, value: "completed" }) {}

  setOutcome(o: ShareResult<ShareOutcome>): void {
    this.outcome = o;
  }

  canShare(): boolean {
    return true;
  }

  async shareImage(input: ShareImageInput): Promise<ShareResult<ShareOutcome>> {
    this.calls.push({ fileName: input.fileName, mime: input.mime, bytes: input.data.size });
    return this.outcome;
  }

  async shareTextFile(input: ShareTextFileInput): Promise<ShareResult<ShareOutcome>> {
    this.textCalls.push({ fileName: input.fileName, text: input.text });
    return this.outcome;
  }
}

/**
 * Ebeveyn kapısı denetimi (SHR-C01): kapı `share` kapsamında geçilmeden `Share` yöntemleri asla
 * çağrılmaz. Son 5 dk içinde geçilmiş belirteç yeniden kullanılır (docs/30 §3.2 akış).
 */
export class ShareGateway {
  private token: GateToken | null = null;

  constructor(private readonly share: Share) {}

  /** Kapı belirteci (yalnızca `ParentGate.answer` doğru yanıtta üretir). */
  grant(token: GateToken): void {
    if (isGateTokenValid(token, "share")) this.token = token;
  }

  /** Kapı gerekiyor mu (belirteç yok ya da süresi/oturumu geçmiş). */
  needsGate(): boolean {
    if (this.token && isGateTokenValid(this.token, "share")) return false;
    this.token = null;
    return true;
  }

  canShare(): boolean {
    return this.share.canShare("image");
  }

  /** Metin dosyası paylaşımı (tanılama dökümü) mümkün mü. */
  canShareFile(): boolean {
    return this.share.canShare("file");
  }

  async shareImage(input: ShareImageInput): Promise<ShareResult<ShareOutcome>> {
    if (this.needsGate()) return { ok: false, code: "gate_required" };
    try {
      return await this.share.shareImage(input);
    } catch {
      return { ok: false, code: "internal" };
    }
  }

  async shareTextFile(input: ShareTextFileInput): Promise<ShareResult<ShareOutcome>> {
    if (this.needsGate()) return { ok: false, code: "gate_required" };
    try {
      return await this.share.shareTextFile(input);
    } catch {
      return { ok: false, code: "internal" };
    }
  }
}
