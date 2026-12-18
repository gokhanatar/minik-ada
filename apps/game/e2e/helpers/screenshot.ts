import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page, TestInfo } from "@playwright/test";
import { hideDebugPanel, waitFrames } from "./game";

/**
 * Screenshot helpers (docs/64 O-12; store images and overflow evidence).
 * Output: `apps/game/e2e-results/screens/<group>/<name>.png` (not under version control).
 */
export const RESULTS = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "e2e-results");

export interface SnapOptions {
  /** Subfolder (e.g. locale or view). */
  group?: string;
  /** Hide the developer panel (on by default). */
  clean?: boolean;
  /** Also attach to the test. */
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

/** Writes a JSON report (`e2e-results/<name>.json`) and returns its path. */
export function writeReport(name: string, data: unknown): string {
  const file = join(RESULTS, `${safe(name)}.json`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
  return file;
}

function safe(s: string): string {
  return s.replace(/[^a-zA-Z0-9._-]+/g, "_");
}
