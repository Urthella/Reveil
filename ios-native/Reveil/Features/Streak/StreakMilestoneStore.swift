import Foundation
import SwiftUI
import Combine
import UIKit

/// One source of truth for streak-milestone celebrations. Lives at the root
/// of the signed-in shell and is referenced from any dashboard surface
/// (Home, Dashboard, Recovery) so a Mark-Done that triggers a milestone on
/// one tab still surfaces a toast on whichever tab is currently visible.
///
/// Design notes:
///   • Per-habit, per-milestone idempotency via UserDefaults so 7 dashboards
///     refreshing in a row don't fire 7 toasts.
///   • Single-active toast at a time; subsequent milestones queue and
///     surface after the prior one's 5-second timer or tap-dismiss.
///   • Haptic intensity scales with celebration weight (light → heavy).
@MainActor
final class StreakMilestoneStore: ObservableObject {

    static let shared = StreakMilestoneStore()

    // MARK: - Published state

    /// Currently visible toast (nil = no toast on screen).
    @Published private(set) var active: StreakMilestone?

    /// FIFO buffer for milestones that arrived while another toast was up.
    @Published private(set) var queue: [StreakMilestone] = []

    // MARK: - Internals

    private let defaults: UserDefaults
    private var advanceWorkItem: DispatchWorkItem?

    private static let visibleDuration: TimeInterval = 5.0
    private static let interToastGap: TimeInterval = 0.35
    private static let seenKey = "reveil.streak.seenMilestones"

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    // MARK: - Public API

    /// Scan the freshly-loaded dashboard for any habits that just hit 7/14/
    /// 30 days and haven't been celebrated for that milestone yet. Call this
    /// after every backend refresh — `enqueue` is a no-op if there's nothing
    /// new to celebrate.
    func scan(habits: [HabitWithProgress]) {
        for habit in habits {
            guard let milestone = StreakMilestone.from(habit: habit) else { continue }
            enqueue(milestone)
        }
    }

    /// Manually push a milestone (e.g. from a unit test or a forced demo).
    /// Skips if we've already shown this `habitId × days` combo, otherwise
    /// either becomes the active toast or joins the queue.
    func enqueue(_ milestone: StreakMilestone) {
        guard !hasSeen(habitId: milestone.habitId, days: milestone.days.rawValue) else { return }
        // Avoid double-queue if dashboard double-refreshes in <1 second.
        if active?.habitId == milestone.habitId && active?.days == milestone.days { return }
        if queue.contains(where: { $0.habitId == milestone.habitId && $0.days == milestone.days }) {
            return
        }

        markSeen(habitId: milestone.habitId, days: milestone.days.rawValue)

        if active == nil {
            present(milestone)
        } else {
            queue.append(milestone)
        }
    }

    /// Manual dismiss from a tap on the toast. Cancels the auto-advance
    /// timer, clears the active slot, and pulls the next milestone (if any)
    /// after a short visual gap so the user sees one collapse before the
    /// next slides in.
    func dismiss() {
        advanceWorkItem?.cancel()
        active = nil
        scheduleAdvance(after: Self.interToastGap)
    }

    /// Reset all seen-milestones (used by the demo "reset-today" flow so a
    /// jury that triggers 7-day on Tuesday and again on Wednesday actually
    /// sees the toast both times).
    func resetSeenForDemo() {
        defaults.removeObject(forKey: Self.seenKey)
    }

    // MARK: - Internal flow

    private func present(_ milestone: StreakMilestone) {
        active = milestone
        celebrate(milestone)
        // Auto-dismiss after the 5s read window.
        advanceWorkItem?.cancel()
        let work = DispatchWorkItem { [weak self] in
            Task { @MainActor in
                guard let self else { return }
                // Only auto-dismiss if user hasn't manually dismissed already.
                if self.active?.id == milestone.id {
                    self.active = nil
                    self.scheduleAdvance(after: Self.interToastGap)
                }
            }
        }
        advanceWorkItem = work
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.visibleDuration, execute: work)
    }

    private func scheduleAdvance(after delay: TimeInterval) {
        guard !queue.isEmpty else { return }
        let work = DispatchWorkItem { [weak self] in
            Task { @MainActor in
                guard let self, !self.queue.isEmpty, self.active == nil else { return }
                let next = self.queue.removeFirst()
                self.present(next)
            }
        }
        advanceWorkItem = work
        DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: work)
    }

    private func celebrate(_ milestone: StreakMilestone) {
        let generator = UIImpactFeedbackGenerator(style: milestone.hapticStyle)
        generator.prepare()
        generator.impactOccurred()
    }

    // MARK: - Persistence (UserDefaults JSON)

    private func hasSeen(habitId: String, days: Int) -> Bool {
        seenMilestones[habitId]?.contains(days) ?? false
    }

    private func markSeen(habitId: String, days: Int) {
        var current = seenMilestones
        var set = current[habitId] ?? []
        set.insert(days)
        current[habitId] = set
        seenMilestones = current
    }

    private var seenMilestones: [String: Set<Int>] {
        get {
            guard let data = defaults.data(forKey: Self.seenKey),
                  let decoded = try? JSONDecoder().decode([String: Set<Int>].self, from: data)
            else { return [:] }
            return decoded
        }
        set {
            guard let data = try? JSONEncoder().encode(newValue) else { return }
            defaults.set(data, forKey: Self.seenKey)
        }
    }
}
