/**
 * Çevrim içi katmanın dışa açtığı küçük yüz. Bu dosya SDK içermez: Dünya sekmesi yalnızca
 * burayı okur; katman kurulmadıysa (varsayılan 1.0 derlemesi) `null` kalır ve düğmeler hiç çıkmaz.
 */
export type OnlinePanelName = "account" | "friends" | "visits";

export interface OnlineHost {
  open(panel: OnlinePanelName): void;
}

let host: OnlineHost | null = null;

export function getOnlineHost(): OnlineHost | null {
  return host;
}

export function setOnlineHost(h: OnlineHost | null): void {
  host = h;
}
