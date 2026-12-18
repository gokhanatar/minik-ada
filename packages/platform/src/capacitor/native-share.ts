import { Capacitor, registerPlugin } from "@capacitor/core";
import type { Share, ShareImageInput, ShareOutcome, ShareResult, ShareTextFileInput } from "../share";

/**
 * Native share sheet (docs/30 §3.2): the image is written to a temporary (cache) directory, the
 * system share sheet opens, and the file is deleted on return. The plugins are the native side of
 * the stock `@capacitor/share` and `@capacitor/filesystem` (the JS bridge is registered by name);
 * `canShare` returns false until the native packages are added to the app.
 */

interface SharePlugin {
  share(o: { files?: string[]; title?: string; text?: string; dialogTitle?: string }): Promise<{ activityType?: string }>;
  canShare(): Promise<{ value: boolean }>;
}

interface FilesystemPlugin {
  writeFile(o: { path: string; data: string; directory: "CACHE" }): Promise<{ uri: string }>;
  deleteFile(o: { path: string; directory: "CACHE" }): Promise<void>;
}

const share = registerPlugin<SharePlugin>("Share");
const fs = registerPlugin<FilesystemPlugin>("Filesystem");

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}

export class NativeShare implements Share {
  canShare(kind: "image" | "file" | "text"): boolean {
    if (!Capacitor.isPluginAvailable("Share")) return false;
    return kind === "text" || Capacitor.isPluginAvailable("Filesystem");
  }

  shareImage(input: ShareImageInput): Promise<ShareResult<ShareOutcome>> {
    return this.shareFile(input.fileName, async () => toBase64(input.data));
  }

  shareTextFile(input: ShareTextFileInput): Promise<ShareResult<ShareOutcome>> {
    return this.shareFile(input.fileName, async () => toBase64(new Blob([input.text], { type: "text/plain" })));
  }

  private async shareFile(fileName: string, data: () => Promise<string>): Promise<ShareResult<ShareOutcome>> {
    if (!this.canShare("file")) return { ok: false, code: "unavailable" };
    const path = `share/${fileName}`;
    let written = false;
    try {
      const { uri } = await fs.writeFile({ path, data: await data(), directory: "CACHE" });
      written = true;
      const r = await share.share({ files: [uri] });
      // The chosen target is not reliably reported and is not stored (docs/30 §3.2 rule 3).
      return { ok: true, value: r.activityType ? "completed" : "unknown" };
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? e).toLowerCase();
      if (msg.includes("cancel")) return { ok: true, value: "dismissed" };
      if (msg.includes("denied") || msg.includes("permission")) return { ok: false, code: "denied" };
      return { ok: false, code: "internal" };
    } finally {
      if (written) await fs.deleteFile({ path, directory: "CACHE" }).catch(() => undefined);
    }
  }
}
