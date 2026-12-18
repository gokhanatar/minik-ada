import { createProfile, createRegistry, internId, Store } from "@minik/core";
import { FakeHaptics, HapticsPlayer, ParentGate } from "@minik/platform";
import { hapticLevel, playHaptic } from "./haptics";
import { createControllerCore } from "../../../../../packages/ui/src/controller-core";
import { HudSlots } from "../../../../../packages/ui/src/hud-slots";
import { describe, expect, it } from "vitest";
import type { GameContext } from "../../app/context";
import { mountSettings, PROFILE_SLOT } from "./index";
import { createSettingsPort, MASTER_RESEARCH } from "./port";
import { decodeSupportCode, encodeSupportCode, SUPPORT_CODE_LENGTH, topErrorCodes, type DiagSummary } from "./support-code";

const newStore = () =>
  new Store(
    createRegistry(),
    createProfile({
      playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70",
      deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
      createdAt: 1,
      seed: 7,
      contentVersion: "1.0.0",
      appBuild: 1,
      manifestHash: "core",
    }),
    { dev: true },
  );

/** Seeded gate: the question is deterministic, the answer is computed from the question. */
function seededGate() {
  let now = 1_000;
  let x = 0.37;
  const gate = new ParentGate({ now: () => now, random: () => (x = (x * 9301 + 0.49297) % 1) });
  return { gate, advance: (ms: number) => (now += ms) };
}

const DIAG: DiagSummary = { appBuild: 1, contentVersion: "1.0.0", platform: "web", deviceTier: 2, status: { save: "ok", render: "degraded" }, topErrors: ["gate_required", "zzz_unknown"], saveHealth: 3 };

function makePort(store = newStore(), g = seededGate()) {
  const switched: string[] = [];
  const port = createSettingsPort({
    store,
    gate: g.gate,
    i18n: { available: () => ["tr", "en"], setLocale: async (c) => (switched.push(c), true) },
    deviceLocale: () => "en",
    localeName: (c) => c.toUpperCase(),
    diag: () => DIAG,
  });
  return { port, store, switched, ...g };
}

const pass = (port: ReturnType<typeof makePort>["port"]) => {
  const q = port.gate.ask()!;
  return port.gate.answer(String(q.a * q.b));
};

describe("destek kodu (docs/43 §3.8)", () => {
  it("12 karakter Crockford base32; çöz -> aynı özet", () => {
    const code = encodeSupportCode(DIAG);
    expect(code).toMatch(new RegExp(`^[0-9A-HJKMNP-TV-Z]{${SUPPORT_CODE_LENGTH}}$`));
    const d = decodeSupportCode(code.toLowerCase().replace(/(.{4})/g, "$1 "))!;
    expect(d.appBuild).toBe(1);
    expect(d.platform).toBe("web");
    expect(d.deviceTier).toBe(2);
    expect(d.status.save).toBe("ok");
    expect(d.status.render).toBe("degraded");
    expect(d.status.audio).toBe("unknown");
    expect(d.topErrors).toEqual(["gate_required", "other"]);
    expect(d.saveHealth).toBe(3);
  });

  it("tek karakter bozulunca denetim yakalar; en sık hatalar belirleyici", () => {
    const A = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    const code = encodeSupportCode(DIAG);
    // Flip the lowest bit of one character: the bit count changes by one and the checksum fails.
    const flip = (i: number) => code.slice(0, i) + A[A.indexOf(code[i]!) ^ 1] + code.slice(i + 1);
    for (const i of [0, 4, 7, 11]) expect(decodeSupportCode(flip(i))).toBeNull();
    expect(decodeSupportCode(code.slice(0, 11))).toBeNull();
    expect(decodeSupportCode(`${code.slice(0, 11)}U`)).toBeNull();
    expect(topErrorCodes(new Map([["b", 2], ["a", 2], ["c", 5]]))).toEqual(["c", "a"]);
  });
});

describe("ayarlar portu: ebeveyn kapısı ve gevşetmeler", () => {
  it("kapı geçilmeden gevşetme reddedilir; geçince gate ile yazılır", () => {
    const { port, store } = makePort();
    expect(port.gate.isOpen()).toBe(false);
    expect(port.setGated({ relaxations: ["freeTextNames"] })).toEqual({ ok: false, code: "gate_required" });
    expect(pass(port).kind).toBe("pass");
    expect(port.gate.isOpen()).toBe(true);
    expect(port.setGated({ relaxations: ["freeTextNames"], monthlySpendLimit: 0 }).ok).toBe(true);
    expect(store.getRoot().player.settings.relaxations).toEqual(["freeTextNames"]);
  });

  it("yanlış yanıtta yeni soru; 3 yanlışta bekleme (süre gösterilmez)", () => {
    const { port } = makePort();
    const q1 = port.gate.ask()!;
    const r = port.gate.answer(String(q1.a * q1.b + 1));
    expect(r.kind).toBe("retry");
    if (r.kind === "retry") expect(r.question).not.toEqual(q1);
    port.gate.answer("0");
    expect(port.gate.answer("0").kind).toBe("cooldown");
    expect(port.gate.ask()).toBeNull();
  });

  it("kapı kapanınca belirteç düşer; tek dokunuşla sıfırlama kapısız çalışır", () => {
    const { port, store } = makePort();
    pass(port);
    port.setGated({ relaxations: ["shareSheet", "importExport"], monthlySpendLimit: 500 });
    port.closeGate();
    expect(port.gate.isOpen()).toBe(false);
    expect(port.setGated({ monthlySpendLimit: 0 })).toEqual({ ok: false, code: "gate_required" });
    expect(port.resetProtections().ok).toBe(true);
    expect(store.getRoot().player.settings.relaxations).toEqual([]);
    expect(store.getRoot().player.settings.monthlySpendLimit).toBe(250);
  });

  it("belirteç süresi dolunca kapı yeniden sorulur", () => {
    const g = seededGate();
    const { port } = makePort(newStore(), g);
    pass(port);
    g.advance(6 * 60_000);
    expect(port.gate.isOpen()).toBe(false);
  });

  it("dil yeniden başlatmadan değişir ve kayda yazılır; auto cihaz diline gider", async () => {
    const { port, store, switched } = makePort();
    expect(port.locales()).toEqual([
      { code: "tr", name: "TR" },
      { code: "en", name: "EN" },
    ]);
    expect((await port.setLocale("en")).ok).toBe(true);
    expect(store.getRoot().player.settings.locale).toBe("en");
    expect((await port.setLocale("auto")).ok).toBe(true);
    expect(store.getRoot().player.settings.locale).toBe("auto");
    expect(switched).toEqual(["en", "en"]);
    expect(await port.setLocale("xx")).toEqual({ ok: false, code: "unknown_locale" });
  });

  it("Usta kademesi ilk Usta araştırmasıyla açılır", () => {
    const store = newStore();
    const { port } = makePort(store);
    expect(port.masterUnlocked()).toBe(false);
    const { root, ix } = internId(store.getRoot(), MASTER_RESEARCH);
    const withResearch = new Store(createRegistry(), { ...root, research: { ...root.research, done: [ix] } }, { dev: true });
    expect(makePort(withResearch).port.masterUnlocked()).toBe(true);
    expect(store.dispatch({ type: "settings.set", payload: { set: {}, tier: "master" } }).ok).toBe(true);
    expect(store.getRoot().player.tier).toBe("master");
  });

  it("destek bilgisi kodu ve satırları verir", () => {
    const { port } = makePort();
    expect(port.supportInfo().code).toBe(encodeSupportCode(DIAG));
  });
});

describe("profil düğmesi (K14: çocuğun HUD'unda mağaza/dış bağlantı yok)", () => {
  it("HUD'a yalnızca profil düğmesi eklenir; ayarlar paneli portla açılır; kamera ayarları eşitlenir", () => {
    const store = newStore();
    const opened: Array<{ id: string; args: Record<string, unknown> }> = [];
    const core = createControllerCore({ dispatch: (c) => store.dispatch(c) });
    const hudSlots = new HudSlots();
    const rig = { reducedMotion: false, yawSnap: false };
    const docStub = { hidden: false, addEventListener() {}, removeEventListener() {} };
    (globalThis as Record<string, unknown>)["document"] ??= docStub;
    const ctx = {
      store,
      rig,
      engine: { isLost: false, name: "WebGL" },
      i18n: { available: () => ["tr"], setLocale: async () => true },
      ui: { ...core, hudSlots, open: (id: string, args: Record<string, unknown> = {}) => opened.push({ id, args }) },
    } as unknown as GameContext;
    const { gate } = seededGate();
    mountSettings(ctx, gate);
    const slots = hudSlots.list();
    expect(slots.map((s) => s.id)).toEqual([PROFILE_SLOT]);
    expect(slots.some((s) => /shop|store|iap|link/.test(s.id + s.icon))).toBe(false);
    slots[0]!.press();
    expect(opened[0]?.id).toBe("settings");
    expect(typeof (opened[0]?.args["port"] as { setGated?: unknown }).setGated).toBe("function");
    expect(rig.yawSnap).toBe(store.getRoot().player.tier === "easy");
    store.dispatch({ type: "settings.set", payload: { set: { reducedMotion: true }, tier: "free" } });
    expect(rig).toEqual({ reducedMotion: true, yawSnap: false });
  });
});

describe("titreşim ayarı -> haptics portu", () => {
  it("0 kapalı, 1 yalnızca temel olaylar, 2 hepsi", async () => {
    const backend = new FakeHaptics();
    const h = new HapticsPlayer(backend, () => 0);
    expect(await playHaptic("place", 0, h)).toBe(false);
    expect(await playHaptic("tick", 1, h)).toBe(false);
    expect(await playHaptic("place", 1, h)).toBe(true);
    expect(await playHaptic("tick", 2, h)).toBe(true);
    expect(backend.played).toEqual([["medium"], ["select"]]);
    expect([0, 1, 2].map(hapticLevel)).toEqual(["off", "light", "full"]);
  });
});
