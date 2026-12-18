# ADR 0004 — Save container format and the native `Storage` plugin

- Status: accepted
- Date: 2026-10-01

## Context

`docs/39` defines the save container (`.mks`), the journal (`.mkj`) and the atomic write sequence at the byte level. Three details became clear during implementation.

## Decisions

1. **Digest functions are pure TypeScript.** CRC-32C, SHA-256, HMAC-SHA256 and HKDF are implemented inside core (WebCrypto is asynchronous and an environment API, so it does not belong in core). They are verified against known test vectors.
2. **Journal record bodies** deviate from `docs/39` §3.3 in two places:
   - `kind=1`: `[gestureId, gameMs, [[type, payload], ...], check, flags]` — `flags` bit0 is significant; **bit1 means the operation was pushed onto the undo stack**. Replay rebuilds the stack exactly; without this, an "undo" record written after the snapshot could not be replayed (the crash test found this bug).
   - `kind=4`: `[dir, gestureId, gameMs, check, stack, entry?]` — the redo record carries the redone entry. The redo stack lives in the session and is not saved; because the stack is empty when replaying after a snapshot, the record must be self-sufficient.
3. **The `Storage` port** separates writing from durability: `write(path, bytes, sync)`, `append(path, bytes, sync)`, `rename`, `syncDir`, `freeSpace`, `read`, `remove`, `list`, `stat`. The native implementation is the thin custom plugin `MinikStorage` (`packages/platform/native/{android,ios}`): Android `FileDescriptor.sync()` + `File.renameTo` + directory `FileChannel.force`; iOS `FileHandle.synchronize()` + `rename(2)` + directory `fsync` + directories excluded from backup. `IdbStorage` is for browser development (not used in production).

## Verification

`packages/testkit/src/save-crash.test.ts`: an in-memory store with a pessimistic durability model (unsynced writes and renames not followed by `syncDir` are lost on a crash; a partial append may survive). 150 random scenarios + each of the 90 crash points in a fixed scenario: the loaded state is always exactly the state of a committed seq, and no operation reported as durable is ever lost.

## Consequences

- Positive: the atomic-write invariant is proven by tests; the bridge cost is open to the Phase 2 measurement (base64).
- Negative: registering the iOS plugin with the App target happens when `apps/game` is set up (Phase 3); for now it is verified only with the Android build.

## Affected documents

`docs/39` §3.3–3.4, `docs/46` §3.8.
