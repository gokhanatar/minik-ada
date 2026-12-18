import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";

/** Informational measurements (docs/37 §3.15; not a gate). */
export function intlCapabilities(): Record<string, boolean> {
  const I = Intl as unknown as Record<string, unknown>;
  return {
    Segmenter: typeof I["Segmenter"] === "function",
    PluralRules: typeof I["PluralRules"] === "function",
    Collator: typeof I["Collator"] === "function",
    ListFormat: typeof I["ListFormat"] === "function",
    RelativeTimeFormat: typeof I["RelativeTimeFormat"] === "function",
    DisplayNames: typeof I["DisplayNames"] === "function",
    turkishUpper: "i".toLocaleUpperCase("tr") === "İ",
  };
}

/** Write a 1 MB temp file + rename (measurement of the docs/39 atomic write pattern). */
export async function atomicWriteProbe(): Promise<{ ms: number; ok: boolean; error?: string }> {
  const payload = "x".repeat(1024 * 1024);
  const t0 = performance.now();
  try {
    await Filesystem.writeFile({ path: "probe.tmp", data: payload, directory: Directory.Data, encoding: Encoding.UTF8 });
    await Filesystem.rename({ from: "probe.tmp", to: "probe.bin", directory: Directory.Data, toDirectory: Directory.Data });
    await Filesystem.deleteFile({ path: "probe.bin", directory: Directory.Data });
    return { ms: performance.now() - t0, ok: true };
  } catch (e) {
    return { ms: performance.now() - t0, ok: false, error: String(e) };
  }
}

export async function exportResults(json: unknown): Promise<string> {
  const text = JSON.stringify(json, null, 2);
  const name = `spike-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  if (Capacitor.isNativePlatform()) {
    const res = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Documents, encoding: Encoding.UTF8 });
    return res.uri;
  }
  const blob = new Blob([text], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
  return name;
}
