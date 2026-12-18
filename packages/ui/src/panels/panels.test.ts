import type { Component } from "svelte";
import { describe, expect, it } from "vitest";
import { createControllerCore } from "../controller-core";
import { HudSlots } from "../hud-slots";
import type { AppEvent } from "../types";
import { getPanel, hasPanel, registerPanel, type PanelProps } from "./registry";
import { PanelStack } from "./stack";

// Without the Svelte compiler: a stub instead of a component (the built-in "me" registration is in panels/index.ts).
const stub = (() => ({})) as unknown as Component<PanelProps>;

describe("panel kaydı ve yığını", () => {
  it("yığın: aynı kimlik üste taşınır, kimliksiz kapatma üsttekini kapatır", () => {
    const s = new PanelStack();
    const seen: string[][] = [];
    s.subscribe((l) => seen.push(l.map((p) => p.id)));
    s.open("a");
    s.open("b", { x: 1 });
    s.open("a", { y: 2 });
    expect(s.list.map((p) => p.id)).toEqual(["b", "a"]);
    expect(s.top()?.args).toEqual({ y: 2 });
    expect(s.close()).toBe("a");
    expect(s.close("zzz")).toBeNull();
    expect(s.close("b")).toBe("b");
    expect(seen).toEqual([[], ["a"], ["a", "b"], ["b", "a"], ["b"], []]);
  });

  it("controller.open('me') paneli açar, close kapatır; kayıtsız panel open_unwired", () => {
    registerPanel({ id: "me", component: stub });
    expect(hasPanel("me")).toBe(true);
    expect(getPanel("me")?.layer ?? "panel").toBe("panel");
    const logs: string[] = [];
    const c = createControllerCore({ dispatch: () => ({ ok: true }), log: (_s, ev, d) => logs.push(`${ev}:${String(d?.["target"])}`) });
    const events: AppEvent[] = [];
    c.onEvent((e) => events.push(e));
    c.open("me");
    expect(c.panels.top()?.id).toBe("me");
    c.close();
    expect(c.panels.list).toEqual([]);
    c.open("book");
    expect(c.panels.list).toEqual([]);
    expect(logs).toEqual(["open_unwired:book"]);
    expect(events).toEqual([
      { type: "panel.opened", id: "me", args: {} },
      { type: "panel.closed", id: "me" },
    ]);
  });

  it("dispatch sonucu command olayı; emit custom olayı", () => {
    const c = createControllerCore({ dispatch: (cmd) => (cmd.type === "ok.cmd" ? { ok: true } : { ok: false, code: "nope" }) });
    const events: AppEvent[] = [];
    c.onEvent((e) => events.push(e));
    expect(c.dispatch({ type: "ok.cmd", payload: {} })).toEqual({ ok: true });
    expect(c.dispatch({ type: "bad.cmd", payload: {} })).toEqual({ ok: false, code: "nope" });
    c.emit("gather.done", { n: 2 });
    expect(events).toEqual([
      { type: "command", cmd: "ok.cmd", ok: true, code: null },
      { type: "command", cmd: "bad.cmd", ok: false, code: "nope" },
      { type: "custom", name: "gather.done", data: { n: 2 } },
    ]);
  });

  it("HUD yuvaları sıralı; aynı kimlik yerine geçer; kaldırma", () => {
    const h = new HudSlots();
    const press = () => {};
    const offB = h.add({ id: "b", area: "top", icon: "book", labelKey: "k.b", order: 2, press });
    h.add({ id: "a", area: "side", icon: "me", labelKey: "k.a", order: 1, press });
    h.add({ id: "b", area: "top", icon: "world", labelKey: "k.b", order: 0, press });
    expect(h.list().map((s) => `${s.id}:${s.icon}`)).toEqual(["b:world", "a:me"]);
    expect(h.list("side").map((s) => s.id)).toEqual(["a"]);
    offB();
    expect(h.list().map((s) => s.id)).toEqual(["a"]);
  });
});
