import { describe, expect, it } from "vitest";
import { needsStamp, slotState } from "./logic";

describe("kutu düğmesi", () => {
  it("boşken gizli, 180 ve üstünde sarı", () => {
    expect(slotState(0)).toEqual({ show: false, attention: false });
    expect(slotState(3)).toEqual({ show: true, attention: false });
    expect(slotState(180)).toEqual({ show: true, attention: true });
  });
  it("damgasız öğe damga ister", () => {
    expect(needsStamp([{ wall: 5 }, {}])).toBe(true);
    expect(needsStamp([{ wall: 5 }])).toBe(false);
  });
});
