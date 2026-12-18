/**
 * The small surface the online layer exposes. This file contains no SDK: the World tab reads only
 * this; if the layer is not set up (default 1.0 build) it stays `null` and the buttons never appear.
 */
export type OnlinePanelName = "account" | "friends" | "visits" | "publish" | "guestbook" | "showcase" | "discover";

/** Online entries in the parent area (B3): all open behind the parent gate; none are in the child's HUD. */
export type OnlineParentEntry = "consent" | "friends" | "backups" | "data";

export interface OnlineHost {
  open(panel: OnlinePanelName): void;
  /** Whether this entry is offered in this build and with these flags (World draws only what is offered). */
  available(panel: OnlinePanelName): boolean;
  /**
   * Showcase photo sender (in photo mode review): a function if the showcase flag + layer + publishing permission are present (for under-13s the parent gate
   * is inside the function), otherwise null. The capture goes to this function; the server puts it into human review.
   */
  showcasePhoto(): ((jpeg: Uint8Array) => Promise<boolean>) | null;
  /** Parent entries that can be offered given the flags. */
  parentEntries(): readonly OnlineParentEntry[];
  /** `gateOpen`: whether the parent area's gate token is still valid (sub-panels do not ask again for light actions). */
  openParent(entry: OnlineParentEntry, gateOpen: () => boolean): void;
}

let host: OnlineHost | null = null;

export function getOnlineHost(): OnlineHost | null {
  return host;
}

export function setOnlineHost(h: OnlineHost | null): void {
  host = h;
}
