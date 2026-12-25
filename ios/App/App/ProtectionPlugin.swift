import Capacitor
import UserNotifications
import AVFoundation
import FamilyControls
import ManagedSettings
import DeviceActivity
import SwiftUI

@objc(ProtectionPlugin)
public class ProtectionPlugin: CAPPlugin, CAPBridgedPlugin {
 public let identifier = "ProtectionPlugin"
 public let jsName = "Protection"
 public let pluginMethods: [CAPPluginMethod] = ["setLanguage", "coachVoices", "reviewRules", "syncBank", "coach", "exerciseAlerts", "status", "authorize", "pickApps", "configure", "activatePass", "blockNow", "stop"].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }
 private var selection: FamilyActivitySelection {
  get { guard let data = BootyPolicy.defaults.data(forKey: "selection"), let value = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) else { return FamilyActivitySelection() }; return value }

 }
 private var approved: Bool {
  let status = AuthorizationCenter.shared.authorizationStatus
  if #available(iOS 26.4, *), status == .approvedWithDataAccess { return true }
  return status == .approved
 }
 private func result() -> JSObject {
  let approved = self.approved
  let bank=ShieldBank.read()
  if let bank,bank.until>Date().timeIntervalSince1970,approved,BootyPolicy.defaults.bool(forKey:"enabled"),
     DeviceActivityCenter().activities.contains(DeviceActivityName(bank.receipt)) {
   BootyPolicy.defaults.set(bank.receipt, forKey:"generation")
   BootyPolicy.defaults.set(bank.until, forKey:"passUntil")
  }
  let until = BootyPolicy.defaults.double(forKey: "passUntil")
  let now = Date().timeIntervalSince1970
  if approved && BootyPolicy.defaults.bool(forKey: "enabled") {
   let generation = BootyPolicy.defaults.string(forKey: "generation")
   // Never keep an expired, unmonitored or legacy hour-long exemption.
   if until <= now || until > now + 301 || generation == nil ||
      (now - BootyPolicy.defaults.double(forKey:"passStarted") > 5 && !DeviceActivityCenter().activities.contains(DeviceActivityName(generation ?? ""))) {
    BootyPolicy.endPass()
   }
  }
  let saved = selection
  let all = BootyPolicy.defaults.bool(forKey: "allApps")
  let enabled = approved && BootyPolicy.defaults.bool(forKey: "enabled")
  let active = BootyPolicy.defaults.double(forKey: "passUntil") > now
  let shield = BootyPolicy.store.shield
  let appsMatch = (shield.applications ?? []) == (all ? [] : saved.applicationTokens)
  let groupsMatch: Bool
  switch shield.applicationCategories {
  case .all(let excluded)?: groupsMatch = all && excluded.isEmpty
  case .specific(let categories, let excluded)?: groupsMatch = !all && excluded.isEmpty && categories == saved.categoryTokens
  default: groupsMatch = !all && saved.categoryTokens.isEmpty
  }
  let missing = !all && saved.applicationTokens.isEmpty && saved.categoryTokens.isEmpty
  let issue = enabled && (missing || (!active && !(appsMatch && groupsMatch)))
  return ["bank": bank.map{ $0.acknowledged ? JSObject() : self.bankStatus($0) } ?? JSObject(), "ruleIssue": issue, "canReview": true, "lastRequestId": BootyPolicy.defaults.string(forKey: "requestId") ?? "", "available": true, "authorized": approved, "enabled": enabled && !issue, "configured": enabled, "selectedCount": selection.applicationTokens.count + selection.categoryTokens.count, "allApps": BootyPolicy.defaults.bool(forKey: "allApps"), "passUntil": BootyPolicy.defaults.double(forKey: "passUntil") * 1000]
 }
 @objc func setLanguage(_ call: CAPPluginCall) {
  let lang = call.getString("language") ?? "en-US"
  BootyPolicy.defaults.set(lang, forKey:"app.language")
  call.resolve()
 }
 private func availableVoices(_ language: String) -> [AVSpeechSynthesisVoice] {
  let prefix = String(language.prefix(2)) + "-"
  let voices = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.hasPrefix(prefix) && !$0.voiceTraits.contains(.isNoveltyVoice) && !$0.voiceTraits.contains(.isPersonalVoice) }
  func score(_ voice: AVSpeechSynthesisVoice) -> Int {
   let quality = voice.quality == .premium ? 100 : voice.quality == .enhanced ? 50 : 0
   return quality + (voice.language == language ? 200 : 0)
  }
  return voices.sorted { score($0) > score($1) }
 }
 @objc func coachVoices(_ call: CAPPluginCall) {
  DispatchQueue.main.async {
   let voices = self.availableVoices(call.getString("language") ?? "en-US")
   call.resolve(["voices": voices.map { voice in
    let quality = voice.quality == .premium ? " · Premium" : voice.quality == .enhanced ? " · Enhanced" : ""
    return ["id": voice.identifier, "name": voice.name + " (" + voice.language + ")" + quality]
   }])
  }
 }
 private lazy var speaker: AVSpeechSynthesizer = {
  let voice = AVSpeechSynthesizer()
  voice.usesApplicationAudioSession = true
  return voice
 }()
 private var coachClip:AVAudioPlayer?
 private var audioActive = false
 @objc func coach(_ call: CAPPluginCall) {
  DispatchQueue.main.async {
   let session = AVAudioSession.sharedInstance()
   self.coachClip?.stop()
   self.coachClip=nil
   guard let phrase = call.getString("phrase"), !phrase.isEmpty else {
    self.speaker.stopSpeaking(at: .immediate)
    if self.audioActive {
     try? session.setActive(false, options: .notifyOthersOnDeactivation)
     self.audioActive = false
    }
    call.resolve()
    return
   }
   guard UIApplication.shared.applicationState == .active else { call.resolve(); return }
   do {
    // Reassert playback after WebKit configures the camera capture session.
    try session.setCategory(.playback, mode: .spokenAudio, options: [.mixWithOthers])
    try session.setActive(true)
    self.audioActive = true
   } catch {
    call.reject("Coach audio could not start. " + error.localizedDescription)
    return
   }
   if self.speaker.isSpeaking { self.speaker.stopSpeaking(at: .immediate) }
   if let clip=call.getString("clip") {
    guard clip.range(of:"^/coach/[0-9a-f]{24}[.]mp3$",options:.regularExpression) != nil,
          let root=Bundle.main.resourceURL,
          let player=try? AVAudioPlayer(contentsOf:root.appendingPathComponent("public"+clip)),
          player.play() else {call.reject("Coach clip unavailable");return}
    self.coachClip=player
    call.resolve(["voice":"ElevenLabs","volume":Double(session.outputVolume),"route":session.currentRoute.outputs.first?.portName ?? "iPhone"])
    return
   }
   let line = AVSpeechUtterance(string: phrase)
   let language = call.getString("language") ?? "en-US"
   let voices = self.availableVoices(language)
   let preferred: AVSpeechSynthesisVoiceGender = call.getString("gender") == "male" ? .male : .female
   guard let chosen = voices.first(where: { $0.identifier == call.getString("voiceId") }) ?? voices.first(where: { $0.gender == preferred }) ?? voices.first ?? AVSpeechSynthesisVoice(language: language) else {
    call.reject("Install a voice for " + language + " in Settings.")
    return
   }
   line.voice = chosen
   line.rate = AVSpeechUtteranceDefaultSpeechRate
   line.volume = 1
   self.speaker.speak(line)
   call.resolve(["voice": chosen.name, "volume": Double(session.outputVolume), "route": session.currentRoute.outputs.first?.portName ?? "iPhone"])
  }
 }
 @objc func reviewRules(_ call: CAPPluginCall) {
  DispatchQueue.main.async {
   guard let presenter = self.bridge?.viewController, presenter.presentedViewController == nil else { call.reject("Close the current screen first."); return }
   let status = self.result()
   let rules = RuleReview(saved: self.selection, all: BootyPolicy.defaults.bool(forKey: "allApps"),
    applied: BootyPolicy.store.shield.applications ?? [],
    warning: status["ruleIssue"] as? Bool == true,
    enabled: status["configured"] as? Bool == true,
    pass: BootyPolicy.defaults.double(forKey: "passUntil") > Date().timeIntervalSince1970)
   presenter.present(UIHostingController(rootView: rules), animated: true)
   call.resolve()
  }
 }
 @objc func syncBank(_ call: CAPPluginCall) {
  DispatchQueue.main.async {
   var bank=ShieldBank.read() ?? ShieldBank()
   if !bank.acknowledged && call.getString("receipt") != bank.receipt {
    call.resolve(self.bankStatus(bank))
    return
   }
   bank.acknowledged=true
   bank.borrowedSeconds=nil
   bank.language=BootyPolicy.defaults.string(forKey:"app.language") ?? "en-US"
   guard let raw=call.getString("creditsJSON"),
    let credits=try? JSONDecoder().decode([ShieldBank.Credit].self,from:Data(raw.utf8)),
    credits.allSatisfy({$0.seconds >= 0 && !$0.id.isEmpty}) else {
     call.reject("Invalid bank data");return
   }
   bank.credits=credits.filter{$0.seconds>0}.map{
    ShieldBank.Credit(id:$0.id,seconds:$0.seconds,expires:$0.expires/1000)
   }.sorted{$0.expires<$1.expires}
   if bank.save(){call.resolve()}else{call.reject("Bank sync unavailable")}
  }
 }
 private func bankStatus(_ bank:ShieldBank)->JSObject {
  ["receipt":bank.receipt,"borrowedSeconds":bank.borrowedSeconds ?? 0,"credits":bank.credits.map{["id":$0.id,"seconds":$0.seconds] as JSObject}]
 }
 @objc func exerciseAlerts(_ call: CAPPluginCall) {
  UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, _ in
   if granted { call.resolve(["granted":true]) }
   else { call.reject("Enable notifications for Reps Before Apps in iPhone Settings, then try again.") }
  }
 }
 @objc func status(_ call: CAPPluginCall) {
  let center = UNUserNotificationCenter.current()
  if call.getBool("consumeLaunch") == true {
   center.removePendingNotificationRequests(withIdentifiers: ["exercise-launch"])
   center.removeDeliveredNotifications(withIdentifiers: ["exercise-launch"])
  }
  center.getNotificationSettings { settings in
   DispatchQueue.main.async {
    var status = self.result()
    if call.getBool("consumeLaunch") == true { status["startCounter"] = ShieldBank.consumeWorkout() }
    status["alerts"] = settings.authorizationStatus == .authorized && settings.alertSetting == .enabled && settings.alertStyle != .none
    status["askAlerts"] = settings.authorizationStatus == .notDetermined
    if #available(iOS 26.5, *) { status["directLaunch"] = true } else { status["directLaunch"] = false }
    call.resolve(status)
   }
  }
 }
 @objc func authorize(_ call: CAPPluginCall) { Task { @MainActor in do { try await AuthorizationCenter.shared.requestAuthorization(for: .individual); call.resolve(self.result()) } catch { call.reject("Screen Time authorization was not granted: \(error.localizedDescription)") } } }
 @objc func pickApps(_ call: CAPPluginCall) {
  DispatchQueue.main.async {
   guard self.approved else { call.reject("Authorize Screen Time first."); return }
   guard BootyPolicy.defaults.double(forKey: "passUntil") <= Date().timeIntervalSince1970 else { call.reject("End the active pass before changing apps."); return }
   guard let presenter = self.bridge?.viewController, presenter.presentedViewController == nil else { call.reject("Another screen is open. Close it and try again."); return }
   let view = AppSelectionView(selection: self.selection, cancel: {
    presenter.dismiss(animated: true)
    call.resolve(self.result())
   }) { selected in
    guard !selected.applicationTokens.isEmpty || !selected.categoryTokens.isEmpty else {
     self.bridge?.viewController?.dismiss(animated: true)
     call.reject("Choose at least one app or category. Use Unblock all apps to turn off protection.")
     return
    }
    // Saving an explicit list always returns to selected-app mode.
    guard let data = try? JSONEncoder().encode(selected),
          let decoded = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data),
          decoded.applicationTokens == selected.applicationTokens,
          decoded.categoryTokens == selected.categoryTokens else {
     presenter.dismiss(animated: true)
     call.reject("Could not save these apps. Try choosing individual apps again.")
     return
    }
    BootyPolicy.defaults.set(data, forKey: "selection")
    BootyPolicy.defaults.set(false, forKey: "allApps")
    self.bridge?.viewController?.dismiss(animated: true)
    if BootyPolicy.defaults.bool(forKey: "enabled") { BootyPolicy.apply() }
    call.resolve(self.result())
   }
   let host = UIHostingController(rootView: view); host.isModalInPresentation = true
   presenter.present(host, animated: true)
  }
 }
 @objc func configure(_ call: CAPPluginCall) {
  DispatchQueue.main.async {
   guard self.approved else { call.reject("Authorize Screen Time first."); return }
   guard BootyPolicy.defaults.double(forKey: "passUntil") <= Date().timeIntervalSince1970 else { call.reject("End the active pass before changing protection."); return }
   let all = call.getBool("allApps") ?? false
   guard all || !self.selection.applicationTokens.isEmpty || !self.selection.categoryTokens.isEmpty else { call.reject("Choose apps first."); return }
   BootyPolicy.defaults.set(all, forKey: "allApps")
   BootyPolicy.defaults.set(call.getBool("enabled") ?? true, forKey: "enabled")
   BootyPolicy.apply(); call.resolve(self.result())
  }
 }
 @objc func activatePass(_ call: CAPPluginCall) {
  DispatchQueue.main.async {
   guard self.approved, BootyPolicy.defaults.bool(forKey: "enabled") else { call.reject("Device protection must be enabled first."); return }
   guard let request = call.getString("requestId"), !request.isEmpty, let seconds = call.getInt("seconds"), seconds > 0 else { call.reject("Invalid pass duration."); return }
   if BootyPolicy.defaults.string(forKey: "requestId") == request { call.resolve(self.result()); return }
   guard BootyPolicy.defaults.double(forKey: "passUntil") <= Date().timeIntervalSince1970 else { call.reject("A pass is already active."); return }
   let all = BootyPolicy.defaults.bool(forKey: "allApps")
   guard all || !self.selection.applicationTokens.isEmpty || !self.selection.categoryTokens.isEmpty else { call.reject("Choose apps to block first."); return }
   let now = Date()
   let end = now.addingTimeInterval(Double(seconds))
   // Keep the monitoring interval above 15 minutes even for short passes.
   let start = min(now.addingTimeInterval(-1), end.addingTimeInterval(-16 * 60))
   let schedule = DeviceActivitySchedule(intervalStart: Calendar.current.dateComponents([.year,.month,.day,.hour,.minute,.second], from: start), intervalEnd: Calendar.current.dateComponents([.year,.month,.day,.hour,.minute,.second], from: end), repeats: false)
   let activity = DeviceActivityName("booty.pass.\(request)")
   let event = DeviceActivityEvent(applications: all ? [] : self.selection.applicationTokens, categories: all ? [] : self.selection.categoryTokens, threshold: DateComponents(second: seconds), includesPastActivity: false)
   do {
    DeviceActivityCenter().stopMonitoring()
    try DeviceActivityCenter().startMonitoring(activity, during: schedule, events: all ? [:] : [DeviceActivityEvent.Name("allowance"): event])
    // A successful start can precede the activities snapshot.
    BootyPolicy.defaults.set(Date().timeIntervalSince1970, forKey:"passStarted")
    BootyPolicy.defaults.set(activity.rawValue, forKey: "generation")
    BootyPolicy.defaults.set(end.timeIntervalSince1970, forKey: "passUntil")
    BootyPolicy.defaults.set(request, forKey: "requestId")
    BootyPolicy.applyPass()
    call.resolve(self.result())
   } catch { call.reject("Could not activate monitoring. Your minutes were not spent: \(error.localizedDescription)") }
  }
 }
 @objc func blockNow(_ call: CAPPluginCall) {
  DispatchQueue.main.async {
   guard self.approved, BootyPolicy.defaults.bool(forKey: "enabled") else { call.reject("Turn on protection first."); return }
   if var bank=ShieldBank.read(){bank.until=0;bank.save()}
   BootyPolicy.endPass()
   DeviceActivityCenter().stopMonitoring()
   call.resolve(self.result())
  }
 }
 @objc func stop(_ call: CAPPluginCall) { DispatchQueue.main.async { if var bank=ShieldBank.read(){bank.until=0;bank.save()}; BootyPolicy.defaults.set(false, forKey: "enabled"); BootyPolicy.defaults.removeObject(forKey: "generation"); BootyPolicy.defaults.removeObject(forKey: "passUntil"); DeviceActivityCenter().stopMonitoring(); BootyPolicy.store.clearAllSettings(); call.resolve(self.result()) } }
}
private struct RuleReview: View {
 let saved: FamilyActivitySelection
 let all: Bool
 let applied: Set<ApplicationToken>
 let warning, enabled, pass: Bool
 @Environment(\.dismiss) private var dismiss
 var body: some View {
  NavigationStack {
   List {
    Section {
     Text(!enabled ? localized("Blocking off", "Блокировка выключена", "Блокування вимкнено") : pass ? localized("Pass active", "Доступ открыт", "Доступ відкрито") : warning ? localized("Rules incomplete", "Правила неполные", "Правила неповні") : localized("Rules saved in Screen Time", "Правила сохранены", "Правила збережено")).bold()
     Text(localized("These are the rules requested by Reps Before Apps. Open each app to test enforcement.", "Для проверки правил откройте каждое приложение.", "Щоб перевірити правила, відкрийте кожен застосунок."))
    }
    if all {
     Text(localized("All eligible categories selected", "Выбраны все категории", "Вибрано всі категорії"))
    } else {
     Section(localized("Saved apps", "Приложения", "Застосунки")) {
      if saved.applicationTokens.isEmpty { Text(localized("No individual apps selected", "Приложения не выбраны", "Застосунки не вибрано")) }
      ForEach(Array(saved.applicationTokens), id: \.self) { token in
       HStack { Label(token); Spacer(); Text(applied.contains(token) ? localized("Rule set", "Задано", "Задано") : localized("No app rule", "Нет правила", "Немає правила")).font(.caption) }
      }
     }
     if !saved.categoryTokens.isEmpty {
      Section(localized("Saved categories", "Категории", "Категорії")) {
       ForEach(Array(saved.categoryTokens), id: \.self) { token in Label(token) }
       Text(localized("Category rules can cover additional apps.", "Правила категорий действуют и на другие приложения.", "Правила категорій поширюються й на інші застосунки.")).font(.footnote)
      }
     }
     Text(localized("Missing an app? Return to the picker, tap Start over, then choose individual apps and tap Done. Turn on blocking if it is off.", "Вернитесь к выбору, нажмите «Заново», выберите приложения и нажмите «Готово». Включите блокировку.", "Поверніться до списку, натисніть «Заново», виберіть застосунки й натисніть «Готово». Увімкніть блокування."))
    }
   }.navigationTitle(localized("Check blocking", "Проверить блокировку", "Перевірити блокування")).toolbar { Button(localized("Done", "Готово", "Готово")) { dismiss() } }
  }
 }
}
private struct AppSelectionView: View {
 @State var selection: FamilyActivitySelection
 let cancel: () -> Void
 let done: (FamilyActivitySelection) -> Void
 var body: some View {
  NavigationStack {
   FamilyActivityPicker(selection: $selection)
    .navigationTitle(localized("Choose your apps", "Выбрать приложения", "Вибрати застосунки"))
    .toolbar {
     ToolbarItem(placement: .bottomBar) {
      Button(localized("Start over", "Заново", "Заново")) { selection = FamilyActivitySelection() }
     }
     ToolbarItem(placement: .cancellationAction) { Button(localized("Cancel", "Отмена", "Скасувати")) { cancel() } }
     ToolbarItem(placement: .confirmationAction) {
      Button(localized("Done", "Готово", "Готово")) { done(selection) }
     }
    }
  }
 }
}
private func localized(_ en:String, _ ru:String, _ uk:String) -> String {
 switch UserDefaults(suiteName:"group.app.repsbeforeapps")?.string(forKey:"app.language") {
 case "ru-RU": return ru
 case "uk-UA": return uk
 default: return en
 }
}
