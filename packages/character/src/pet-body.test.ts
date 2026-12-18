import { describe, expect, it } from "vitest";
import { buildPetBody, PET_SPECIES, PET_TRI_CAP, petPose, petRig, petSpeciesOf, type PetClip } from "./index";

describe("hayvan beden vekili", () => {
  it("tür başına kemik sayısı docs/21 §3.6 tablosuyla aynı", () => {
    expect(petRig("cat").bones).toHaveLength(11);
    expect(petRig("dog").bones).toHaveLength(12);
    expect(petRig("bird").bones).toHaveLength(8);
  });

  it("üçgen tavanı aşılmaz, kemik indeksi sınırda, ağırlıklar toplam 1, belirleyici", () => {
    for (const s of PET_SPECIES) {
      const m = buildPetBody(s);
      expect(m.tris).toBeGreaterThan(100);
      expect(m.tris).toBeLessThanOrEqual(PET_TRI_CAP[s]);
      const nb = m.rig.bones.length;
      for (let i = 0; i < m.verts; i++) {
        expect(m.boneIndices[i * 2]!).toBeLessThan(nb);
        expect(m.boneWeights[i * 2]! + m.boneWeights[i * 2 + 1]!).toBeCloseTo(1, 5);
      }
      expect(buildPetBody(s).hash).toBe(m.hash);
      // Sole of the foot on the ground (lowest point ~0).
      let minY = Infinity;
      for (let i = 1; i < m.positions.length; i += 3) minY = Math.min(minY, m.positions[i]!);
      expect(minY).toBeGreaterThanOrEqual(-0.5);
      expect(minY).toBeLessThan(2);
    }
  });

  it("renk kanalları mesh renklerine yansır", () => {
    const a = buildPetBody("cat", [3, 4, 5]);
    expect(new Set(a.colors).has(3)).toBe(true);
    expect(a.hash).not.toBe(buildPetBody("cat", [6, 4, 5]).hash);
  });

  it("pozlar birim dördey ve sonlu", () => {
    const clips: PetClip[] = ["idle", "walk", "sit", "sleep", "react", "fly"];
    for (const s of PET_SPECIES) {
      for (const c of clips) {
        const p = petPose(petRig(s), c, 1234, 0.37);
        for (let i = 0; i < p.rot.length; i += 4) {
          const l = Math.hypot(p.rot[i]!, p.rot[i + 1]!, p.rot[i + 2]!, p.rot[i + 3]!);
          expect(l).toBeCloseTo(1, 6);
        }
        expect(p.rootPos.every(Number.isFinite)).toBe(true);
      }
    }
  });

  it("vekili olmayan tür en yakın gövdeye düşer", () => {
    expect(petSpeciesOf("duck")).toBe("bird");
    expect(petSpeciesOf("rabbit")).toBe("cat");
    expect(petSpeciesOf("dog")).toBe("dog");
  });
});
