import type { ParentIdentitySource } from "../../../../../packages/services-firebase/src/ports";

/**
 * Parent identity collection (docs/40 §3.2 step 2; `FirebaseServicesDeps.parentIdentity`). The account belongs to the parent; Apple / Google /
 * email linking flows are NATIVE PLUGIN work (Capacitor plugin / system sheet) and cannot be built or
 * tested in this environment. Binding:
 *  1. If a native plugin exists (`plugin`), it is delegated to.
 *  2. Only on the Firebase EMULATOR (`VITE_FIREBASE_EMULATOR=1`): an unsigned fake Google identity accepted by the Auth emulator
 *     is produced (no real credentials or real provider); derived from the device ID, it is stable.
 *  3. Otherwise `null` (as if the user cancelled): linking becomes `denied`, the game continues locally.
 * This file contains no SDK and is loaded only from `compose.ts`.
 */

export function createParentIdentitySource(opts: { emulator: boolean; deviceId: string; plugin?: ParentIdentitySource | null }): ParentIdentitySource {
  return async (provider) => {
    if (opts.plugin) return opts.plugin(provider);
    if (!opts.emulator) return null;
    // The Auth emulator accepts an unsigned JSON `idToken` (`sub`, `email`); real Google is never contacted.
    const sub = `emu-${opts.deviceId.replace(/[^a-z0-9]/gi, "").slice(0, 24)}`;
    return { provider: "google", idToken: JSON.stringify({ sub, email: `${sub}@emulator.invalid`, email_verified: true }) };
  };
}
