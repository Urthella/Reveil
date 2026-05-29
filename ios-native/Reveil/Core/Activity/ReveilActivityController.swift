import Foundation
import ActivityKit

/// App-side orchestrator for the Reveil Live Activity. There is at most one
/// `ReveilDayAttributes` activity alive per day — start/update funnel through
/// `current`, and `endAll()` tears down any stragglers across launches.
@MainActor
final class ReveilActivityController {
    static let shared = ReveilActivityController()

    private var current: Activity<ReveilDayAttributes>?

    private init() {
        adoptExisting()
    }

    /// On cold-start, re-attach to whichever Reveil activity (if any) was left
    /// alive from a previous launch so we don't double-start.
    private func adoptExisting() {
        current = Activity<ReveilDayAttributes>.activities.first
    }

    var isActive: Bool { current != nil }

    var areActivitiesEnabled: Bool {
        ActivityAuthorizationInfo().areActivitiesEnabled
    }

    // MARK: - Lifecycle

    /// Idempotent: starts a new activity if none is running, otherwise updates
    /// the existing one with the latest counts. Safe to call repeatedly from
    /// `DashboardViewModel.load()`.
    func startOrUpdate(
        completed: Int,
        total: Int,
        streak: Int,
        lastHabitTitle: String? = nil,
        lastHabitEmoji: String? = nil,
        localeCode: String
    ) async {
        guard areActivitiesEnabled else { return }

        // If we adopted an activity from a previous calendar day, retire it
        // before starting today's — otherwise the Lock Screen banner would
        // keep yesterday's "3/5 today" until the user manually stops it.
        if let activity = current,
           !Calendar.current.isDateInToday(activity.attributes.startedAt) {
            await endAll(immediately: true)
        }

        let state = ReveilDayAttributes.ContentState(
            completed: completed,
            total: total,
            streak: streak,
            lastHabitTitle: lastHabitTitle,
            lastHabitEmoji: lastHabitEmoji,
            localeCode: localeCode
        )

        if let activity = current {
            await activity.update(
                ActivityContent(state: state, staleDate: nil)
            )
            return
        }

        do {
            let attributes = ReveilDayAttributes(startedAt: Date())
            current = try Activity.request(
                attributes: attributes,
                content: ActivityContent(state: state, staleDate: nil),
                pushType: nil
            )
        } catch {
            // Common reasons: activities disabled in Settings, system limit hit.
            // Surface to console; UI shows a "Live Activity unavailable" hint.
            print("[ReveilActivity] start failed: \(error)")
        }
    }

    /// Light-weight update intended for hot paths (after a single habit log).
    /// Reuses existing counts when nil so callers don't have to recompute.
    func updateLatestHabit(title: String?, emoji: String?) async {
        guard let activity = current else { return }
        let prev = activity.content.state
        let next = ReveilDayAttributes.ContentState(
            completed: min(prev.completed + 1, max(prev.total, prev.completed + 1)),
            total: prev.total,
            streak: prev.streak,
            lastHabitTitle: title ?? prev.lastHabitTitle,
            lastHabitEmoji: emoji ?? prev.lastHabitEmoji,
            localeCode: prev.localeCode
        )
        await activity.update(ActivityContent(state: next, staleDate: nil))
    }

    func endAll(immediately: Bool = true) async {
        for activity in Activity<ReveilDayAttributes>.activities {
            await activity.end(
                activity.content,
                dismissalPolicy: immediately ? .immediate : .default
            )
        }
        current = nil
    }
}
