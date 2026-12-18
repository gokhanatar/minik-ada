import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BUILDING_ACTION_ROUTES, isDeferredAction, parseActionRoute } from "@minik/content";
import { loadRepoContent } from "@minik/testkit";
import { PANEL_RUNNERS } from "./actions";

describe("bina eylem tablosu", () => {
  const content = loadRepoContent();
  const keys = new Set<string>();
  for (const id of content.withPrefix("bld")) {
    const d = content.get<{ levels: { unlocks: { kind: string; key?: string }[] }[] }>(id)!;
    for (const l of d.levels) for (const u of l.unlocks) if (u.kind === "action" && u.key) keys.add(u.key);
  }

  it("her içerik eylem anahtarının işleyicisi ya da ertelemesi var", () => {
    expect(keys.size).toBeGreaterThan(100);
    for (const k of keys) expect(parseActionRoute(k), k).not.toBeNull();
  });

  it("tabloda içerikte olmayan anahtar yok", () => {
    for (const k of Object.keys(BUILDING_ACTION_ROUTES)) expect(keys.has(k), k).toBe(true);
  });

  it("zanaat ekranına giden eylemlerin binasında tarif var", () => {
    const stations = new Set(content.withPrefix("rcp").map((id) => content.get<{ station?: string }>(id)?.station));
    for (const id of content.withPrefix("bld")) {
      const d = content.get<{ levels: { unlocks: { kind: string; key?: string }[] }[] }>(id)!;
      for (const l of d.levels) for (const u of l.unlocks) if (u.kind === "action" && u.key && parseActionRoute(u.key)?.via === "view" && (parseActionRoute(u.key) as { target: string }).target === "craft") expect(stations.has(id), u.key).toBe(true);
    }
  });

  it("her panel hedefinin oyun karşılığı var", () => {
    for (const k of keys) {
      const r = parseActionRoute(k);
      if (r?.via === "panel") expect(typeof PANEL_RUNNERS[r.target], k).toBe("function");
    }
  });

  it("ertelenen her anahtar ADR'de anılır", () => {
    const adr = readFileSync(resolve(__dirname, "../../../../../docs/adr/0007-ip18-building-action-deferral.md"), "utf8");
    for (const k of keys) if (isDeferredAction(k)) expect(adr.includes(k), k).toBe(true);
  });
});
