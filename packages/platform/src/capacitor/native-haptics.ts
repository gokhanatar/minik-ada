import { Capacitor, registerPlugin } from "@capacitor/core";
import type { HapticPattern, HapticPulse, HapticsBackend } from "../haptics";

/**
 * Yerel titreşim (docs/19 §3.10): stok `@capacitor/haptics` eklentisinin yerel tarafı (JS köprüsü adla
 * kaydedilir; paket uygulamaya eklenmeden `isAvailable` false döner). iOS'ta darbe / bildirim / seçim
 * üreteçleri, Android'de eklentinin eşdeğer süreli titreşimleri. Darbeler arası bekleme JS'te uygulanır.
 */

interface HapticsPlugin {
  impact(o: { style: "LIGHT" | "MEDIUM" | "HEAVY" }): Promise<void>;
  notification(o: { type: "SUCCESS" | "WARNING" | "ERROR" }): Promise<void>;
  selectionStart(): Promise<void>;
  selectionChanged(): Promise<void>;
  selectionEnd(): Promise<void>;
}

const haptics = registerPlugin<HapticsPlugin>("Haptics");

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function pulse(p: HapticPulse): Promise<void> {
  switch (p) {
    case "light":
      return haptics.impact({ style: "LIGHT" });
    case "medium":
      return haptics.impact({ style: "MEDIUM" });
    case "heavy":
      return haptics.impact({ style: "HEAVY" });
    case "success":
      return haptics.notification({ type: "SUCCESS" });
    case "warning":
      return haptics.notification({ type: "WARNING" });
    case "error":
      return haptics.notification({ type: "ERROR" });
    case "select":
      await haptics.selectionStart();
      await haptics.selectionChanged();
      return haptics.selectionEnd();
  }
}

export class NativeHaptics implements HapticsBackend {
  constructor(private readonly sleep: (ms: number) => Promise<void> = wait) {}

  isAvailable(): boolean {
    return Capacitor.isPluginAvailable("Haptics");
  }

  async play(pattern: HapticPattern): Promise<void> {
    for (const x of pattern) {
      if (typeof x === "number") {
        if (x > 0) await this.sleep(x);
      } else {
        await pulse(x);
      }
    }
  }
}
