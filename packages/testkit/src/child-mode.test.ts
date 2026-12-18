import type { ContentDb } from "@minik/content";
import { childMode, createRng, nameFilter, settings, wordPicker, type Store } from "@minik/core";
import type { PurchaseRecord } from "@minik/schema";
import { beforeAll, describe, expect, it } from "vitest";
import { checkSpendLimit, effectiveLimit, SPEND_LIMIT_DEFAULT, SPEND_LIMIT_OPTIONS } from "../../platform/src/parent-gate-spend";
import { loadRepoContent, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/** Child Mode and parent area core (K14, docs/33 §3.2, docs/42 §3.3, docs/32 §3.4-3.5). */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
}, 120_000);

const code = (r: { ok: boolean; code?: string }) => (r.ok ? "ok" : r.code);
const set = (s: Store, patch: Record<string, unknown>, gate = false) => s.dispatch({ type: "settings.set", payload: { set: patch, ...(gate ? { gate: "settings" } : {}) } });
const create = (s: Store): number => {
  const r = s.dispatch({ type: "creation.create", payload: { maxParts: 150 } });
  if (!r.ok) throw new Error(r.code);
  return s.getRoot().creations.at(-1)!.id;
};
const undo = (s: Store, stack = "editor") => s.dispatch({ type: "history.undo", payload: { stack } });

describe("Çocuk Modu varsayılan durumdur", () => {
  it("yeni profil: gevşetme yok; serbest metin ad reddedilir (arayüz atlansa bile)", () => {
    const s = newGameStore(content);
    expect(childMode.isChildMode(s.getRoot())).toBe(true);
    const id = create(s);
    expect(code(s.dispatch({ type: "creation.rename", payload: { creation: id, name: "Kule" } }))).toBe("free_text_locked");
  });

  it("kelime seçici: sıfat + isim kimlik çifti saklanır (picker_ok); havuz dışı çift reddedilir; geri al eski adı verir", () => {
    const s = newGameStore(content);
    const id = create(s);
    const pool = wordPicker.pickerPool(content);
    const pair = wordPicker.pickerRoll(pool, createRng(7, 0))!;
    expect(code(s.dispatch({ type: "creation.rename", payload: { creation: id, picker: pair } }))).toBe("ok");
    const c = s.getRoot().creations.at(-1)!;
    expect(c.nameStatus).toBe("picker_ok");
    expect(wordPicker.parsePickerText(c.name!)).toEqual(pair);
    expect(wordPicker.pickerLabel(c.name!)).toEqual({ key: "ui.name.picker", args: { adj: `${pair[0]}.name`, noun: `${pair[1]}.name` } });
    expect(code(s.dispatch({ type: "creation.rename", payload: { creation: id, picker: ["nick.adj.yok_01", pair[1]] } }))).toBe("bad_picker");
    expect(code(s.dispatch({ type: "creation.rename", payload: { creation: id, picker: [pair[1], pair[0]] } }))).toBe("bad_picker");
    const other = wordPicker.pickerRoll(pool, createRng(8, 3))!;
    expect(code(s.dispatch({ type: "creation.rename", payload: { creation: id, picker: other } }))).toBe("ok");
    expect(code(undo(s))).toBe("ok");
    expect(s.getRoot().creations.at(-1)!.name).toBe(wordPicker.pickerText(pair[0], pair[1]));
  });

  it("gevşetme sonrası klavyeyle ad yerel süzgeçten geçer; gevşetme kaldırılınca geri al yine çalışır", () => {
    const s = newGameStore(content);
    const id = create(s);
    expect(code(set(s, { relaxations: ["freeTextNames"] }, true))).toBe("ok");
    expect(code(s.dispatch({ type: "creation.rename", payload: { creation: id, name: "Rüya Fenerim" } }))).toBe("ok");
    expect(code(s.dispatch({ type: "creation.rename", payload: { creation: id, name: "Rüya Fenerim 2" } }))).toBe("ok");
    expect(code(set(s, { relaxations: [] }))).toBe("ok");
    expect(code(undo(s))).toBe("ok");
    expect(s.getRoot().creations.at(-1)!.name).toBe("Rüya Fenerim");
  });
});

describe("settings.set ve ebeveyn kapısı", () => {
  it("gevşetme eklemek kapı ister; tek dokunuşla sıfırlamak istemez; kanonik sıra ve tekil", () => {
    const s = newGameStore(content);
    const before = s.getState();
    expect(code(set(s, { relaxations: ["shareSheet"] }))).toBe("gate_required");
    expect(s.getState()).toBe(before);
    expect(code(set(s, { relaxations: ["importExport", "freeTextNames", "importExport"] }, true))).toBe("ok");
    expect(s.getRoot().player.settings.relaxations).toEqual(["freeTextNames", "importExport"]);
    expect(childMode.isChildMode(s.getRoot())).toBe(false);
    // Keeping or lowering the existing value needs no gate.
    expect(code(set(s, { relaxations: ["importExport"] }))).toBe("ok");
    expect(code(set(s, { relaxations: [] }))).toBe("ok");
    expect(childMode.isChildMode(s.getRoot())).toBe(true);
  });

  it("erişilebilirlik ve ses ayarları kapısız; bilinmeyen anahtar ve aralık dışı değer reddedilir; geri al yığınına girmez", () => {
    const s = newGameStore(content);
    const depth = s.getRoot().undo.length;
    expect(code(set(s, { textScale: 130, reducedMotion: true, handed: "left" }))).toBe("ok");
    expect(s.getRoot().player.settings).toMatchObject({ textScale: 130, reducedMotion: true, handed: "left" });
    expect(s.getRoot().undo.length).toBe(depth);
    expect(code(set(s, { textScale: 200 }))).toBe("bad_payload");
    expect(code(set(s, { childMode: false }))).toBe("bad_payload");
    expect(code(set(s, {}))).toBe("bad_payload");
  });

  it("aylık harcama sınırı: yükseltmek/kapatmak kapı ister, düşürmek istemez; platform denetimiyle aynı anlam", () => {
    const s = newGameStore(content);
    expect(code(set(s, { monthlySpendLimit: 500 }))).toBe("gate_required");
    expect(code(set(s, { monthlySpendLimit: 0 }))).toBe("gate_required");
    expect(code(set(s, { monthlySpendLimit: 100 }))).toBe("ok");
    expect(code(set(s, { monthlySpendLimit: 250 }))).toBe("gate_required");
    expect(code(set(s, { monthlySpendLimit: 250 }, true))).toBe("ok");
    expect(code(set(s, { monthlySpendLimit: 0 }, true))).toBe("ok");
    expect(code(set(s, { monthlySpendLimit: 50 }))).toBe("ok");
    // Default and options match the store code.
    expect(childMode.SPEND_LIMIT_DEFAULT).toBe(SPEND_LIMIT_DEFAULT);
    expect([...childMode.SPEND_LIMIT_OPTIONS]).toEqual([...SPEND_LIMIT_OPTIONS]);
    for (const v of [undefined, 0, 1, 100, 250, 500, 1234]) expect(childMode.effectiveSpendLimit(v)).toBe(effectiveLimit(v));
    // The setting written by the core goes into the platform check unchanged.
    const limit = s.getRoot().player.settings.monthlySpendLimit;
    const rec: PurchaseRecord = { defIx: 0, productId: "iap.pack.founder_01", store: "fake", state: "owned", txIdHash: "x", at: 1_790_000_000_000, grantedKeys: [], price: 4000, currency: "TRY" };
    expect(checkSpendLimit({ limit, records: [rec], priceMinor: 1001, currency: "TRY", nowMs: 1_790_000_000_000, tzOffsetMin: 180 }).ok).toBe(false);
    expect(settings.needsGate(s.getRoot(), { monthlySpendLimit: 60 })).toBe(true);
  });
});

describe("yerel ad süzgeci (docs/32 §3.5)", () => {
  const lists: nameFilter.FilterLists = { exact: ["kaka"], stem: ["aptal"], anywhere: ["kotu"], allow: ["sikke"] };
  const check = (t: string, max?: number) => nameFilter.checkText(t, lists, max === undefined ? {} : { maxGraphemes: max });

  it("Türkçe normalizasyon: İ/I, ı/i katlaması, aksan, benzer karakter, tekrar daraltma, ayraçsız biçim", () => {
    expect(nameFilter.foldText("IŞIK İğne Çöp Ünlü")).toBe("isik igne cop unlu");
    expect(check("APTALCA kule").ok).toBe(false); // root + Turkish suffix
    expect(check("Aptallll").ok).toBe(false); // narrowing again
    expect(check("4pt4l").ok).toBe(false); // look-alike character
    expect(check("k o t u").ok).toBe(false); // splitting on separators
    expect(check("KÖTÜ").ok).toBe(false);
    expect(check("kaka").ok).toBe(false);
    expect(check("kakao").ok).toBe(true); // exact matches whole words only
  });

  it("allow listesi yanlış pozitifi iptal eder: Sikke (oyunun parası)", () => {
    const strict: nameFilter.FilterLists = { ...lists, stem: ["sik"] };
    expect(nameFilter.checkText("Sikke Kulesi", strict).ok).toBe(true);
    expect(nameFilter.checkText("Sikke Kulesi", { ...strict, allow: [] }).ok).toBe(false);
  });

  it("biçim: grafem sınırı (birleşen işaret tek), boşluk düzeltme, emoji/sembol/denetim karakteri, rakam sınırı, karışık yazı", () => {
    expect(check("  Rüya   Fenerim ")).toEqual({ ok: true, text: "Rüya Fenerim" });
    expect(check("é".repeat(24)).ok).toBe(true);
    expect(check("a".repeat(25))).toMatchObject({ ok: false, code: "too_long" });
    expect(check("a".repeat(80), 80).ok).toBe(true);
    expect(check("kule \u{1F600}")).toMatchObject({ ok: false, code: "bad_char" });
    expect(check("kule​kale")).toMatchObject({ ok: false, code: "bad_char" });
    expect(check("a\nb")).toMatchObject({ ok: false, code: "bad_char" });
    expect(check("kule #1")).toMatchObject({ ok: false, code: "bad_char" });
    expect(check("Kule 2024").ok).toBe(true);
    expect(check("Kule 20245")).toMatchObject({ ok: false, code: "too_many_digits" });
    expect(check("1234")).toMatchObject({ ok: false, code: "no_letter" });
    expect(check("   ")).toMatchObject({ ok: false, code: "empty" });
    expect(check("kоle")).toMatchObject({ ok: false, code: "mixed_script" }); // Latin + Cyrillic o
    expect(check("Ada'nın Kulesi").ok).toBe(true);
  });

  it("kişisel veri ve iletişim kalıpları: bağlantı, yazıyla telefon, iletişim çağrısı, taklit", () => {
    expect(check("www kule")).toMatchObject({ ok: false, category: "pii" });
    expect(check("bes uc iki yedi dokuz")).toMatchObject({ ok: false, category: "pii" });
    expect(check("instagram kule")).toMatchObject({ ok: false, category: "contact" });
    expect(check("yaz bana")).toMatchObject({ ok: false, category: "contact" });
    expect(check("Admin Kule")).toMatchObject({ ok: false, category: "impersonation" });
    expect(check("Bir Iki Kule").ok).toBe(true);
  });

  it("yaratım ve plan adı aynı süzgeci kullanır (içerik kuralı name-filter)", () => {
    const s = newGameStore(content);
    expect(code(set(s, { relaxations: ["freeTextNames"] }, true))).toBe("ok");
    const id = create(s);
    expect(code(s.dispatch({ type: "creation.rename", payload: { creation: id, name: "kule \u{1F600}" } }))).toBe("bad_char");
    expect(code(s.dispatch({ type: "creation.rename", payload: { creation: id, name: "www kule" } }))).toBe("name_blocked");
  });
});

describe("kelime seçici havuzu", () => {
  it("içerikten gelir; kimlikler biçimli; tüm çiftler yerel süzgeçten geçer; zar belirleyici", () => {
    const pool = wordPicker.pickerPool(content);
    expect(pool.adjectives.length).toBeGreaterThanOrEqual(24);
    expect(pool.nouns.length).toBeGreaterThanOrEqual(32);
    const lists = nameFilter.filterLists(content);
    const word = (id: string) => id.split(".")[2]!.replace(/_\d{2}$/, "").replace(/_/g, " ");
    for (const a of pool.adjectives) for (const n of pool.nouns) expect(nameFilter.checkText(`${word(a)} ${word(n)}`, lists).ok, `${a} ${n}`).toBe(true);
    expect(wordPicker.pickerRoll(pool, createRng(5, 9))).toEqual(wordPicker.pickerRoll(pool, createRng(5, 9)));
    const blocked = { ...pool, pairBlock: [[pool.adjectives[0]!, pool.nouns[0]!] as const] };
    expect(wordPicker.isPickerPair(blocked, pool.adjectives[0]!, pool.nouns[0]!)).toBe(false);
  });
});

describe("Verilerimi sil (yerel profil sıfırlama, otomatik yedek)", () => {
  const W = settings.dataWipe;

  it("kapı -> özet -> 4 haneli kod -> otomatik yedek -> silme -> yeni profil", () => {
    let f = W.start();
    expect(f.step).toBe("gate");
    f = W.step(f, { kind: "gate_passed", scope: "settings" }, 10);
    expect(f.step).toBe("gate"); // delete_data scope only
    f = W.step(f, { kind: "gate_passed", scope: "delete_data" }, 10);
    expect(f.step).toBe("summary");
    expect(W.ops(f)).toEqual([]);
    f = W.step(f, { kind: "summary_ok", seed: 99, nowMs: 1_790_000_000_000 }, 10);
    expect(f.step).toBe("confirm");
    expect(f.code).toMatch(/^\d{4}$/);
    expect(f.code).toBe(W.code(99));
    f = W.step(f, { kind: "code", input: f.code! }, 10);
    expect(f.step).toBe("backup");
    expect(W.ops(f)).toEqual([{ op: "write_backup", path: f.backupPath }]);
    expect(f.backupPath).toMatch(/^wipe-backup\/wipe-\d{8}-0{10}10\.mks$/);
    f = W.step(f, { kind: "backup_done", ok: true }, 10);
    expect(f.step).toBe("erase");
    const ops = W.ops(f);
    expect(ops[0]).toEqual({ op: "write_marker", path: "wipe.marker" });
    expect(ops.at(-1)).toEqual({ op: "remove", path: "wipe.marker" });
    expect(ops.some((o) => o.op === "remove_dir" && o.path === "slot0")).toBe(true);
    // The backup stays outside the deleted directories.
    expect(ops.some((o) => "path" in o && f.backupPath!.startsWith(o.path + "/"))).toBe(false);
    f = W.step(f, { kind: "erase_done" }, 10);
    expect(f.step).toBe("done");
    expect(W.step(f, { kind: "cancel" }, 10).step).toBe("done");
  });

  it("yedek yazılamazsa silme yapılmaz; üç yanlış kod akışı kapatır", () => {
    let f = W.step(W.step(W.step(W.start(), { kind: "gate_passed", scope: "delete_data" }, 1), { kind: "summary_ok", seed: 5, nowMs: 0 }, 1), { kind: "code", input: W.code(5) }, 1);
    f = W.step(f, { kind: "backup_done", ok: false }, 1);
    expect(f.step).toBe("backup");
    expect(f.failed).toBe(true);
    expect(W.ops(f).every((o) => o.op === "write_backup")).toBe(true);
    let g = W.step(W.step(W.start(), { kind: "gate_passed", scope: "delete_data" }, 1), { kind: "summary_ok", seed: 5, nowMs: 0 }, 1);
    const wrong = W.code(5) === "0000" ? "1111" : "0000";
    for (let i = 0; i < 2; i++) g = W.step(g, { kind: "code", input: wrong }, 1);
    expect(g.step).toBe("confirm");
    g = W.step(g, { kind: "code", input: wrong }, 1);
    expect(g.step).toBe("cancelled");
    expect(g.code).toBeNull();
  });

  it("yeni profil yeni kimlik ister; ayarlar varsayılana (tam Çocuk Modu) döner", () => {
    const s = newGameStore(content);
    expect(code(set(s, { relaxations: ["freeTextNames"] }, true))).toBe("ok");
    const input = { playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 2, seed: 4, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" };
    expect(W.freshProfile(input, s.getRoot()).ok).toBe(false);
    const fresh = W.freshProfile({ ...input, playerId: "7b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b71", deviceId: "1a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4e" }, s.getRoot());
    expect(fresh.ok).toBe(true);
    if (fresh.ok) {
      expect(fresh.value.player.settings.relaxations).toEqual([]);
      expect(fresh.value.creations).toEqual([]);
    }
  });
});
