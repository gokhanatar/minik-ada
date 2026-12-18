import { isGateTokenValid, type GateToken } from "./parent-gate";

/**
 * Sharing (docs/30 §3.2): single exit gate `ShareGateway` -> parent gate -> system share sheet.
 * No social network SDK (K12); 1.0 has no link/URL and the share text is empty. No network request
 * is made: the Web Share API and the native share sheet belong to the operating system.
 */

export type ShareOutcome = "completed" | "dismissed" | "unknown";
export type ShareErrorCode = "gate_required" | "unavailable" | "denied" | "internal";
export type ShareResult<T> = { ok: true; value: T } | { ok: false; code: ShareErrorCode };

export interface ShareImageInput {
  /** Encoded image (no metadata; a JPEG/PNG freshly produced from the canvas). */
  data: Blob;
  mime: "image/png" | "image/jpeg";
  /** Neutral file name: `minik-ada-kart-0001.png` (no island name/nickname). */
  fileName: string;
}

/** Plain text file (diagnostics dump): manual export from the parent area; never goes anywhere on its own. */
export interface ShareTextFileInput {
  text: string;
  /** Neutral file name: `minik-tanilama-0001.txt`. */
  fileName: string;
}

export interface Share {
  canShare(kind: "image" | "file" | "text"): boolean;
  shareImage(input: ShareImageInput): Promise<ShareResult<ShareOutcome>>;
  shareTextFile(input: ShareTextFileInput): Promise<ShareResult<ShareOutcome>>;
}

/** Neutral diagnostics file name. */
export function diagFileName(n: number): string {
  return `minik-tanilama-${String(Math.max(0, Math.floor(n)) % 10000).padStart(4, "0")}.txt`;
}

/** Neutral file name (docs/30 §3.2 rule 7). */
export function neutralFileName(kind: "kart" | "foto", n: number, mime: ShareImageInput["mime"]): string {
  const ext = mime === "image/png" ? "png" : "jpg";
  return `minik-ada-${kind}-${String(Math.max(0, Math.floor(n)) % 10000).padStart(4, "0")}.${ext}`;
}

interface WebShareNavigator {
  share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>;
  canShare?: (data: { files?: File[] }) => boolean;
}

/**
 * Web: uses `navigator.share` if it supports file sharing; otherwise `unavailable`
 * (no download fallback). Cancel (`AbortError`) is not an error: `dismissed`.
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

/** Test/development fake: records calls, performs no real share. */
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
 * Parent gate check (SHR-C01): `Share` methods are never called unless the gate has been passed with
 * the `share` scope. A token passed within the last 5 min is reused (docs/30 §3.2 flow).
 */
export class ShareGateway {
  private token: GateToken | null = null;

  constructor(private readonly share: Share) {}

  /** Gate token (only `ParentGate.answer` creates it on a correct answer). */
  grant(token: GateToken): void {
    if (isGateTokenValid(token, "share")) this.token = token;
  }

  /** Whether the gate is needed (no token, or its time/session has expired). */
  needsGate(): boolean {
    if (this.token && isGateTokenValid(this.token, "share")) return false;
    this.token = null;
    return true;
  }

  canShare(): boolean {
    return this.share.canShare("image");
  }

  /** Whether sharing a text file (diagnostics dump) is possible. */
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
