import Capacitor
import UIKit
class BootyViewController: CAPBridgeViewController {
 override open func capacitorDidLoad() { bridge?.registerPluginInstance(ProtectionPlugin()) }
 override func viewSafeAreaInsetsDidChange() {
  super.viewSafeAreaInsetsDidChange()
  let top = view.safeAreaInsets.top
  let bottom = view.safeAreaInsets.bottom
  webView?.evaluateJavaScript("document.documentElement.style.setProperty('--native-safe-top', '\(top)px');document.documentElement.style.setProperty('--native-safe-bottom', '\(bottom)px');", completionHandler: nil)
 }
}
