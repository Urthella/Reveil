import Foundation

/// Side-effects that every dashboard refresh must trigger — widget snapshot
/// + Live Activity. Lives outside any view model so HomeView (the first
/// surface the user sees on sign-in) and DashboardView call the SAME code
/// path; previously only DashboardView triggered these, so the widget would
/// read a stale snapshot and the Lock Screen Live Activity never started
/// until the user manually opened the Dashboard tab.
@MainActor
enum DashboardSync {

    /// Push the latest dashboard counts to the App Group so widgets render
    /// fresh data without their own network call. `SharedStore.writeSnapshot`
    /// also calls `WidgetCenter.reloadAllTimelines()` internally.
    static func writeWidgetSnapshot(from resp: DashboardResponse) {
        let top: [WidgetSnapshot.SnapshotHabit] = resp.habits.prefix(4).map { h in
            .init(
                id: h.id,
                title: h.title,
                category: h.category,
                completedToday: h.completedToday,
                currentStreak: h.currentStreak
            )
        }
        let snapshot = WidgetSnapshot(
            updatedAt: Date(),
            currentStreak: resp.currentStreak,
            longestStreak: resp.longestStreak,
            consistencyScore: resp.consistencyScore,
            todayCompleted: resp.completedToday,
            totalHabits: resp.totalHabits,
            topHabits: top
        )
        SharedStore.writeSnapshot(snapshot)
    }

    /// Mirror the latest totals onto the Lock Screen / Dynamic Island
    /// activity. Idempotent — handles both "first pin" and "already pinned"
    /// via `startOrUpdate`. Skipped while the user has zero habits.
    static func refreshLiveActivity(from resp: DashboardResponse) async {
        guard resp.totalHabits > 0 else { return }
        await ReveilActivityController.shared.startOrUpdate(
            completed: resp.completedToday,
            total: resp.totalHabits,
            streak: resp.currentStreak,
            localeCode: LocaleStore.shared.current
        )
    }
}
