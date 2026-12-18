import { describe, expect, it } from "vitest";
import { EmulatorVpcProvider, ExternalVpcProvider, parseWebhook, signWebhook, verifySignature, VpcUnavailableError, type VpcStartRequest } from "./index";

const SECRET = "gizli-test-degeri";
const req = (over: Partial<VpcStartRequest> = {}): VpcStartRequest => ({ uid: "u1", playerId: "p1", features: { cloudSave: true }, policyVersion: "1", ...over });

describe("webhook imzasi (HMAC-SHA256)", () => {
  const body = JSON.stringify({ uid: "u1", playerId: "p1", features: { cloudSave: true } });
  it("dogru imza gecer; bozuk govde, yanlis anahtar, bicimsiz imza reddedilir", () => {
    const sig = signWebhook(SECRET, body);
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
    expect(verifySignature(SECRET, body, sig)).toBe(true);
    expect(verifySignature(SECRET, body + " ", sig)).toBe(false);
    expect(verifySignature("baska", body, sig)).toBe(false);
    expect(verifySignature(SECRET, body, "abc")).toBe(false);
    expect(verifySignature(SECRET, body, "")).toBe(false);
  });
  it("gecerli imzali ama sema disi govde null; varsayilanlar uygulanir; fazladan alan reddedilir", () => {
    const parsed = parseWebhook(SECRET, body, signWebhook(SECRET, body));
    expect(parsed).toMatchObject({ uid: "u1", playerId: "p1", outcome: "approved", method: "vpc", policyVersion: "1" });
    const extra = JSON.stringify({ uid: "u1", playerId: "p1", ekstra: 1 });
    expect(parseWebhook(SECRET, extra, signWebhook(SECRET, extra))).toBeNull();
    expect(parseWebhook(SECRET, "yok", signWebhook(SECRET, "yok"))).toBeNull();
    expect(parseWebhook(SECRET, new TextEncoder().encode(body), signWebhook(SECRET, body))).not.toBeNull();
  });
});

describe("EmulatorVpcProvider (sahte; onay/ret senaryolu)", () => {
  const make = (now = { t: 1_000 }) => ({ now, p: new EmulatorVpcProvider({ secret: SECRET, nowMs: () => now.t, newId: (() => { let n = 0; return () => `s${++n}`; })() }) });

  it("varsayilan bekler; elle onay/ret; olay imzali ve dogrulanir", async () => {
    const { p } = make();
    const s = await p.start(req());
    expect(s).toMatchObject({ id: "vpc_m_s1", method: "emulator", url: null });
    expect(await p.status(s.id)).toBe("pending");
    const ev = p.resolve(s.id, "approved")!;
    expect(await p.status(s.id)).toBe("approved");
    expect(p.verifyWebhook(ev.body, ev.signature)).toMatchObject({ uid: "u1", playerId: "p1", sessionId: s.id, outcome: "approved", features: { cloudSave: true } });
    const s2 = await p.start(req());
    const denied = p.resolve(s2.id, "denied")!;
    expect(await p.status(s2.id)).toBe("denied");
    expect(p.verifyWebhook(denied.body, denied.signature)).toMatchObject({ outcome: "denied", features: {} });
    expect(p.resolve("yok", "approved")).toBeNull();
  });
  it("senaryolar ebeveyn e-postasi onekiyle secilir; oturum suresi dolar", async () => {
    const { p, now } = make();
    expect(await p.status((await p.start(req({ parentContact: "approve@ornek.com" }))).id)).toBe("approved");
    expect(await p.status((await p.start(req({ parentContact: "deny@ornek.com" }))).id)).toBe("denied");
    expect(await p.status((await p.start(req({ parentContact: "expire@ornek.com" }))).id)).toBe("expired");
    const s = await p.start(req());
    now.t += 8 * 86_400_000;
    expect(await p.status(s.id)).toBe("expired");
    expect(await p.status("bilinmeyen")).toBe("expired");
    // If the record stayed in another process, the state is derived from the session ID (Functions emulator).
    const other = make().p;
    expect(await other.status("vpc_a_x")).toBe("approved");
    expect(await other.status("vpc_d_x")).toBe("denied");
    expect(await other.status("vpc_m_x")).toBe("pending");
    expect(await other.status("vpc_e_x")).toBe("expired");
  });
});

describe("ExternalVpcProvider (bos bagdastirici iskeleti)", () => {
  it("saglayici secilene kadar start/status vpc_unavailable; webhook dogrulamasi saglayicidan bagimsiz hazir", async () => {
    const p = new ExternalVpcProvider({ webhookSecret: SECRET });
    await expect(p.start(req())).rejects.toBeInstanceOf(VpcUnavailableError);
    await expect(p.start(req())).rejects.toMatchObject({ reason: "not_configured" });
    await expect(p.status("x")).rejects.toMatchObject({ reason: "not_configured" });
    await expect(new ExternalVpcProvider({ webhookSecret: SECRET, apiBaseUrl: "https://vpc.example" }).start(req())).rejects.toMatchObject({ reason: "not_implemented" });
    const body = JSON.stringify({ uid: "u1", playerId: "p1" });
    expect(p.verifyWebhook(body, signWebhook(SECRET, body))).toMatchObject({ uid: "u1" });
    expect(p.verifyWebhook(body, signWebhook("baska", body))).toBeNull();
  });
});
