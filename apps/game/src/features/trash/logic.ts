import { TRASH_WARN } from "@minik/core";

/** Kutu HUD düğmesi: kutu boşken gizli, dolmak üzereyken sarı dikkat hali (sayaç/süre yok). */
export function slotState(count: number): { show: boolean; attention: boolean } {
  return { show: count > 0, attention: count >= TRASH_WARN };
}

/** Kayıttaki cihaz saatinden bağımsız olarak, damgasız öğe var mı (silme anı damgalanmalı mı). */
export function needsStamp(trash: readonly { wall?: number | undefined }[]): boolean {
  return trash.some((e) => e.wall === undefined);
}
