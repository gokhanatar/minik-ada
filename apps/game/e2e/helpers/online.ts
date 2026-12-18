import { expect, type Page } from "@playwright/test";
import type { Session } from "./game";
import { closePanels, dispatch, expectPanel, GATE_DIALOG, openParent, root, typeGateAnswer } from "./oynanis";

/**
 * Online layer e2e helpers (B3). Server-side scenarios run only when the Firebase EMULATOR is available
 * (`pnpm --filter @minik/server test:e2e-online`; never connects to a real project). "Other side" accounts come from the local actor server
 * (`packages/services-firebase/src/testing/e2e-actors.ts`).
 */

export const EMULATOR = process.env["MINIK_FIREBASE_EMULATOR"] === "1";
const ACTORS = `http://127.0.0.1:${process.env["MINIK_E2E_ACTOR_PORT"] ?? 5297}`;

export interface Actor {
  id: string;
  playerId: string;
  uid: string;
  /** Raw response on success; `Error("<class>:<reason>")` on server rejection. */
  call(name: string, data?: Record<string, unknown>): Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Returns without throwing on rejection. */
  tryCall(name: string, data?: Record<string, unknown>): Promise<{ ok: true; value: any } | { ok: false; http: string; reason: string }>; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Publishes an approved island snapshot visible to friends. */
  island(): Promise<void>;
  /** Enables the publishing scope (`publishPlans`) (B5). */
  enablePublish(): Promise<void>;
  /** Uploads an unnamed blueprint (Storage bucket + trigger); returns the blueprint ID. */
  uploadPlan(o?: { audience?: "friends" | "public"; category?: string }): Promise<string>;
  /** Uploads a showcase photo; returns the item ID. With `exif`, includes metadata (the server rejects it). */
  uploadPhoto(o?: { audience?: "friends" | "public"; kind?: "exif" }): Promise<string>;
}

async function post(path: string, body: unknown): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const res = await fetch(`${ACTORS}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json()) as unknown;
  if (!res.ok) throw new Error(`aktör sunucusu ${path}: ${res.status} ${JSON.stringify(json)}`);
  return json;
}

export async function newActor(o: { ageBand?: string; nickText?: string; country?: string; consent?: boolean } = {}): Promise<Actor> {
  const a = (await post("/actor", o)) as { id: string; playerId: string; uid: string };
  const tryCall: Actor["tryCall"] = async (name, data = {}) => post(`/actor/${a.id}/call`, { name, data });
  return {
    ...a,
    tryCall,
    async call(name, data) {
      const r = await tryCall(name, data);
      if (!r.ok) throw new Error(`${r.http}:${r.reason}`);
      return r.value;
    },
    async island() {
      await post(`/actor/${a.id}/island`, {});
    },
    async enablePublish() {
      await post(`/actor/${a.id}/consent`, { publish: true });
    },
    async uploadPlan(o = {}) {
      return ((await post(`/actor/${a.id}/plan`, o)) as { planId: string }).planId;
    },
    async uploadPhoto(o = {}) {
      return ((await post(`/actor/${a.id}/photo`, o)) as { entryId: string }).entryId;
    },
  };
}

/** Studio content: public, approved, curated blueprint (emulator admin write); returns the blueprint ID. */
export async function seedCuratedPlan(o: { kidSafe: boolean; category: string }): Promise<string> {
  return ((await post("/seed/curated", o)) as { planId: string }).planId;
}

/** Moderator session (custom claim `moderator`): decision on the blueprint/island queue. Only on the emulator actor server. */
export interface Moderator {
  call(name: string, data?: Record<string, unknown>): Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export async function newModerator(): Promise<Moderator> {
  const a = (await post("/moderator", {})) as { id: string };
  return {
    async call(name, data = {}) {
      const r = await post(`/actor/${a.id}/call`, { name, data });
      if (!r.ok) throw new Error(`${r.http}:${r.reason}`);
      return r.value;
    },
  };
}

export const AGE = '[data-online="agegate"]';
export const CONSENT = '[data-online="consent"]';
export const PARENT_FRIENDS = '[data-online="parent-friends"]';
export const BACKUPS = '[data-online="backups"]';
export const DATA = '[data-online="data"]';
export const REPORT = '[data-online="report"]';

/** Go to the online entry in the parent area (the gate must be open). */
export const parentEntry = (id: "consent" | "friends" | "backups" | "data") => `.minik-ui [data-entry="online.${id}"]`;

/**
 * Parent area -> Online permissions: on first use the neutral age screen (age 7 = under 13), parent verification
 * (on the emulator a fake provider: an `approve*` email approves), cloud backup + friends + sticker scopes. Ends with consent `granted`.
 */
export async function grantConsentViaParentArea(page: Page, scopes: readonly string[] = ["cloudSave", "friends", "stickers"]): Promise<void> {
  await openParent(page);
  await page.locator(parentEntry("consent")).click();
  await expect(page.locator(AGE)).toBeVisible();
  await page.locator(`${AGE} [data-age="7"]`).click();
  await page.locator(`${AGE} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toBeVisible();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-mode", "parent");
  await page.locator(`${CONSENT} [data-contact]`).fill("approve@aile.test");
  for (const s of scopes) await page.locator(`${CONSENT} [data-scope="${s}"]`).click();
  await page.locator(`${CONSENT} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-state", "pending");
  // Ask the provider: the fake provider approves, the server grants consent.
  await page.locator(`${CONSENT} [data-icon="icon.act.recent"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-state", "granted");
  await closePanels(page);
}

/**
 * Adult: Parent area -> Online permissions; age screen (age 30 = adult), self-consent on a SINGLE screen (no VPC); scopes are enabled.
 * Ends with consent `granted`.
 */
export async function grantConsentAsAdult(page: Page, scopes: readonly string[] = ["cloudSave", "friends", "stickers", "publish"]): Promise<void> {
  await openParent(page);
  await page.locator(parentEntry("consent")).click();
  await expect(page.locator(AGE)).toBeVisible();
  await page.locator(`${AGE} [data-age="30"]`).click();
  await page.locator(`${AGE} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-mode", "self");
  for (const s of scopes) await page.locator(`${CONSENT} [data-scope="${s}"]`).click();
  await page.locator(`${CONSENT} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-state", "granted");
  await closePanels(page);
}

/**
 * Puts a blueprint on the local blueprint shelf (SETUP: debug-origin commands): a finished 3-part creation, an optional free-text name
 * (written only when the `freeTextNames` relaxation is on), `blueprint.save`. Returns the blueprint ID.
 */
export async function seedPlan(page: Page, o: { name?: string } = {}): Promise<number> {
  if (o.name) await dispatch(page, "settings.set", { set: { relaxations: ["freeTextNames"] }, gate: "settings" });
  expect((await dispatch(page, "creation.create", { maxParts: 40 })).ok).toBe(true);
  const creation = await root(page, (r) => r.creations[r.creations.length - 1].id as number);
  for (const pos of [[64, 0, 64], [80, 0, 64], [64, 16, 64]]) {
    const r = await dispatch(page, "creation.addPart", { creation, ref: "part.prim.block_01", pos, yaw: 0 });
    expect(r, `parça eklenemedi: ${JSON.stringify(r)}`).toMatchObject({ ok: true });
  }
  expect(await dispatch(page, "creation.finish", { creation })).toMatchObject({ ok: true });
  if (o.name) expect(await dispatch(page, "creation.rename", { creation, name: o.name })).toMatchObject({ ok: true });
  const saved = await dispatch(page, "blueprint.save", { creation });
  expect(saved, `plan kaydedilemedi: ${JSON.stringify(saved)}`).toMatchObject({ ok: true });
  return root(page, (r) => r.blueprints[r.blueprints.length - 1].id as number);
}

/** World -> Blueprints tab -> Publish button (present when the online layer is set up) -> publish panel. */
export async function openPublish(page: Page): Promise<void> {
  await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
  await expectPanel(page, "world");
  await page.locator('.minik-ui .world .tabs [data-icon="icon.world.plan"]').click();
  await page.locator('.minik-ui [data-online-row="plans"] [data-icon="icon.world.share"]').click();
}

export const PUBLISH = '[data-online="publish"]';
export const GUESTBOOK = '[data-online="guestbook"]';
export const SHOWCASE = '[data-online="showcase"]';
export const DISCOVER = '[data-online="discover"]';

/** World -> Theme tab -> Weekly showcase button -> showcase panel (online layer + `online.challenge` flag). */
export async function openShowcase(page: Page): Promise<void> {
  await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
  await expectPanel(page, "world");
  await page.locator('.minik-ui .world .tabs [data-icon="icon.world.theme"]').click();
  await page.locator('.minik-ui [data-online-row="showcase"] [data-icon="icon.world.theme"]').click();
}

/** World -> bottom row Discover button -> Discover panel (`online.discover` flag). */
export async function openDiscover(page: Page): Promise<void> {
  await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
  await expectPanel(page, "world");
  await page.locator('.minik-ui [data-online-row="discover-bottom"] [data-icon="icon.world.discover"]').click();
}

/** The player's profile ID on the server (independent of the parent area, for verification only). */
export const myPlayerId = (page: Page): Promise<string> => root(page, (r) => r.meta.playerId as string);

/** Accepting a pending request from the parent area behind the parent gate: friendship `active`. */
export async function approveInParentArea(page: Page): Promise<void> {
  await openParent(page);
  await page.locator(parentEntry("friends")).click();
  await expect(page.locator(PARENT_FRIENDS)).toBeVisible();
  await expect(page.locator(`${PARENT_FRIENDS} [data-request]`)).toHaveCount(1);
  await page.locator(`${PARENT_FRIENDS} [data-request] [data-icon="confirm"]`).click();
  await expect(page.locator(`${PARENT_FRIENDS} [data-friend]`)).toHaveCount(1);
  await closePanels(page);
}

/** Friendship between the page (under 13) and an actor: the actor generates a code, the page enters it, both parents approve. */
export async function befriend(page: Page, b: Actor): Promise<void> {
  const code = (await b.call("parentCodeCreate")).code as string;
  await redeemCode(page, code);
  const req = (await b.call("friendRequestList")).items[0].requestId as string;
  expect(await b.call("friendResolve", { requestId: req, approve: true })).toEqual({ state: "pending_parent" });
  await closePanels(page);
  await approveInParentArea(page);
  expect((await b.call("friendList")).items.map((f: { friendId: string }) => f.friendId)).toEqual([await myPlayerId(page)]);
}

/** World -> Friends tab -> the given button (account, add friend, islands). */
export async function openWorldFriends(page: Page, button: "friends" | "visits" | "account"): Promise<void> {
  const icon = button === "friends" ? "icon.world.friends" : button === "visits" ? "icon.obj.visit" : "icon.nav.me";
  await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
  await expectPanel(page, "world");
  await page.locator('.minik-ui .world .tabs [data-icon="icon.world.friends"]').click();
  await page.locator(`.minik-ui [data-pane="friends"] [data-icon="${icon}"]`).click();
}

/** Friend request: the page enters the actor's parent code (codes are only generated/entered in the parent flow). */
export async function redeemCode(page: Page, code: string): Promise<void> {
  await openWorldFriends(page, "friends");
  await expect(page.locator('[data-online="friends"]')).toBeVisible();
  await page.locator('[data-online="friends"] [data-redeem]').fill(code);
  await page.locator('[data-online="friends"] .redeem [data-icon="confirm"]').click();
  await expect(page.locator('[data-online="friends"] [data-pending] [data-waiting]')).toHaveCount(1);
}

/** Fresh parent gate window (restore, account deletion): the question is solved. */
export async function passFreshGate(page: Page): Promise<void> {
  await expect(page.locator(GATE_DIALOG)).toBeVisible();
  await typeGateAnswer(page, GATE_DIALOG);
  await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
}

/** Failed (4xx/5xx) responses: adds to the message which endpoint the console "Failed to load resource" error came from. */
const failed = new WeakMap<Page, string[]>();
export function watchFailedResponses(page: Page): void {
  const list: string[] = [];
  failed.set(page, list);
  page.on("response", (r) => {
    if (r.status() < 400) return;
    // The body (function error: `{"error":{"message":"<reason>"}}`) is added to the message; if unreadable, only the status is written.
    void r.text().then(
      (t) => list.push(`${r.status()} ${r.request().method()} ${r.url()} ${t.slice(0, 160)}`),
      () => list.push(`${r.status()} ${r.request().method()} ${r.url()}`),
    );
  });
}
export const failedResponses = (page: Page): string[] => failed.get(page) ?? [];

/** Emulator endpoints (Auth, Functions, Firestore, Storage): loopback address, fixed ports. */
const EMULATOR_PORTS = new Set(["9099", "5001", "8080", "9199"]);

/**
 * Expected, self-resolving server responses (they show up in the console as "Failed to load resource"): right after a new guest identity,
 * the first `accountLink` returns `no_account` if it arrives before the Auth trigger writes the account document, and the client retries shortly after.
 */
const EXPECTED_FAILURES = [/\/accountLink .*"no_account"/];

/**
 * Console errors 0 and requests outside the game origin only to the LOCAL EMULATOR (real Firebase is never contacted). Every external request
 * outside the emulator is an error; failed responses are errors too, except the expected retry responses (`EXPECTED_FAILURES`).
 */
export function expectCleanOnline(s: Session, page?: Page): void {
  const failures = page ? failedResponses(page) : [];
  const unexpected = failures.filter((f) => !EXPECTED_FAILURES.some((re) => re.test(f)));
  // The console has one "Failed to load resource" line per failed response; the lines of expected ones are subtracted.
  let skip = failures.length - unexpected.length;
  const errors = s.errors.filter((e) => !(skip > 0 && /^Failed to load resource/.test(e) && (skip--, true)));
  expect(errors, `konsol hataları:\n${errors.join("\n")}\nbaşarısız yanıtlar:\n${unexpected.join("\n")}`).toEqual([]);
  expect(unexpected, `başarısız yanıtlar:\n${unexpected.join("\n")}`).toEqual([]);
  const stray = s.external.filter((u) => {
    const x = new URL(u);
    return !(x.hostname === "127.0.0.1" && EMULATOR_PORTS.has(x.port));
  });
  expect(stray, `emülatör dışı istekler:\n${stray.join("\n")}`).toEqual([]);
}
