import { FakeServer } from "@minik/testkit";
import { syncBackendContract, type BackendHarness } from "@minik/testkit/contract";
import { ConsentCache } from "./consent";
import { FirebaseSyncService } from "./sync";
import { FakeServerRuntime } from "./testing/fake-server-runtime";

/**
 * Aynı SyncService sözleşmesi (testkit/contract) Firebase uygulamasına karşı.
 * 1) Sahte sunucu bağdaştırıcısıyla her zaman koşar (protokol mantığı, SDK yok).
 * 2) Emülatörle yalnızca `MINIK_FIREBASE_EMULATOR=1` ve ortam değişkenleri varsa koşar; yoksa atlanır.
 *    Emülatör, sunucu işlevlerinin (syncBegin, onSaveUploaded, syncResolve) dağıtıldığı yerel
 *    Firebase paketidir (docs/40 §3.12); gerçek projeye bağlanılmaz.
 */

const granted = () => {
  const c = new ConsentCache();
  c.set({ state: "granted", features: { cloudSave: true, friends: true, stickers: true, publish: false } });
  return c;
};

syncBackendContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", () => {
  let runtime: FakeServerRuntime | null = null;
  const consent = granted();
  const h: BackendHarness = {
    attach(_id, device, env) {
      runtime ??= new FakeServerRuntime(new FakeServer({ content: env.content, contentVersion: env.contentVersion }));
      return new FirebaseSyncService({ runtime, consent, device, content: env.content, contentVersion: env.contentVersion, ackTimeoutMs: 2_000 });
    },
  };
  return h;
});

const EMU = process.env["MINIK_FIREBASE_EMULATOR"] === "1";

syncBackendContract(
  "Firebase uygulaması / emülatör",
  async () => {
    // SDK yalnızca emülatör koşusunda yüklenir.
    const { createFirebaseRuntime } = await import("./runtime");
    const host = process.env["MINIK_FIREBASE_EMULATOR_HOST"] ?? "127.0.0.1";
    const runtime = createFirebaseRuntime({
      firebase: { apiKey: "emulator", authDomain: "localhost", projectId: process.env["MINIK_FIREBASE_PROJECT"] ?? "demo-minik", storageBucket: "demo-minik.appspot.com", appId: "emulator" },
      appCheck: { provider: "debug" },
      emulator: { host },
    });
    const consent = granted();
    const h: BackendHarness = {
      attach(_id, device, env) {
        return new FirebaseSyncService({ runtime, consent, device, content: env.content, contentVersion: env.contentVersion });
      },
      dispose: () => runtime.dispose(),
    };
    return h;
  },
  { skip: !EMU },
);
