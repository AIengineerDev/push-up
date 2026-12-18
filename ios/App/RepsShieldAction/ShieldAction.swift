import ManagedSettings
import DeviceActivity
import Foundation
import UserNotifications

final class ShieldAction: ShieldActionDelegate {
 private static let lock=NSLock()
 private func unlock()->Bool {
  Self.lock.lock()
  defer { Self.lock.unlock() }
  guard var bank=ShieldBank.read() else{return false}
  let now=Date().timeIntervalSince1970
  guard bank.until<=now,(bank.borrowedSeconds ?? 0)==0,
        let offer=ShieldBank.offer(),offer.receipt==bank.receipt,
        now>=offer.time,now-offer.time<600,offer.seconds==bank.available else{return false}
  let seconds=offer.seconds==0 ? 60 : offer.seconds
  let end=Date().addingTimeInterval(Double(seconds))
  let fields:Set<Calendar.Component>=[.year,.month,.day,.hour,.minute,.second]
  let schedule=DeviceActivitySchedule(
   intervalStart:Calendar.current.dateComponents(fields,from:end.addingTimeInterval(-960)),
   intervalEnd:Calendar.current.dateComponents(fields,from:end),repeats:false)
  let name=DeviceActivityName("shield.pass."+UUID().uuidString)
  let center=DeviceActivityCenter()
  do {try center.startMonitoring(name,during:schedule)}catch{return false}
  // startMonitoring throws on failure. The activities list may still be stale here.
  guard let latest=ShieldBank.read(),latest.receipt==bank.receipt,latest.available==offer.seconds else{
   center.stopMonitoring([name]);return false
  }
  bank=latest
  if offer.seconds==0 {bank.borrowedSeconds=60} else {bank.debit(seconds)}
  bank.receipt=name.rawValue
  bank.acknowledged=false
  bank.until=end.timeIntervalSince1970
  guard bank.save() else{center.stopMonitoring([name]);return false}
  ManagedSettingsStore(named:ManagedSettingsStore.Name("booty")).clearAllSettings()
  return true
 }
 private func respond(to action: ManagedSettings.ShieldAction, completionHandler: @escaping (ShieldActionResponse) -> Void) {
  switch action {
  case .primaryButtonPressed:
   ShieldBank.requestWorkout()
   if #available(iOS 26.5, *) { completionHandler(.openParentalControlsApp);return }
   let center = UNUserNotificationCenter.current()
   let content = UNMutableNotificationContent()
   content.title = localized("Start a workout", "Начать тренировку", "Почати тренування")
   content.sound = .default
   content.body = localized("Tap to exercise or use Emergency unlock.", "Нажмите для тренировки или срочного доступа.", "Натисніть для тренування або термінового доступу.")
   let request=UNNotificationRequest(identifier:"exercise-launch",content:content,trigger:nil)
   center.add(request){ _ in completionHandler(.defer) }
  case .secondaryButtonPressed:
   if unlock(){completionHandler(.defer)}
   else if #available(iOS 26.5, *) {completionHandler(.openParentalControlsApp)}
   else {completionHandler(.none)}
  @unknown default: completionHandler(.none)
  }
 }
 override func handle(action: ManagedSettings.ShieldAction, for application: ApplicationToken, completionHandler: @escaping (ShieldActionResponse) -> Void) { respond(to: action, completionHandler: completionHandler) }
 override func handle(action: ManagedSettings.ShieldAction, for category: ActivityCategoryToken, completionHandler: @escaping (ShieldActionResponse) -> Void) { respond(to: action, completionHandler: completionHandler) }
 override func handle(action: ManagedSettings.ShieldAction, for webDomain: WebDomainToken, completionHandler: @escaping (ShieldActionResponse) -> Void) { respond(to: action, completionHandler: completionHandler) }
}

private func localized(_ en:String, _ ru:String, _ uk:String) -> String {
 switch ShieldBank.read()?.language {
 case "ru-RU": return ru
 case "uk-UA": return uk
 default: return en
 }
}
