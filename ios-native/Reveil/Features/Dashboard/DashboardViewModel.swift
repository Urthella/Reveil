import Foundation

@MainActor
@Observable
final class DashboardViewModel {
    var dashboard: DashboardResponse?
    var allLogs: [HabitLog] = []
    var loading = false
    var error: String?

    private let client = APIClient.shared

    /// Two-phase load:
    /// 1. /api/dashboard for aggregated metrics + habit list
    /// 2. /api/tracking/history/:id in parallel for each habit, merged into allLogs
    ///    (Backend has no aggregate-logs endpoint; parallel fan-out keeps it fast.)
    func load() async {
        loading = true
        defer { loading = false }
        error = nil
        do {
            let resp: DashboardResponse = try await client.get("dashboard")
            dashboard = resp
            // Trigger any newly-unlocked streak milestones — the store
            // handles dedup so dashboards refreshing rapidly on tab switch
            // don't fire duplicate toasts.
            StreakMilestoneStore.shared.scan(habits: resp.habits)
            DashboardSync.writeWidgetSnapshot(from: resp)
            // After we have the habit list, fan out the per-habit history
            // fetch and the Live Activity refresh in parallel — neither
            // depends on the other and the dashboard already rendered.
            async let logs: Void = loadAllLogs(for: resp.habits.map(\.id))
            async let live: Void = DashboardSync.refreshLiveActivity(from: resp)
            _ = await (logs, live)
        } catch {
            self.error = error.localizedDescription
        }
    }

    /// Used by the Suggestions row on the dashboard to instantly create a
    /// habit from a template and refresh the whole snapshot (so the new
    /// habit shows up in totals + the suggestion disappears).
    @discardableResult
    func createHabit(_ req: CreateHabitRequest) async throws -> Habit {
        let created: Habit = try await client.post("habits", body: req)
        await load()
        DataBus.notifyHabitDataChanged()
        return created
    }

    private func loadAllLogs(for habitIds: [String]) async {
        var merged: [HabitLog] = []
        await withTaskGroup(of: [HabitLog].self) { group in
            for id in habitIds {
                group.addTask { @MainActor in
                    do {
                        let logs: [HabitLog] = try await APIClient.shared.get("tracking/history/\(id)")
                        return logs
                    } catch {
                        return []
                    }
                }
            }
            for await logs in group {
                merged.append(contentsOf: logs)
            }
        }
        allLogs = merged
    }
}
