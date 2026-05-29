import Foundation

struct Feedback: Codable, Identifiable, Hashable {
    let id: String
    let userId: String
    let habitId: String?
    let feedbackText: String
    let source: String         // "claude" | "openai" | "rule"
    let consistencyScore: Int
    let streak: Int
    var rating: Int            // -1 thumbs down, 0 unrated, 1 thumbs up
    let generatedAt: String    // ISO 8601 timestamp
}

enum FeedbackTone: String, CaseIterable, Identifiable, Codable {
    case gentle, coach, firm, playful
    var id: String { rawValue }

    var label: String {
        switch self {
        case .gentle:  return L.t("Gentle",  tr: "Yumuşak")
        case .coach:   return L.t("Coach",   tr: "Koç")
        case .firm:    return L.t("Firm",    tr: "Net")
        case .playful: return L.t("Playful", tr: "Eğlenceli")
        }
    }

    var subtitle: String {
        switch self {
        case .gentle:  return L.t("Calm, supportive", tr: "Sakin, destekleyici")
        case .coach:   return L.t("Accountability",   tr: "Sorumluluk odaklı")
        case .firm:    return L.t("Direct",           tr: "Doğrudan")
        case .playful: return L.t("Light, fun",       tr: "Hafif, eğlenceli")
        }
    }

    var icon: String {
        switch self {
        case .gentle:  return "leaf.fill"
        case .coach:   return "figure.run"
        case .firm:    return "checkmark.shield.fill"
        case .playful: return "party.popper.fill"
        }
    }
}

struct GenerateFeedbackRequest: Encodable {
    var habitId: String? = nil
    var locale: String? = nil      // "en" | "tr"
    var tone: String? = nil        // FeedbackTone.rawValue
    // HealthKit-sourced fitness snapshot. Optional — backend tolerates
    // any omission (older client + new backend, or HealthKit unavailable
    // on the device). All counts are "today" except workoutsThisWeek.
    var stepsToday: Int? = nil
    var activeEnergyKcal: Int? = nil
    var exerciseMinutesToday: Int? = nil
    var workoutsThisWeek: Int? = nil
}

struct RateFeedbackRequest: Encodable {
    let rating: Int                // -1 | 0 | 1
}

// MARK: - Persistent preference

/// Single source of truth for the user's preferred AI coaching tone.
/// Set during onboarding, mutable from Profile → AI Coach. Anything that
/// reads `FeedbackTone.preferred` automatically picks up Profile changes
/// (via `.preferredToneChanged` / `.autoToneChanged` notifications).
extension FeedbackTone {
    static var preferred: FeedbackTone {
        get {
            if let saved = UserDefaults.standard.string(forKey: "reveil:preferred-tone"),
               let t = FeedbackTone(rawValue: saved) {
                return t
            }
            return .coach
        }
        set {
            UserDefaults.standard.set(newValue.rawValue, forKey: "reveil:preferred-tone")
            NotificationCenter.default.post(name: .preferredToneChanged, object: nil)
        }
    }

    /// Whether the coach should auto-adapt to recent mood data. Defaults to
    /// true on a fresh install — manual tone changes from Profile flip this off.
    static var autoToneEnabled: Bool {
        get {
            if UserDefaults.standard.object(forKey: "reveil:auto-tone") == nil {
                return true
            }
            return UserDefaults.standard.bool(forKey: "reveil:auto-tone")
        }
        set {
            UserDefaults.standard.set(newValue, forKey: "reveil:auto-tone")
            NotificationCenter.default.post(name: .autoToneChanged, object: nil)
        }
    }
}

extension Notification.Name {
    static let preferredToneChanged = Notification.Name("reveil.preferredToneChanged")
    static let autoToneChanged      = Notification.Name("reveil.autoToneChanged")
}

extension FeedbackTone {
    /// Atomic update of both tone and auto-adapt flag — emits a single
    /// `.preferredToneChanged` notification instead of two sequential ones,
    /// so observers (FeedbackViewModel) recompute exactly once.
    static func apply(tone: FeedbackTone, autoEnabled: Bool) {
        UserDefaults.standard.set(tone.rawValue, forKey: "reveil:preferred-tone")
        UserDefaults.standard.set(autoEnabled, forKey: "reveil:auto-tone")
        NotificationCenter.default.post(name: .preferredToneChanged, object: nil)
    }
}
