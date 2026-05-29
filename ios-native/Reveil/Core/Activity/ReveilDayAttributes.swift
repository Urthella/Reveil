import Foundation
import ActivityKit

/// Shared between the main `Reveil` app target (which starts/updates the
/// Live Activity) and the `ReveilWidgets` extension (which renders it).
///
/// IMPORTANT: This file must belong to BOTH targets. Xcode 16 sync-groups put
/// it in the `Reveil` target automatically; tick `ReveilWidgetsExtension` in
/// the File Inspector → Target Membership for the second target.
struct ReveilDayAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var completed: Int
        var total: Int
        var streak: Int

        /// Most recently logged habit on this day, if any — surfaced in the
        /// lock-screen footer as a "you just did X" confirmation.
        var lastHabitTitle: String?
        var lastHabitEmoji: String?

        /// "en" or "tr" — rendered side picks copy with the same `L.t` rules
        /// without depending on the app's `LocaleStore`.
        var localeCode: String

        var progress: Double {
            guard total > 0 else { return 0 }
            return min(1.0, Double(completed) / Double(total))
        }

        var isAllDone: Bool { total > 0 && completed >= total }
    }

    /// When the activity was first pinned today; used for "started Xh ago" UX
    /// and for the system's stale-content cutoff.
    var startedAt: Date
}
