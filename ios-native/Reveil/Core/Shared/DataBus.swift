import Foundation

/// Lightweight cross-tab notification bus. Fire `.habitDataChanged` from any
/// mutation site (markDone, clean check-in, log save, create/delete/pause)
/// and every screen that holds dashboard-derived state can reload silently.
///
/// We deliberately don't pass a payload — listeners just re-fetch from the
/// backend, which is the only source of truth. This is enough for a 5-tab
/// demo and avoids the complexity of optimistic merging across screens.
///
/// Notifications are coalesced with a 250ms trailing debounce so a burst of
/// mutations (e.g. delete-habit-then-load triggers `notify` twice in rapid
/// succession) only fans out one refresh per listener — keeps the NestJS
/// throttler happy on a multi-tab cross-refresh.
enum DataBus {
    static let habitDataChanged = Notification.Name("reveil.habitDataChanged")

    @MainActor private static var pendingNotify: Task<Void, Never>?

    static func notifyHabitDataChanged() {
        Task { @MainActor in
            pendingNotify?.cancel()
            pendingNotify = Task { @MainActor in
                try? await Task.sleep(for: .milliseconds(250))
                guard !Task.isCancelled else { return }
                NotificationCenter.default.post(name: habitDataChanged, object: nil)
            }
        }
    }
}
