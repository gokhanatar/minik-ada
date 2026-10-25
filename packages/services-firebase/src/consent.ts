import type { ConsentFeaturesWire, ConsentRecordWire } from "@minik/schema";
import type { ConsentFeatures, ConsentRecord } from "@minik/services";

/** Onay kapısı (docs/40 §1.7): onay verilmeden sunucuya oyuncu verisi yazılmaz. */
export interface ConsentGate {
  current(): ConsentRecord;
  allows(feature: keyof ConsentFeatures): boolean;
}

export const NO_CONSENT: ConsentRecord = { state: "none", features: { cloudSave: false, friends: false, stickers: false, publish: false } };

export class ConsentCache implements ConsentGate {
  private rec: ConsentRecord = NO_CONSENT;
  current(): ConsentRecord {
    return this.rec;
  }
  set(r: ConsentRecord): void {
    this.rec = r;
  }
  allows(feature: keyof ConsentFeatures): boolean {
    return this.rec.state === "granted" && this.rec.features[feature] === true;
  }
}

/** Servis arayüzündeki kısa adlar -> tel sözleşmesi adları (docs/33 §4 `ConsentRecord.features`). */
export function featuresToWire(f: ConsentFeatures): ConsentFeaturesWire {
  return { cloudSave: f.cloudSave, friendsVisit: f.friends, receiveStickers: f.stickers, publishPlans: f.publish };
}

export function featuresFromWire(w: ConsentFeaturesWire): ConsentFeatures {
  return { cloudSave: w.cloudSave, friends: w.friendsVisit, stickers: w.receiveStickers, publish: w.publishPlans };
}

/**
 * Tel durumu -> servis durumu. `pending_verification` ve `reconsent_required` ikisi de "çevrim içi özellikler henüz
 * kapalı, ebeveyn adımı bekleniyor" demektir (`pending`); onay `granted` olmadıkça hiçbir özellik açık sayılmaz.
 */
export function recordFromWire(w: ConsentRecordWire | null): ConsentRecord {
  if (!w) return NO_CONSENT;
  const state = w.state === "pending_verification" || w.state === "reconsent_required" ? "pending" : w.state;
  return { state, features: state === "granted" ? featuresFromWire(w.features) : NO_CONSENT.features };
}
