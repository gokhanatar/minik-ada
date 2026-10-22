import type { ConsentRecord } from "@minik/services";
import type { ConsentFeatures } from "@minik/services";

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
