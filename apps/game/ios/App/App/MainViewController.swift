import Capacitor
import UIKit

/// Bridge view controller: the native plugins (packages/platform/native/ios) are not npm packages, so
/// they are not picked up by the SPM scan; they are registered manually here once the bridge loads. Main.storyboard uses this class.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MinikStoragePlugin())
        bridge?.registerPluginInstance(MinikIapPlugin())
    }
}
