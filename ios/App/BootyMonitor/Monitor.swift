import DeviceActivity
import Foundation
class Monitor: DeviceActivityMonitor {
 override func eventDidReachThreshold(_ event: DeviceActivityEvent.Name, activity: DeviceActivityName) {
  guard BootyPolicy.defaults.string(forKey: "generation") == activity.rawValue else { return }
  BootyPolicy.endPass()
 }
 override func intervalDidEnd(for activity: DeviceActivityName) {
  if activity.rawValue.hasPrefix("shield.pass."),let bank=ShieldBank.read(),bank.receipt==activity.rawValue,bank.until>0,bank.until<=Date().timeIntervalSince1970+1 {
   if BootyPolicy.defaults.double(forKey:"passUntil")<=bank.until+1 {BootyPolicy.endPass()}
   return
  }
  guard BootyPolicy.defaults.string(forKey: "generation") == activity.rawValue else { return }
  BootyPolicy.endPass()
 }
}
