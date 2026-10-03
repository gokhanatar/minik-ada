import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page, TestInfo } from "@playwright/test";
import { hideDebugPanel, waitFrames } from "./game";

/**
 * Ekran görüntüsü yardımcıları (docs/64 O-12; mağaza görselleri ve taşma kanıtı).
 * Çıktı: `apps/game/e2e-results/screens/<grup>/<ad>.png` (sürüm kontrolüne girmez).
 */
export const RESULTS = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "e2e-results");

export interface SnapOptions {
  /** Alt klasör (ör. dil veya görünüm). */
  group?: string;
  /** Geliştirici panelini gizle (varsayılan açık). */
  clean?: boolean;
  /** Teste ek olarak bağla. */
  info?: TestInfo;
}

export async function snap(page: Page, name: string, o: SnapOptions = {}): Promise<string> {
  if (o.clean !== false) await hideDebugPanel(page);
  await waitFrames(page, 3);
  const file = join(RESULTS, "screens", o.group ?? "default", `${safe(name)}.png`);
  mkdirSync(dirname(file), { recursive: true });
  const buf = await page.screenshot({ path: file, animations: "disabled" });
  if (o.info) await o.info.attach(name, { body: buf, contentType: "image/png" });
  return file;
}

/** JSON rapor yazar (`e2e-results/<ad>.json`) ve yolunu döndürür. */
export function writeReport(name: string, data: unknown): string {
  const file = join(RESULTS, `${safe(name)}.json`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
  return file;
}

function safe(s: string): string {
  return s.replace(/[^a-zA-Z0-9._-]+/g, "_");
}
