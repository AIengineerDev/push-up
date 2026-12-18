import Foundation
import FamilyControls
import ManagedSettings

struct BootyPolicy {
 static let defaults = UserDefaults(suiteName: "group.app.repsbeforeapps")!
 static let store = ManagedSettingsStore(named: ManagedSettingsStore.Name("booty"))
 static func apply() {
  guard defaults.bool(forKey: "enabled") else { store.clearAllSettings(); return }
  let selection = defaults.data(forKey: "selection").flatMap { try? JSONDecoder().decode(FamilyActivitySelection.self, from: $0) } ?? FamilyActivitySelection()
  store.shield.applications = defaults.bool(forKey: "allApps") || selection.applicationTokens.isEmpty ? nil : selection.applicationTokens
  store.shield.applicationCategories = defaults.bool(forKey: "allApps") ? .all() : selection.categoryTokens.isEmpty ? nil : .specific(selection.categoryTokens)
 }
 // One pass suspends the entire policy owned by this app. The saved
 // selection stays intact and is restored verbatim at the deadline.
 static func applyPass() { store.clearAllSettings() }
 static func endPass() {
  defaults.removeObject(forKey: "generation")
  defaults.removeObject(forKey: "passUntil")
  apply()
 }
}
