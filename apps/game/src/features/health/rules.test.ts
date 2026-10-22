import { describe, expect, it } from "vitest";
import { fatalKind, isDiagPersistEvent, isPersistFailEvent, isPersistOkEvent, memoryPressure } from "./rules";

describe("dayanıklılık kuralları", () => {
  it("kayıt hatası olayları", () => {
    expect(isPersistFailEvent("save", "persist_fail")).toBe(true);
    expect(isPersistFailEvent("save", "save_write_fail")).toBe(true);
    expect(isPersistFailEvent("save", "journal_append_fail")).toBe(true);
    expect(isPersistFailEvent("render", "save_write_fail")).toBe(false);
    expect(isPersistOkEvent("save", "save_write_ok")).toBe(true);
    expect(isPersistOkEvent("save", "save_write_fail")).toBe(false);
  });
  it("tanılamaya inen olaylar", () => {
    expect(isDiagPersistEvent("render", "context_lost")).toBe(true);
    expect(isDiagPersistEvent("health", "memory_trim")).toBe(true);
    expect(isDiagPersistEvent("app", "feature_mounted")).toBe(false);
  });
  it("bellek baskısı", () => {
    expect(memoryPressure(null)).toBe(false);
    expect(memoryPressure({ used: 10, limit: 0 })).toBe(false);
    expect(memoryPressure({ used: 80, limit: 100 })).toBe(false);
    expect(memoryPressure({ used: 90, limit: 100 })).toBe(true);
  });
  it("hata ekranı türü", () => {
    expect(fatalKind(true)).toBe("oops");
    expect(fatalKind(false)).toBe("device");
  });
});
