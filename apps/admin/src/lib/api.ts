import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { collection, limit, onSnapshot, orderBy, query, type DocumentData, type QueryDocumentSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "./firebase";
import type { AppealRow, AuditRow, DecideInput, QueueItem, ReportRow } from "./types";

export type Unsub = () => void;

/** Returns the user if signed in with the `moderator` claim; otherwise null. */
export function watchModerator(cb: (user: User | null, reason?: "not_moderator") => void): Unsub {
  return onAuthStateChanged(auth, (user) => {
    if (!user) return cb(null);
    void user.getIdTokenResult(true).then(async (token) => {
      if (token.claims["moderator"] === true) cb(user);
      else {
        await signOut(auth);
        cb(null, "not_moderator");
      }
    });
  });
}

export async function login(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email, password);
}

export function logout(): Promise<void> {
  return signOut(auth);
}

function listen<T>(path: string, order: string, max: number, cb: (rows: T[]) => void, onError: (e: Error) => void): Unsub {
  const q = query(collection(db, path), orderBy(order, "asc"), limit(max));
  const map = (d: QueryDocumentSnapshot<DocumentData>): T => ({ id: d.id, ...d.data() }) as T;
  return onSnapshot(q, (snap) => cb(snap.docs.map(map)), onError);
}

export const watchQueue = (cb: (r: QueueItem[]) => void, err: (e: Error) => void): Unsub => listen<QueueItem>("moderationQueue", "enqueuedAt", 500, cb, err);
export const watchReports = (cb: (r: ReportRow[]) => void, err: (e: Error) => void): Unsub => listen<ReportRow>("reports", "createdAt", 1000, cb, err);
export const watchAppeals = (cb: (r: AppealRow[]) => void, err: (e: Error) => void): Unsub => listen<AppealRow>("appeals", "createdAt", 500, cb, err);
export const watchAudit = (cb: (r: AuditRow[]) => void, err: (e: Error) => void): Unsub =>
  listen<AuditRow>("auditLog", "at", 500, (rows) => cb(rows.reverse()), err);

// Writes happen only through server functions; the client cannot write to moderationQueue.
const decideFn = httpsCallable<DecideInput, { ok: boolean }>(functions, "moderationDecide");
const blockFn = httpsCallable<{ userId: string; reason: string }, { ok: boolean }>(functions, "moderationBlockUser");
const appealFn = httpsCallable<{ appealId: string; outcome: "upheld" | "overturned" }, { ok: boolean }>(functions, "moderationResolveAppeal");

const curateFn = httpsCallable<{ targetType: "plan" | "showcase"; targetId: string; curated: boolean; kidSafe?: boolean }, { curated: boolean; kidSafe: boolean }>(functions, "moderationCurate");

export const decide = (input: DecideInput) => decideFn(input).then((r) => r.data);
/** Curated selection (B5): only approved, public (adult) blueprint/showcase items; `kidSafe` = suitable for children (only these appear in Discover for under-13s). */
export const curate = (targetType: "plan" | "showcase", targetId: string, curated: boolean, kidSafe: boolean) => curateFn({ targetType, targetId, curated, kidSafe }).then((r) => r.data);
export const blockUser = (userId: string, reason: string) => blockFn({ userId, reason }).then((r) => r.data);
export const resolveAppeal = (appealId: string, outcome: "upheld" | "overturned") => appealFn({ appealId, outcome }).then((r) => r.data);
