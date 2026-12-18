import { createProfile } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { classifyRootUpdate } from "./device-root";

const root = (over: { seq?: number; playerId?: string } = {}): SaveRoot =>
  createProfile({ playerId: over.playerId ?? "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1_790_000_000_000, seed: 1, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });

describe("senkron kök güncellemesi: gönderim onayı mı, çekme mi", () => {
  it("gönderim onayı (aynı seq): yalnızca eşzamanlama üst verisi canlı köke yazılır, içerik ve seq değişmez", () => {
    const cur = root();
    const ack = { ...cur, meta: { ...cur.meta, sync: { vector: { d: 7 }, lastUploadedSeq: cur.meta.seq } }, wallet: { ...cur.wallet, currencies: { 0: 1 } } };
    const r = classifyRootUpdate(cur, ack, false);
    // Only metadata is returned: content (including the wallet in the ack's stale copy) does not enter the live root.
    expect(r).toEqual({ kind: "sync_meta", sync: { vector: { d: 7 }, lastUploadedSeq: cur.meta.seq } });
  });

  it("çekme / geri yükleme / çatışmada yerel seçim (seq ilerler ya da başka oyuncu): aşamalanır", () => {
    const cur = root();
    const pulled = { ...cur, meta: { ...cur.meta, seq: cur.meta.seq + 1 } };
    expect(classifyRootUpdate(cur, pulled, false)).toEqual({ kind: "stage", root: pulled });
    const foreign = root({ playerId: "6c2d3bae-1a4e-4b8c-8d22-3f9a7e5b2c81" });
    expect(classifyRootUpdate(cur, foreign, false).kind).toBe("stage");
  });

  it("bekleyen çekme varken her güncelleme aşamalıdır (gönderim onayı bile)", () => {
    const cur = root();
    const ack = { ...cur, meta: { ...cur.meta, sync: { vector: {}, lastUploadedSeq: cur.meta.seq } } };
    expect(classifyRootUpdate(cur, ack, true).kind).toBe("stage");
  });
});
