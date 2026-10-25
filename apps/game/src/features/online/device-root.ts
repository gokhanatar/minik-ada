import type { SaveRoot } from "@minik/schema";

/**
 * Senkron servisinin `device.setRoot(root)` çağrısının iki ayrı anlamı vardır (`packages/services-firebase/src/sync.ts`):
 *  1. GÖNDERİM ONAYI: yukarı itme başarılı olunca yalnızca eşzamanlama üst verisi (`meta.sync`: sürüm vektörü, son gönderilen `seq`) yazılır;
 *     içerik ve `seq` aynıdır. Sayfa yenilenmez, içeriğe dokunulmaz (oyuncu itme sürerken oynamış olabilir).
 *  2. ÇEKME / GERİ YÜKLEME / ÇATIŞMA SEÇİMİ: yeni bir kök gelir (`seq` ilerler ya da içerik değişir); bir sonraki doğal durakta uygulanır
 *     (`commitStaged`: şimdiki ada önce yerel yedeğe alınır, sayfa yenilenir).
 * Bu ikisini ayırmamak her başarılı gönderimden sonra sayfayı yeniletir ve itme sırasındaki yerel değişikliği geri alırdı.
 */
export type RootUpdate = { kind: "sync_meta"; sync: SaveRoot["meta"]["sync"] } | { kind: "stage"; root: SaveRoot };

export function classifyRootUpdate(current: SaveRoot, next: SaveRoot, stagePending: boolean): RootUpdate {
  // Bekleyen bir çekme varken gelen her güncelleme onun üstüne biner (aşamalı kök güncellenir).
  if (stagePending) return { kind: "stage", root: next };
  if (next.meta.playerId === current.meta.playerId && next.meta.seq === current.meta.seq) {
    return { kind: "sync_meta", sync: next.meta.sync };
  }
  return { kind: "stage", root: next };
}
