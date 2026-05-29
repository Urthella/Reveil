import Foundation
import SwiftUI

/// Single source of truth for the active app language.
/// Detects device locale on first launch, persists `reveil:locale` in
/// UserDefaults, and re-renders observing views when changed via Profile.
@MainActor
@Observable
final class LocaleStore {
    static let shared = LocaleStore()

    private(set) var current: String

    init() {
        let key = "reveil:locale"
        if let saved = UserDefaults.standard.string(forKey: key), saved == "tr" || saved == "en" {
            self.current = saved
        } else {
            let lang = Locale.current.language.languageCode?.identifier ?? "en"
            let normalized = lang == "tr" ? "tr" : "en"
            UserDefaults.standard.set(normalized, forKey: key)
            self.current = normalized
        }
    }

    func setLocale(_ value: String) {
        guard value == "tr" || value == "en" else { return }
        current = value
        UserDefaults.standard.set(value, forKey: "reveil:locale")
    }
}

/// Inline bilingual string helper. Reads `LocaleStore.shared.current` on each call.
///
/// Usage:
///   Text(L.t("Next", tr: "İleri"))
enum L {
    static func t(_ en: String, tr: String) -> String {
        LocaleStore.shared.current == "tr" ? tr : en
    }
}
