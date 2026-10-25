import { describe, expect, it } from "vitest";
import { PlanItemWire, PlanListRequest, PlanListResponse, PlanUnpublishRequest, planIncomingPath, planPublishedPath, planRejectKind, PLAN_ID_RE } from "./plan-wire";

describe("plan yayını tel sözleşmesi (B4)", () => {
  it("yükleme yolu ve plan kimliği biçimi (Storage kuralıyla aynı)", () => {
    expect(planIncomingPath("pid", "planAAAA1")).toBe("plans-incoming/pid/planAAAA1.minikplan");
    expect(planPublishedPath("planAAAA1")).toBe("plans/planAAAA1/plan.minikplan");
    for (const ok of ["planAAAA", "a_b-c_d-e", "x".repeat(40)]) expect(PLAN_ID_RE.test(ok), ok).toBe(true);
    for (const bad of ["kisa", "../etc/passwd", "plan ile bosluk", "x".repeat(41), "plan.dot.1"]) expect(PLAN_ID_RE.test(bad), bad).toBe(false);
  });

  it("istekler katı: bilinmeyen alan ve kapsam reddedilir", () => {
    expect(PlanListRequest.safeParse({ scope: "mine" }).success).toBe(true);
    expect(PlanListRequest.safeParse({ scope: "friends" }).success).toBe(true);
    expect(PlanListRequest.safeParse({ scope: "public" }).success).toBe(false);
    expect(PlanListRequest.safeParse({ scope: "mine", playerId: "x" }).success).toBe(false);
    expect(PlanUnpublishRequest.safeParse({ planId: "planAAAA1" }).success).toBe(true);
    expect(PlanUnpublishRequest.safeParse({ planId: "x" }).success).toBe(false);
    expect(PlanUnpublishRequest.safeParse({ planId: "planAAAA1", force: true }).success).toBe(false);
  });

  it("yanıt öğesi: ret yalnızca kategori (ham kod sızmaz); bilinmeyen alan reddedilir; küçük resim/mesh alanı yok", () => {
    const base = { planId: "planAAAA1", ownerId: "p1", status: "approved", audience: "friends", parts: 3, publishedAt: 1 };
    expect(PlanItemWire.safeParse(base).success).toBe(true);
    expect(PlanItemWire.safeParse({ ...base, status: "rejected", reason: "name" }).success).toBe(true);
    expect(PlanItemWire.safeParse({ ...base, status: "rejected", reason: "name_blocked" }).success).toBe(false);
    expect(PlanItemWire.safeParse({ ...base, status: "yayinda" }).success).toBe(false);
    expect(PlanItemWire.safeParse({ ...base, thumb: "data:image/png;base64,AAAA" }).success).toBe(false);
    expect(PlanItemWire.safeParse({ ...base, storagePath: "plans/x/plan.minikplan" }).success).toBe(false);
    expect(PlanListResponse.safeParse({ items: [base] }).success).toBe(true);
  });

  it("sunucu ret kodu -> kategori (bilinmeyen = plan; moderatör reddi kodsuz = review)", () => {
    expect(planRejectKind("name_blocked")).toBe("name");
    expect(planRejectKind("name_not_allowed")).toBe("name");
    expect(planRejectKind("rate_limited")).toBe("limit");
    expect(planRejectKind("account_too_new")).toBe("limit");
    expect(planRejectKind("plan_id_taken")).toBe("limit");
    expect(planRejectKind("consent_required")).toBe("consent");
    expect(planRejectKind("public_not_allowed")).toBe("consent");
    expect(planRejectKind("over_budget")).toBe("plan");
    expect(planRejectKind("schema")).toBe("plan");
    expect(planRejectKind("zzz")).toBe("plan");
    expect(planRejectKind(undefined)).toBe("review");
  });
});
