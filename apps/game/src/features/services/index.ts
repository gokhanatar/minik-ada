import { sampleToMinik } from "@minik/core";
import { SAVE_VERSION } from "@minik/schema";
import { createLocalServices, type LocalServicesDeps, type Services } from "../../../../../packages/services/src/index";
import manifest from "../../../../../packages/content/dist/manifest.json";
import flagsJson from "../../../flags.json";
import { registerFeature } from "../../app/context";

/**
 * Service registry (docs/46 §3.8, plan §7.10): all Local/Null via `createLocalServices`; in 1.5
 * only this registry changes. The World feature gets services via `getServices()` (bootstrap is
 * left untouched). Flags are in `apps/game/flags.json`; an unknown flag is off.
 */

const SAMPLE_SOURCES = import.meta.glob("../../../../../packages/content/islands/*.json", { eager: true, import: "default" });
const PACKS = import.meta.glob("../../../../../packages/content/dist/*.pack.json", { query: "?raw", import: "default" });

export const FLAGS: Readonly<Record<string, boolean>> = flagsJson;

let current: Services | null = null;
let localDeps: LocalServicesDeps | null = null;

export function getServices(): Services | null {
  return current;
}

/** Inputs of the local services (the online layer builds the Firebase registry with the same inputs, docs/40 §3.1). */
export function getLocalDeps(): LocalServicesDeps | null {
  return localDeps;
}

/**
 * Replaces the service registry (single composition seam, plan §7.10). Called only by `features/online`;
 * never called in the 1.0 build.
 */
export function replaceServices(next: Services): void {
  current = next;
  (window as unknown as Record<string, unknown>)["__minikServices"] = current;
}

/** Whether a flag is on (unknown flag = off). */
export function flagOn(name: string): boolean {
  return (current?.content.flags() ?? FLAGS)[name] === true;
}

registerFeature({
  id: "services",
  mount(ctx) {
    const samples: { id: string; bytes: Uint8Array }[] = [];
    for (const raw of Object.values(SAMPLE_SOURCES)) {
      const m = sampleToMinik(raw, { contentVersion: ctx.content.contentVersion, saveVersion: SAVE_VERSION });
      if (m.ok) samples.push({ id: m.id, bytes: m.bytes });
    }
    const root = ctx.store.getRoot();
    localDeps = {
      playerId: root.meta.playerId,
      deviceId: root.meta.deviceId,
      locale: ctx.i18n.lang,
      content: ctx.content,
      contentVersion: ctx.content.contentVersion,
      manifest: manifest as unknown as Parameters<typeof createLocalServices>[0]["manifest"],
      readPack: async (name) => {
        const load = PACKS[`../../../../../packages/content/dist/${name}.pack.json`];
        return load ? new TextEncoder().encode((await load()) as string) : null;
      },
      samples,
      storage: ctx.services.storage,
      analyticsEnabled: false,
      flags: FLAGS,
    };
    current = createLocalServices(localDeps);
    (window as unknown as Record<string, unknown>)["__minikServices"] = current;
  },
  dispose() {
    current = null;
    localDeps = null;
  },
});
