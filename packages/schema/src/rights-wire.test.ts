import { describe, expect, it } from "vitest";
import { AccountDeleteRequest, AccountDeleteResponse, DataSummaryResponse, DeletionCancelRequest, ExportDataRequest, ExportDataResponse } from "./rights-wire";
import { BlockListResponse, BlockRemoveRequest, EmptyRequest, FriendListResponse, FriendRequestListResponse } from "./social-wire";
import { classifyWireError } from "./wire-errors";

const card = { nick: { adjId: "a", nounId: "n" }, emblem: [1, 2, 3] as [number, number, number], snapshotVer: 0, thumbPath: null };

describe("veri hakları ve ebeveyn alanı tel şemaları (B3)", () => {
  it("istekler katıdır: fazladan alan (ör. `playerId`, `immediate`) ve biçimsiz requestId reddedilir", () => {
    expect(ExportDataRequest.safeParse({ requestId: "exp-12345678" }).success).toBe(true);
    expect(ExportDataRequest.safeParse({ requestId: "exp-12345678", playerId: "p" }).success).toBe(false);
    expect(ExportDataRequest.safeParse({ requestId: "kisa" }).success).toBe(false);
    expect(AccountDeleteRequest.safeParse({ requestId: "del-12345678" }).success).toBe(true);
    expect(AccountDeleteRequest.safeParse({ requestId: "del-12345678", immediate: true }).success).toBe(false);
    expect(DeletionCancelRequest.safeParse({ id: "del-12345678" }).success).toBe(false);
    expect(EmptyRequest.safeParse({}).success).toBe(true);
    expect(EmptyRequest.safeParse({ x: 1 }).success).toBe(false);
    expect(BlockRemoveRequest.safeParse({ playerId: "p" }).success).toBe(true);
    expect(BlockRemoveRequest.safeParse({}).success).toBe(false);
  });

  it("yanıtlar: silme penceresi, indirme yolu, listeler; kart ham ad/oyuncu kimliği taşımaz", () => {
    expect(AccountDeleteResponse.safeParse({ requestId: "del-1", executeAfter: 5 }).success).toBe(true);
    expect(AccountDeleteResponse.safeParse({ requestId: "del-1" }).success).toBe(false);
    expect(ExportDataResponse.safeParse({ path: "exports/u/e.zip", bytes: 3 }).success).toBe(true);
    expect(FriendListResponse.safeParse({ items: [{ friendId: "f", addedVia: "qr", at: 1, card }] }).success).toBe(true);
    expect(FriendListResponse.safeParse({ items: [{ friendId: "f", addedVia: "qr", at: 1, card: { ...card, realName: "Ayşe" } }] }).success).toBe(false);
    expect(BlockListResponse.safeParse({ items: [{ playerId: "b", at: 1, card: null }] }).success).toBe(true);
    const req = { requestId: "r", via: "code", side: "to", mineApproved: false, theirApproved: true, needsParent: true, expiresAt: 9, other: card };
    expect(FriendRequestListResponse.safeParse({ items: [req] }).success).toBe(true);
    expect(FriendRequestListResponse.safeParse({ items: [{ ...req, via: "bluetooth" }] }).success).toBe(false);
  });

  it("veri özeti yalnızca sayılar ve kendi kartı; başka alan kabul edilmez", () => {
    const base = {
      profile: { ageBand: "under_13", createdAt: 1, visibility: "private", card },
      consent: null,
      counts: { friends: 1, pendingRequests: 0, blocked: 0, visitsMade: 0, stickersReceived: 0, reportsFiled: 0, plansPublished: 0, backups: 0 },
      hasCloudSave: false,
    };
    expect(DataSummaryResponse.safeParse(base).success).toBe(true);
    expect(DataSummaryResponse.safeParse({ ...base, friends: [{ id: "x" }] }).success).toBe(false);
    expect(DataSummaryResponse.safeParse({ ...base, counts: { ...base.counts, friendIds: [] } }).success).toBe(false);
    expect(DataSummaryResponse.safeParse({ ...base, counts: { ...base.counts, friends: -1 } }).success).toBe(false);
  });

  it("`parent_approval_required` izin reddi sınıfındadır (istemci `denied` görür)", () => {
    expect(classifyWireError("parent_approval_required")).toBe("permission-denied");
    expect(classifyWireError("consent_required")).toBe("permission-denied");
    expect(classifyWireError("request_invalid")).toBe("failed-precondition");
  });
});
