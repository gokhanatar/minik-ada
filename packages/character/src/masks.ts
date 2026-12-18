import { beardField, beardStyleOf } from "./beard";
import { makeHairModel } from "./hair";
import { maskShape } from "./mask";
import { hatField, seatOf } from "./hat";
import { maskFromCoverage, maskOf, RB } from "./regions";
import { bottomGarment, shoeGarment, topGarment, jacketGarment, type Garment } from "./shell";
import type { PartDef } from "./types";

/**
 * The part's `kaplar` / `ister` / `işgal` masks are derived from geometry (docs/13 §3.6): a region bit
 * is set if the coverage field covers at least 30% of the region samples. The content generator writes
 * these values to JSON; tests check that JSON equals the derived values.
 */

export interface PartMasks {
  readonly covers: number;
  readonly needs: number;
  readonly occupies: number;
}

function garmentMask(g: Garment): number {
  return maskFromCoverage((s, u, v, p) => {
    const f = g.layer.field(s);
    return f ? f(s, u, v, p) >= 0 : false;
  });
}

export function deriveMasks(part: Omit<PartDef, "covers" | "needs" | "occupies">): PartMasks {
  const p = { ...part, covers: 0, needs: 0 } as PartDef;
  switch (part.slot) {
    case "top": {
      let m = garmentMask(topGarment(p, undefined));
      const c = p.fit.kind === "shell" ? p.fit.cut : {};
      if (c["skirt"] === 1) m |= RB.HIP | RB.LEG_UPPER;
      return { covers: m >>> 0, needs: 0, occupies: 0 };
    }
    case "bottom": {
      let m = garmentMask(bottomGarment(p, undefined, null));
      const c = p.fit.kind === "shell" ? p.fit.cut : {};
      if (c["skirt"] === 1) m |= RB.LEG_UPPER;
      return { covers: m >>> 0, needs: 0, occupies: 0 };
    }
    case "shoes":
      return { covers: garmentMask(shoeGarment(p, undefined)), needs: 0, occupies: 0 };
    case "jacket":
      return { covers: garmentMask(jacketGarment(p, undefined)), needs: 0, occupies: 0 };
    case "hair": {
      const h = makeHairModel(p, null, []);
      let covers = maskFromCoverage((s, u, v, q) => s.kind === "head" && h.field(u, v, q) >= 0);
      if (h.style?.flap) covers |= RB.BACK_UPPER;
      return { covers: covers >>> 0, needs: 0, occupies: 0 };
    }
    case "hat": {
      const seat = seatOf(p);
      const f = hatField(seat);
      const covers = maskFromCoverage((s, u, v, q) => s.kind === "head" && f(u, v, q) >= 0, 0.25);
      return { covers, needs: 0, occupies: (covers & maskOf("SCALP_TOP", "SCALP_BACK", "SCALP_SIDE")) >>> 0 };
    }
    case "glasses":
      return { covers: 0, needs: RB.EYES, occupies: RB.SCALP_SIDE };
    case "bag": {
      const kind = p.fit.kind === "anchor" ? (p.fit.params?.["kind"] ?? 0) : 0;
      return { covers: 0, needs: 0, occupies: kind === 1 ? RB.HIP : maskOf("SHOULDER", "HIP") };
    }
    case "necklace":
      return { covers: 0, needs: RB.CHEST, occupies: 0 };
    case "wrist":
      return { covers: 0, needs: RB.WRIST, occupies: 0 };
    case "beard": {
      const f = beardField(beardStyleOf(p));
      return { covers: maskFromCoverage((s, _u, _v, q) => s.kind === "head" && f(q) >= 0, 0.2), needs: 0, occupies: 0 };
    }
    case "earring":
      return { covers: 0, needs: RB.EAR, occupies: 0 };
    case "mask":
      // the eye mask has holes: it does not cover EYES (docs/13 §3.6 GO x MA note)
      return { covers: maskShape(p) === 1 ? 0 : RB.NOSE_MOUTH, needs: 0, occupies: 0 };
    case "back":
      // cape and wings occupy the back; the bag body is only a patch on the upper back (so the lower waist does not clash with AL)
      return { covers: 0, needs: 0, occupies: RB.BACK_UPPER };
    case "effect":
      return { covers: RB.AURA, needs: 0, occupies: 0 };
    default:
      return { covers: 0, needs: 0, occupies: 0 };
  }
}
