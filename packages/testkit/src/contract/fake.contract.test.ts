import { FakeServer, FakeSyncService } from "../fake-server";
import { syncBackendContract, type BackendHarness } from "./sync-backend-contract";

/** The fake server is the reference implementation: the contract goes green here first. */
syncBackendContract("sahte sunucu", () => {
  let server: FakeServer | null = null;
  const h: BackendHarness = {
    attach(_id, device, env) {
      server ??= new FakeServer({ content: env.content, contentVersion: env.contentVersion });
      return new FakeSyncService({ server, content: env.content, contentVersion: env.contentVersion, device });
    },
  };
  return h;
});
