import Foundation

@MainActor
@Observable
final class HomeViewModel {
    var dashboard: DashboardResponse?
    var loading = false
    var error: String?

    private let client = APIClient.shared

    var benevolentToday: [HabitWithProgress] {
        guard let habits = dashboard?.habits else { return [] }
        return habits
            .filter { $0.polarity == .benevolent }
            .sorted { ($0.completedToday ? 1 : 0) < ($1.completedToday ? 1 : 0) }
    }

    var harmfulToday: [HabitWithProgress] {
        guard let habits = dashboard?.habits else { return [] }
        return habits
            .filter { $0.polarity == .harmful }
            .sorted { ($0.completedToday ? 1 : 0) < ($1.completedToday ? 1 : 0) }
    }

    var completedToday: Int { dashboard?.completedToday ?? 0 }
    var totalHabits: Int { dashboard?.totalHabits ?? 0 }
    var todayProgress: Double {
        guard totalHabits > 0 else { return 0 }
        return min(1.0, Double(completedToday) / Double(totalHabits))
    }

    func load() async {
        loading = true
        defer { loading = false }
        error = nil
        do {
            let resp: DashboardResponse = try await client.get("dashboard")
            dashboard = resp
            // Feed the streak-milestone store every refresh — its internal
            // dedup means re-scanning the same data is a no-op.
            StreakMilestoneStore.shared.scan(habits: resp.habits)
            // Keep the home-screen widget + Lock Screen Live Activity in
            // sync from THIS surface too — previously only the Dashboard
            // tab triggered these, so users who stayed on Home saw stale
            // widget counts and no Dynamic Island.
            DashboardSync.writeWidgetSnapshot(from: resp)
            await DashboardSync.refreshLiveActivity(from: resp)
        } catch {
            self.error = error.localizedDescription
        }
    }

    /// One-tap "I did this today" for a benevolent habit. Optimistically
    /// flips `completedToday` so the row strikes through + the totals tick
    /// the instant the user taps, then posts the log and refreshes from
    /// the server in the background (which brings the new XP / streak in).
    /// On failure we re-load to undo the local edit.
    @discardableResult
    func markDone(_ habit: HabitWithProgress) async throws -> HabitLog {
        applyOptimisticCompletion(habitId: habit.id)
        let req = CreateLogRequest(
            habitId: habit.id,
            date: Self.todayISO(),
            completed: true,
            frozen: false,
            moodScore: nil,
            notes: nil
        )
        do {
            let saved: HabitLog = try await client.post("tracking/log", body: req)
            Task { await load() }    // fire-and-forget refresh; UI already updated
            DataBus.notifyHabitDataChanged()
            return saved
        } catch {
            await load()             // revert to server truth
            throw error
        }
    }

    /// Recovery / "avoid" version of markDone — semantically identical to
    /// the backend (completed=true), but the call site uses different copy
    /// ("Today clean") and a different XP toast message.
    @discardableResult
    func markClean(_ habit: HabitWithProgress) async throws -> HabitLog {
        try await markDone(habit)
    }

    /// Flip `completedToday` + bump `completedToday` count locally. Idempotent
    /// (no-op if the habit was already marked) so double-tap doesn't double-count.
    private func applyOptimisticCompletion(habitId: String) {
        guard var snapshot = dashboard,
              let idx = snapshot.habits.firstIndex(where: { $0.id == habitId }),
              !snapshot.habits[idx].completedToday else { return }
        snapshot.habits[idx].completedToday = true
        snapshot.completedToday = min(snapshot.totalHabits, snapshot.completedToday + 1)
        dashboard = snapshot
    }

    // MARK: - Full habit CRUD (used by the "All habits" section that took
    // over what used to live in HabitsListView)

    /// Full Habit objects (not the lightweight `HabitWithProgress` from the
    /// dashboard) — needed for swipe-to-delete, pause/resume, and the
    /// HabitDetailView destination.
    var allHabits: [Habit] = []

    func loadAllHabits() async {
        do {
            allHabits = try await client.get("habits") as [Habit]
        } catch {
            // Silent fail — Home's primary surface is the dashboard list;
            // the All Habits section is the secondary surface.
        }
    }

    @discardableResult
    func createHabit(_ req: CreateHabitRequest) async throws -> Habit {
        let created: Habit = try await client.post("habits", body: req)
        async let a: Void = loadAllHabits()
        async let b: Void = load()
        _ = await (a, b)
        DataBus.notifyHabitDataChanged()
        return created
    }

    func deleteHabit(_ habit: Habit) async {
        do {
            _ = try await client.delete("habits/\(habit.id)")
            allHabits.removeAll { $0.id == habit.id }
            await load()
            DataBus.notifyHabitDataChanged()
        } catch {
            self.error = error.localizedDescription
        }
    }

    func togglePause(_ habit: Habit) async {
        struct PauseBody: Encodable { let active: Bool }
        do {
            let updated: Habit = try await client.patch(
                "habits/\(habit.id)",
                body: PauseBody(active: !habit.active)
            )
            if let idx = allHabits.firstIndex(where: { $0.id == updated.id }) {
                allHabits[idx] = updated
            }
            await load()
            DataBus.notifyHabitDataChanged()
        } catch {
            self.error = error.localizedDescription
        }
    }

    static func todayISO() -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }
}
