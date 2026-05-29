import Foundation

@MainActor
@Observable
final class RecoveryViewModel {
    var recoveryHabits: [HabitWithProgress] = []
    var loading = false
    var error: String?

    private let client = APIClient.shared

    func load() async {
        loading = true
        defer { loading = false }
        error = nil
        do {
            let dashboard: DashboardResponse = try await client.get("dashboard")
            recoveryHabits = dashboard.habits.filter { $0.category == "recovery" }
        } catch {
            self.error = error.localizedDescription
        }
    }

    /// Total of (currentStreak) across all recovery habits — for a hero summary.
    var totalDaysClean: Int {
        recoveryHabits.map(\.currentStreak).reduce(0, +)
    }

    var bestHabit: HabitWithProgress? {
        recoveryHabits.max(by: { $0.currentStreak < $1.currentStreak })
    }

    /// Create a new habit and refresh — used by the empty-state CTA so the
    /// user can spin up their first recovery habit without leaving the tab.
    func create(_ req: CreateHabitRequest) async throws {
        let _: Habit = try await client.post("habits", body: req)
        await load()
        DataBus.notifyHabitDataChanged()
    }

    /// Manual "I stayed clean today" check-in. Posts a completed log (not
    /// frozen) so the streak grows and XP increments — the urge button
    /// stays available for honesty days.
    @discardableResult
    func markCleanToday(_ habit: HabitWithProgress) async throws -> HabitLog {
        applyOptimisticClean(habitId: habit.id)
        let req = CreateLogRequest(
            habitId: habit.id,
            date: TrackingViewModel.todayISO(),
            completed: true,
            frozen: false,
            moodScore: nil,
            notes: nil
        )
        do {
            let saved: HabitLog = try await client.post("tracking/log", body: req)
            Task { await load() }            // fire-and-forget — UI already updated
            DataBus.notifyHabitDataChanged() // wake Home + Dashboard
            return saved
        } catch {
            await load()                     // revert to server truth
            throw error
        }
    }

    /// Flip `completedToday` + bump `currentStreak` locally so the row's
    /// "Clean today" affordance dims instantly. Idempotent — re-tapping a
    /// row that's already done is a no-op.
    private func applyOptimisticClean(habitId: String) {
        guard let idx = recoveryHabits.firstIndex(where: { $0.id == habitId }),
              !recoveryHabits[idx].completedToday else { return }
        recoveryHabits[idx].completedToday = true
        recoveryHabits[idx].currentStreak += 1
        recoveryHabits[idx].completedDays += 1
    }
}
