import Foundation

struct Habit: Codable, Identifiable, Hashable {
    let id: String
    var title: String
    var description: String?
    var frequency: String
    var targetCount: Int
    var timeOfDay: String?
    var category: String
    var active: Bool
    var pausedUntil: String?
    var sortIndex: Int
    var weeklyTarget: Int
    let userId: String
    var createdAt: String?
    var updatedAt: String?
}

enum HabitCategory: String, CaseIterable, Identifiable {
    case general, health, productivity, mindfulness, social, recovery
    var id: String { rawValue }

    var label: String {
        switch self {
        case .general:      return L.t("General",      tr: "Genel")
        case .health:       return L.t("Health",       tr: "Sağlık")
        case .productivity: return L.t("Productivity", tr: "Üretkenlik")
        case .mindfulness:  return L.t("Mindfulness",  tr: "Farkındalık")
        case .social:       return L.t("Social",       tr: "Sosyal")
        case .recovery:     return L.t("Recovery",     tr: "İyileşme")
        }
    }

    var icon: String {
        switch self {
        case .general:      return "circle"
        case .health:       return "heart.fill"
        case .productivity: return "bolt.fill"
        case .mindfulness:  return "leaf.fill"
        case .social:       return "person.2.fill"
        case .recovery:     return "shield.fill"
        }
    }
}

enum HabitFrequency: String, CaseIterable, Identifiable {
    case daily, weekly
    var id: String { rawValue }
}

// MARK: - Polarity (do this / avoid this)

/// Mental model the Home view uses to label habits:
///  • `.benevolent` — do this every day (read, walk, meditate)
///  • `.harmful`    — avoid this every day (alcohol, smoking, doomscrolling)
///
/// Derived purely from `category` — `recovery` is harmful, everything else
/// is benevolent. No backend model change required.
enum HabitPolarity {
    case benevolent
    case harmful
}

extension HabitCategory {
    var polarity: HabitPolarity {
        self == .recovery ? .harmful : .benevolent
    }
}

extension Habit {
    var polarity: HabitPolarity {
        HabitCategory(rawValue: category)?.polarity ?? .benevolent
    }
}

extension HabitWithProgress {
    var polarity: HabitPolarity {
        HabitCategory(rawValue: category)?.polarity ?? .benevolent
    }
}

enum HabitTimeOfDay: String, CaseIterable, Identifiable {
    case anytime, morning, afternoon, evening
    var id: String { rawValue }
}

struct CreateHabitRequest: Encodable {
    var title: String
    var description: String?
    var frequency: String
    var targetCount: Int?
    var timeOfDay: String?
    var category: String?
    var weeklyTarget: Int?
}

struct UpdateHabitRequest: Encodable {
    var title: String?
    var description: String?
    var frequency: String?
    var targetCount: Int?
    var timeOfDay: String?
    var category: String?
    var active: Bool?
    var pausedUntil: String?
    var weeklyTarget: Int?
}

