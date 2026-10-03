import Capacitor
import UIKit

/// Köprü görünüm denetleyicisi: yerel eklentiler (packages/platform/native/ios) npm paketi olmadığı
/// için SPM taramasına girmez; köprü yüklenince burada elle kaydedilir. Main.storyboard bu sınıfı kullanır.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MinikStoragePlugin())
        bridge?.registerPluginInstance(MinikIapPlugin())
    }
}
