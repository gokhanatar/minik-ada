import { createProfile, createRegistry, Store } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { FakeServer, loadRepoContent } from "@minik/testkit";
import { beforeAll, describe, expect, it } from "vitest";
import { FirebaseAccountService } from "./account";
import { ConsentCache } from "./consent";
import type { Runtime } from "./ports";
import { FirebaseSyncService } from "./sync";
import { FakeServerRuntime } from "./testing/fake-server-runtime";

/**
 * Wire contract conformance (docs/40 §3.2–3.4; `@minik/schema` sync-wire): the client uses the SAME schemas as the fake
 * server. If either side drifts to an old/different payload format, these tests (and the regular contract suite) break.
 */

const PLAYER = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
const DEVICE = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const CV = "1.0.0";

let content: ReturnType<typeof loadRepoContent>;
beforeAll(() => {
  content = loadRepoContent();
}, 120_000);

const granted = () => {
  const c = new ConsentCache();
  c.set({ state: "granted", features: { cloudSave: true, friends: false, stickers: false, publish: false } });
  return c;
};

describe("hesap bağlama yükü (accountLink)", () => {
  const svc = (rt: Runtime) =>
    new FirebaseAccountService({
      runtime: rt,
      playerId: PLAYER,
      deviceId: DEVICE,
      consent: granted(),
      parentIdentity: async (provider) => ({ provider, idToken: "t" }),
      profile: () => ({ ageBand: "adult", nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [0, 0, 0] }),
    });

  it("ACC-C03/C04: ilk bağlama playerId'yi korur; başka uid aynı kimlikle bağlarsa rekeyed ve istemci kimliği günceller", async () => {
    const server = new FakeServer({ content, contentVersion: CV });
    const a = svc(new FakeServerRuntime(server, { uid: "uid-a" }));
    expect(await a.linkWithParent("google")).toEqual({ ok: true, value: { playerId: PLAYER, rekeyed: false, hadCloudSave: false } });
    expect(a.getLocalIdentity().playerId).toBe(PLAYER);
    const b = svc(new FakeServerRuntime(server, { uid: "uid-b" }));
    const r = await b.linkWithParent("google");
    expect(r.ok && r.value.rekeyed).toBe(true);
    expect(r.ok && r.value.playerId).not.toBe(PLAYER);
    expect(b.getLocalIdentity().playerId).toBe(r.ok ? r.value.playerId : "");
    // Same uid on a second device: same profile.
    const a2 = svc(new FakeServerRuntime(server, { uid: "uid-a" }));
    expect(await a2.linkWithParent("google")).toEqual({ ok: true, value: { playerId: PLAYER, rekeyed: false, hadCloudSave: false } });
  });

  it("sunucu yanıtı sözleşmeye uymazsa hata verir (sessiz varsayılan yok)", async () => {
    const rt = new FakeServerRuntime(new FakeServer({ content, contentVersion: CV }), { uid: "uid-a" });
    const drift = Object.assign(Object.create(rt) as Runtime, { calls: { call: async () => ({ playerId: PLAYER }) } });
    expect(await svc(drift).linkWithParent("google")).toMatchObject({ ok: false });
  });
});

describe("senkron yükü (syncBegin / syncResolve / yedekler)", () => {
  function device(): { sync: (rt: Runtime) => FirebaseSyncService } {
    let store = new Store(createRegistry(), createProfile({ playerId: PLAYER, deviceId: DEVICE, createdAt: 1_790_000_000_000, seed: 7, contentVersion: CV, appBuild: 1, manifestHash: "t" }), { content });
    return {
      sync: (runtime) =>
        new FirebaseSyncService({
          runtime,
          consent: granted(),
          content,
          contentVersion: CV,
          ackTimeoutMs: 500,
          device: { getRoot: (): SaveRoot => store.getRoot(), setRoot: (r) => (store = new Store(createRegistry(), r, { content })) },
        }),
    };
  }

  it("eski (sunucu biçimli) istek sahte sunucuda reddedilir; istemci isteği kabul edilir", async () => {
    const server = new FakeServer({ content, contentVersion: CV });
    const old = { requestId: "req-old-0001", deviceId: DEVICE, platform: "ios", seq: 1, vv: { [DEVICE]: 1 } };
    expect(await server.syncBegin(old)).toMatchObject({ ok: false, error: { code: "invalid" } });
    const d = device();
    expect(await d.sync(new FakeServerRuntime(server)).syncNow("manual")).toEqual({ ok: true, value: { status: "pushed" } });
  });

  it("sunucu yanıtı eski kararlarla (push/pull/up_to_date) dönerse istemci hataya düşer ve yerel kayıt değişmez", async () => {
    const rt = new FakeServerRuntime(new FakeServer({ content, contentVersion: CV }));
    const drift = Object.assign(Object.create(rt) as Runtime, { calls: { call: async () => ({ decision: "push", uploadPath: "saves/x/incoming/y-1.minik", downloadPath: null, maxBytes: 1 }) } });
    const d = device();
    const s = d.sync(drift);
    const r = await s.syncNow("manual");
    expect(r.ok).toBe(false);
    expect(s.getState()).toBe("error");
  });

  it("çatışma çözümü ve yedek yükleri sunucu şemasından geçer (remote -> server eşlemesi)", async () => {
    const server = new FakeServer({ content, contentVersion: CV });
    const rt = new FakeServerRuntime(server);
    const seen: Array<{ name: string; data: unknown }> = [];
    const spy = Object.assign(Object.create(rt) as Runtime, { calls: { call: async (name: string, data: unknown) => (seen.push({ name, data }), rt.calls.call(name as never, data)) } });
    const s = device().sync(spy);
    expect(await s.syncNow("manual")).toEqual({ ok: true, value: { status: "pushed" } });
    expect(await s.listCloudBackups()).toEqual({ ok: true, value: [] });
    expect(seen.map((x) => x.name)).toEqual(["syncBegin", "backupList"]);
    // A byte-identical raw file exists on the server: very short requests are outside the schema.
    expect(await server.backupRestore(PLAYER, {})).toMatchObject({ ok: false, error: { code: "invalid" } });
    expect(await server.syncResolve(PLAYER, { requestId: "req-res-0001", deviceId: DEVICE, seq: 1, choice: "remote" })).toMatchObject({ ok: false, error: { code: "invalid" } });
  });
});
