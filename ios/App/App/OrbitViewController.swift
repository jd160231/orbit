import UIKit
import Capacitor

class OrbitViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(OrbitStorePlugin())
    }
}
