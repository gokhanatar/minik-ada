import { TRASH_WARN } from "@minik/core";

/** Bin HUD button: hidden while the bin is empty, a yellow attention state when nearly full (no counter/time). */
export function slotState(count: number): { show: boolean; attention: boolean } {
  return { show: count > 0, attention: count >= TRASH_WARN };
}

/** Whether there are unstamped items, regardless of the device clock in the save (whether the deletion moment needs a stamp). */
export function needsStamp(trash: readonly { wall?: number | undefined }[]): boolean {
  return trash.some((e) => e.wall === undefined);
}
