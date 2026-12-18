import { deleteApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { CustomProvider, initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import {
  connectAuthEmulator,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  linkWithCredential,
  OAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signOut,
  type AuthCredential,
} from "firebase/auth";
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, onSnapshot, query, where } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { connectStorageEmulator, getBytes, getStorage, ref, uploadBytes } from "firebase/storage";
import type { FirebaseRuntimeConfig } from "./config";
import { PortError, type AuthPort, type CallableName, type CallPort, type DocData, type DocPort, type FilePort, type ParentIdentity, type Runtime } from "./ports";

/**
 * Firebase modular SDK (v10+) -> narrow ports. This is the ONLY file that touches the SDK; the game loads this
 * package only through a dynamic import (docs/40 K12: no third-party SDK in the 1.0 bundle).
 */

const codeOf = (e: unknown): string => (typeof e === "object" && e !== null && typeof (e as { code?: unknown }).code === "string" ? (e as { code: string }).code : "internal");

function credentialOf(i: ParentIdentity): AuthCredential {
  switch (i.provider) {
    case "google":
      return GoogleAuthProvider.credential(i.idToken ?? null, i.accessToken ?? null);
    case "apple":
      return new OAuthProvider("apple.com").credential({ idToken: i.idToken ?? "", ...(i.rawNonce ? { rawNonce: i.rawNonce } : {}) });
    case "email_link":
      if (!i.email || !i.emailLink) throw new PortError("invalid-argument", "email_link");
      return EmailAuthProvider.credentialWithLink(i.email, i.emailLink);
  }
}

export interface FirebaseRuntime extends Runtime {
  app: FirebaseApp;
  appCheck: AppCheck;
  dispose(): Promise<void>;
}

export function createFirebaseRuntime(cfg: FirebaseRuntimeConfig): FirebaseRuntime {
  const emu = cfg.emulator;
  const host = emu?.host ?? "127.0.0.1";
  const c = cfg.appCheck;
  if (c.provider === "debug") (globalThis as Record<string, unknown>)["FIREBASE_APPCHECK_DEBUG_TOKEN"] = c.token ?? true;
  const name = cfg.appName ?? (emu ? "minik-emulator" : "[DEFAULT]");
  const app = getApps().find((a) => a.name === name) ?? initializeApp(cfg.firebase, name);

  // App Check: enforced mode on all products (docs/40 §3.10); set up BEFORE any product calls.
  const provider = c.provider === "custom" ? new CustomProvider({ getToken: c.getToken }) : new ReCaptchaEnterpriseProvider(c.provider === "recaptcha_enterprise" ? c.siteKey : "debug");
  const appCheck = initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: true });

  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);
  const fns = getFunctions(app, cfg.region ?? "europe-west1");
  if (emu) {
    connectAuthEmulator(auth, `http://${host}:${emu.authPort ?? 9099}`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, emu.firestorePort ?? 8080);
    connectStorageEmulator(storage, host, emu.storagePort ?? 9199);
    connectFunctionsEmulator(fns, host, emu.functionsPort ?? 5001);
  }

  const wrap = <T>(fn: () => Promise<T>): Promise<T> =>
    fn().catch((e: unknown) => {
      throw new PortError(codeOf(e), e instanceof Error ? e.message : undefined);
    });

  const authPort: AuthPort = {
    uid: () => auth.currentUser?.uid ?? null,
    isAnonymous: () => auth.currentUser?.isAnonymous ?? false,
    async ensureGuest() {
      if (auth.currentUser) return auth.currentUser.uid;
      return wrap(async () => (await signInAnonymously(auth)).user.uid);
    },
    async linkParent(identity) {
      const cred = credentialOf(identity);
      const user = auth.currentUser;
      if (!user) throw new PortError("unauthenticated");
      try {
        const r = await linkWithCredential(user, cred);
        return { uid: r.user.uid, existing: false };
      } catch (e) {
        // The identity is registered to another account: sign in to that parent account (second device / reinstall).
        if (codeOf(e) === "auth/credential-already-in-use") {
          const r = await wrap(() => signInWithCredential(auth, cred));
          return { uid: r.user.uid, existing: true };
        }
        throw new PortError(codeOf(e));
      }
    },
    signOut: () => wrap(() => signOut(auth)),
    refreshToken: () =>
      wrap(async () => {
        await auth.currentUser?.getIdToken(true);
      }),
    onChange: (fn) => onAuthStateChanged(auth, (u) => fn(u?.uid ?? null)),
  };

  const calls: CallPort = {
    call: (n: CallableName, data: unknown) => wrap(async () => (await httpsCallable(fns, n)(data)).data),
  };

  const files: FilePort = {
    put: (path, bytes, meta) =>
      wrap(async () => {
        await uploadBytes(ref(storage, path), bytes, {
          ...(meta?.contentType ? { contentType: meta.contentType } : {}),
          ...(meta?.customMetadata ? { customMetadata: { ...meta.customMetadata } } : {}),
        });
      }),
    get: (path, maxBytes) => wrap(async () => new Uint8Array(await getBytes(ref(storage, path), maxBytes))),
  };

  const asData = (d: unknown): DocData => d as DocData;
  const docs: DocPort = {
    get: (path) =>
      wrap(async () => {
        const s = await getDoc(doc(db, path));
        return s.exists() ? asData(s.data()) : null;
      }),
    list: (path, filter) =>
      wrap(async () => {
        const col = collection(db, path);
        const snap = await getDocs(filter ? query(col, where(filter.field, "==", filter.value)) : col);
        return snap.docs.map((d) => ({ id: d.id, data: asData(d.data()) }));
      }),
    watch: (path, onData) =>
      onSnapshot(
        doc(db, path),
        (s) => onData(s.exists() ? asData(s.data()) : null),
        () => {},
      ),
    watchList: (path, onData) =>
      onSnapshot(
        collection(db, path),
        (s) => onData(s.docs.map((d) => ({ id: d.id, data: asData(d.data()) }))),
        () => {},
      ),
  };

  const fetchOk = async (url: string): Promise<Response> => {
    const r = await fetch(url);
    if (!r.ok) throw new PortError(r.status === 404 ? "not-found" : "fetch-status-error", String(r.status));
    return r;
  };

  return {
    app,
    appCheck,
    auth: authPort,
    calls,
    files,
    docs,
    fetchBytes: (url) => wrap(async () => new Uint8Array(await (await fetchOk(url)).arrayBuffer())),
    fetchJson: (url) => wrap(async () => (await fetchOk(url)).json() as Promise<unknown>),
    nowMs: () => Date.now(),
    dispose: () => deleteApp(app),
  };
}
