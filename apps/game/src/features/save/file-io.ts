import { MINIK_EXT, MINIK_LIMITS, MINIK_MIME } from "@minik/core";
import { NativeShare, type ShareImageInput } from "@minik/platform";

/**
 * `.minik` file input/output (docs/41 §3.4): natively the system share sheet (Files/Drive/
 * email); on the web the share sheet if file sharing is supported, otherwise a download. No network requests.
 * The parent gate (`import_export`) must have been passed in the panel.
 */

export type SaveOutcome = "shared" | "saved" | "cancelled" | "failed";

interface ShareNav {
  share?: (d: { files?: File[] }) => Promise<void>;
  canShare?: (d: { files?: File[] }) => boolean;
}

// The download link is released on the next export (no timers).
let lastUrl: string | null = null;

export async function saveMinikFile(bytes: Uint8Array, fileName: string, mime: string = MINIK_MIME): Promise<SaveOutcome> {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const native = new NativeShare();
  if (native.canShare("file")) {
    // The native share plugin writes the file regardless of type; the interface only names the visual type.
    const r = await native.shareImage({ data: blob, mime: mime as ShareImageInput["mime"], fileName });
    if (r.ok) return r.value === "dismissed" ? "cancelled" : "shared";
  }
  const nav = navigator as Navigator & ShareNav;
  if (typeof File !== "undefined" && typeof nav.share === "function" && typeof nav.canShare === "function") {
    const file = new File([blob], fileName, { type: mime });
    if (nav.canShare({ files: [file] })) {
      try {
        await nav.share({ files: [file] });
        return "shared";
      } catch (e) {
        if ((e as { name?: string })?.name === "AbortError") return "cancelled";
      }
    }
  }
  try {
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    const url = (lastUrl = URL.createObjectURL(blob));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    return "saved";
  } catch {
    return "failed";
  }
}

export type PickResult = { ok: true; bytes: Uint8Array } | { ok: false; reason: "cancelled" | "too_large" | "read_failed" };

/**
 * File picker: must be called (synchronously) from within the tap handler; browsers and WebViews
 * open the picker only on a user gesture. Cancellation arrives as a `cancel` event; on older engines that do not
 * fire it, a new pick or `cancelPick` (panel closed) cancels the pending one.
 */
let pending: ((r: PickResult) => void) | null = null;

export function cancelPick(): void {
  pending?.({ ok: false, reason: "cancelled" });
}

export function pickMinikFile(): Promise<PickResult> {
  cancelPick();
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = `${MINIK_EXT},${MINIK_MIME},application/octet-stream`;
    input.style.display = "none";
    document.body.appendChild(input);
    const done = (r: PickResult) => {
      if (pending !== done) return;
      pending = null;
      input.remove();
      resolve(r);
    };
    pending = done;
    input.addEventListener("cancel", () => done({ ok: false, reason: "cancelled" }));
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return done({ ok: false, reason: "cancelled" });
      if (file.size > MINIK_LIMITS.fileMax) return done({ ok: false, reason: "too_large" });
      file.arrayBuffer().then(
        (buf) => done({ ok: true, bytes: new Uint8Array(buf) }),
        () => done({ ok: false, reason: "read_failed" }),
      );
    });
    input.click();
  });
}
