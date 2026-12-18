/**
 * "Yakında" ("Coming soon") placeholders (product decision): features that need a server are visible in the game but
 * only say "Yakında" ("Coming soon") when pressed. There is no network or account code; this file is pure logic.
 * Build variables: `VITE_SOON_FEATURES` ("0" = no placeholders at all; on by default) and
 * `VITE_ONLINE` ("1" = the real online layer is active, the placeholders disappear).
 */

/** Build environment (`import.meta.env` fits); only two keys are read. */
export type SoonEnv = Readonly<Record<string, unknown>>;

const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Whether the placeholder buttons are shown. */
export function soonVisible(env: SoonEnv): boolean {
  if (s(env["VITE_SOON_FEATURES"]) === "0") return false;
  if (s(env["VITE_ONLINE"]) === "1") return false;
  return true;
}

/** Placeholder features: ID -> icon and label key. The placement (where it appears) is in the panels. */
export const SOON_FEATURES = [
  { id: "account", icon: "icon.nav.me", labelKey: "ui.online.account.title" },
  { id: "sync", icon: "icon.world.cloud", labelKey: "ui.soon.sync" },
  { id: "friends", icon: "icon.world.friends", labelKey: "ui.online.friends.title" },
  { id: "visits", icon: "icon.obj.visit", labelKey: "ui.online.visits.title" },
  { id: "guestbook", icon: "icon.world.guestbook", labelKey: "ui.soon.guestbook" },
  { id: "challenge", icon: "icon.world.theme", labelKey: "ui.soon.challenge" },
  { id: "discover", icon: "icon.world.discover", labelKey: "ui.soon.discover" },
  { id: "publish", icon: "icon.world.plan", labelKey: "ui.soon.publish" },
  { id: "share", icon: "icon.world.share", labelKey: "ui.soon.share" },
] as const;

export type SoonId = (typeof SOON_FEATURES)[number]["id"];

export const soonFeature = (id: SoonId) => SOON_FEATURES.find((f) => f.id === id)!;
