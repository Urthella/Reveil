import Foundation
import SwiftUI

/// Milestone tiers Reveil celebrates. Tightly bounded set — adding new days
/// here must be coordinated with the copy below and the haptic intensity in
/// `StreakMilestoneStore.celebrate(_:)`.
enum StreakDays: Int, CaseIterable, Identifiable {
    case seven   = 7
    case fourteen = 14
    case thirty  = 30

    var id: Int { rawValue }
}

/// One celebratory event the user earns by reaching a streak milestone.
/// Identifies the habit (so the queue can de-dupe) + carries enough copy
/// + visual metadata that the toast view doesn't need to re-derive anything.
struct StreakMilestone: Identifiable, Equatable, Hashable {
    let id: UUID = UUID()
    let habitId: String
    let habitTitle: String
    let category: HabitCategoryKind
    let days: StreakDays

    var isRecoveryFraming: Bool { category == .recovery }

    // MARK: - Copy (bilingual via L.t)

    /// Bold title — "7-day streak!" / "Identity shift" etc.
    func title(tr: Bool) -> String {
        switch days {
        case .seven:
            return isRecoveryFraming
                ? L.t("7-day streak!",     tr: "7 günlük seri!")
                : L.t("7-day streak!",     tr: "7 günlük seri!")
        case .fourteen:
            // 14d is recovery-only by spec; for generic habits we never
            // build this milestone (filtered in StreakMilestoneStore.enqueue).
            return L.t("Two weeks!", tr: "İki hafta!")
        case .thirty:
            return isRecoveryFraming
                ? L.t("Identity shift", tr: "Kimlik değişimi")
                : L.t("30 days!",       tr: "30 gün!")
        }
    }

    /// Subtitle — "Morning Meditation" in quotes.
    func subject() -> String { "\u{201C}\(habitTitle)\u{201D}" }

    /// Body — the science-flavoured one-liner.
    func body(tr: Bool) -> String {
        switch days {
        case .seven:
            return isRecoveryFraming
                ? L.t(
                    "You've passed the densest relapse window. Statistically, the worst is behind you.",
                    tr: "Nüksün en yoğun penceresini geçtin. İstatistiksel olarak en zor kısım geride."
                )
                : L.t(
                    "One week straight. The habit is starting to lock in.",
                    tr: "Üst üste bir hafta. Alışkanlık yerleşmeye başlıyor."
                )
        case .fourteen:
            return L.t(
                "The dopamine loop is recalibrating. Trigger-aware hours pay off now.",
                tr: "Dopamin döngün yeniden ayarlanıyor. Tetikleyici-bilinçli saatler artık karşılığını veriyor."
            )
        case .thirty:
            return isRecoveryFraming
                ? L.t(
                    "30 days. This is who you are now — neurochemistry has largely rebalanced.",
                    tr: "30 gün. Artık bu sensin — nörokimya büyük ölçüde dengelendi."
                )
                : L.t(
                    "A full month. That is no longer effort — that is identity.",
                    tr: "Tam bir ay. Bu artık çaba değil — kimlik."
                )
        }
    }

    // MARK: - Visual metadata

    /// Card border + icon tint. Picked from the spec — premium minimal-glow.
    var accent: Color {
        switch days {
        case .seven:    return Color(hex: "#FBBF24")  // warning amber
        case .fourteen: return Color(hex: "#34D399")  // secondary green
        case .thirty:   return Color(hex: "#10B981")  // success darker green
        }
    }

    /// SF Symbol fallback per milestone. Replace with Phosphor (Fire/Plant/
    /// Trophy) if/when the package gets added.
    var symbol: String {
        switch days {
        case .seven:    return "flame.fill"
        case .fourteen: return "leaf.fill"
        case .thirty:   return "trophy.fill"
        }
    }

    var hapticStyle: UIImpactFeedbackGenerator.FeedbackStyle {
        // Scale celebration weight with milestone size — light for 14d
        // (calm "still on track"), medium for 7d (proper unlock), heavy
        // for 30d (identity shift).
        switch days {
        case .seven:    return .medium
        case .fourteen: return .light
        case .thirty:   return .heavy
        }
    }
}

/// Locally normalised view of the backend's free-form `category` string.
/// We only branch on `.recovery` vs everything-else; future categories with
/// distinct framing can be added without touching call sites.
enum HabitCategoryKind: String, CaseIterable {
    case recovery
    case general

    /// Maps the backend's lowercase category string. Anything that isn't an
    /// exact "recovery" match folds into `.general` so a renamed category
    /// doesn't silently drop into recovery copy.
    init(rawString: String?) {
        switch rawString?.lowercased() {
        case "recovery": self = .recovery
        default:         self = .general
        }
    }
}

// MARK: - Adapter from dashboard HabitWithProgress

extension StreakMilestone {
    /// Build a milestone for `habit` if its `currentStreak` matches one of
    /// the celebrated tiers AND the generic-vs-recovery filter allows it
    /// (14-day is recovery-only by design).
    ///
    /// Returns nil when the habit either isn't at a milestone or is at the
    /// 14-day milestone but not in the recovery category.
    static func from(habit: HabitWithProgress) -> StreakMilestone? {
        guard let days = StreakDays(rawValue: habit.currentStreak) else { return nil }
        let category = HabitCategoryKind(rawString: habit.category)
        // 14-day milestone is celebrated only for recovery habits per spec —
        // skip silently for general habits so they go 7 → 30 directly.
        if days == .fourteen && category != .recovery { return nil }
        return StreakMilestone(
            habitId: habit.id,
            habitTitle: habit.title,
            category: category,
            days: days
        )
    }
}
