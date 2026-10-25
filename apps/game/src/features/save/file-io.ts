import { MINIK_EXT, MINIK_LIMITS, MINIK_MIME } from "@minik/core";
import { NativeShare, type ShareImageInput } from "@minik/platform";

/**
 * `.minik` dosyası giriş/çıkışı (docs/41 §3.4): yerelde sistem paylaşım sayfası (Dosyalar/Drive/
 * e-posta), web'de dosya paylaşımı destekleniyorsa paylaşım sayfası, yoksa indirme. Ağ isteği yok.
 * Ebeveyn kapısı panelde (`import_export`) geçilmiş olmalıdır.
 */

export type SaveOutcome = "shared" | "saved" | "cancelled" | "failed";

interface ShareNav {
  share?: (d: { files?: File[] }) => Promise<void>;
  canShare?: (d: { files?: File[] }) => boolean;
}

// İndirme bağlantısı bir sonraki dışa aktarmada serbest bırakılır (zamanlayıcı yok).
let lastUrl: string | null = null;

export async function saveMinikFile(bytes: Uint8Array, fileName: string, mime: string = MINIK_MIME): Promise<SaveOutcome> {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const native = new NativeShare();
  if (native.canShare("file")) {
    // Yerel paylaşım eklentisi türden bağımsız dosya yazar; arayüz yalnızca görsel türü adlandırır.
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
 * Dosya seçici: dokunuş işleyicisinin içinden (eşzamanlı) çağrılmalıdır; tarayıcı ve WebView
 * seçiciyi yalnızca kullanıcı jestinde açar. İptal `cancel` olayıyla gelir; olay vermeyen eski
 * motorda yeni seçim ya da `cancelPick` (panel kapandı) bekleyeni iptal eder.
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
