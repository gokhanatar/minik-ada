import type { ContentLookup } from "@minik/core";
import { describe, expect, it } from "vitest";
import { resolveVisual } from "./visual";

const def = {
  levels: [
    { geo: { recipe: "bld.x", params: { stage: 1 } } },
    { geo: { recipe: "bld.x", params: { stage: 2 } } },
    { geo: { recipe: "bld.x", params: { stage: 3 } } },
  ],
  specializations: [{ key: "smith", geoParams: { spec: 2 } }],
};
const content: ContentLookup = { get: <T>(id: string) => (id === "bld.x" ? (def as T) : undefined), rule: () => undefined as never };

describe("bina görünümü", () => {
  it("seviyesiz çözüm 1. seviyenin geo'sunu verir", () => {
    expect(resolveVisual(content, "bld.x")?.params).toEqual({ stage: 1 });
  });
  it("gerçek seviyenin geo'su ve uzmanlık parametreleri kullanılır; seviye tavana kırpılır", () => {
    expect(resolveVisual(content, "bld.x", { level: 2 })?.params).toEqual({ stage: 2 });
    expect(resolveVisual(content, "bld.x", { level: 9, spec: "smith" })?.params).toEqual({ stage: 3, spec: 2 });
  });
});
