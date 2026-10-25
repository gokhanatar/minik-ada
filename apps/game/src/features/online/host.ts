/**
 * Çevrim içi katmanın dışa açtığı küçük yüz. Bu dosya SDK içermez: Dünya sekmesi yalnızca
 * burayı okur; katman kurulmadıysa (varsayılan 1.0 derlemesi) `null` kalır ve düğmeler hiç çıkmaz.
 */
export type OnlinePanelName = "account" | "friends" | "visits" | "publish" | "guestbook";

/** Ebeveyn alanındaki çevrim içi girişler (B3): hepsi ebeveyn kapısı arkasından açılır, çocuk HUD'ında yoktur. */
export type OnlineParentEntry = "consent" | "friends" | "backups" | "data";

export interface OnlineHost {
  open(panel: OnlinePanelName): void;
  /** Bu giriş bu derlemede ve bayraklarda sunuluyor mu (Dünya yalnızca sunulanı çizer). */
  available(panel: OnlinePanelName): boolean;
  /** Bayraklara göre sunulabilen ebeveyn girişleri. */
  parentEntries(): readonly OnlineParentEntry[];
  /** `gateOpen`: ebeveyn alanının kapı belirteci hâlâ geçerli mi (alt panel hafif eylemlerde yeniden sormaz). */
  openParent(entry: OnlineParentEntry, gateOpen: () => boolean): void;
}

let host: OnlineHost | null = null;

export function getOnlineHost(): OnlineHost | null {
  return host;
}

export function setOnlineHost(h: OnlineHost | null): void {
  host = h;
}
