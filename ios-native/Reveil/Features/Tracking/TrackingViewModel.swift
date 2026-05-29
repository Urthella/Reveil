
import Foundation

@MainActor
@Observable
final class TrackingViewModel {
    var history: [HabitLog] = []
    var loading = false
    var saving = false
    var error: String?

    private let client = APIClient.shared

    // MARK: - Helpers

    static func todayISO() -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }

    // MARK: - API

    /// Logs (or upserts — backend is idempotent per habitId + date) a completion.
    @discardableResult
    func log(_ req: CreateLogRequest) async throws -> HabitLog {
        saving = true
        defer { saving = false }
        error = nil
        do {
            let saved: HabitLog = try await client.post("tracking/log", body: req)
            // Optimistic update: replace same-day entry if it exists, else prepend.
            if let idx = history.firstIndex(where: { $0.date == saved.date }) {
                history[idx] = saved
            } else {
                history.insert(saved, at: 0)
            }
            DataBus.notifyHabitDataChanged()
            return saved
        } catch {
            self.error = error.localizedDescription
            throw error
        }
    }

    func deleteLog(_ log: HabitLog) async {
        do {
            _ = try await client.delete("tracking/log/\(log.id)")
            history.removeAll { $0.id == log.id }
            DataBus.notifyHabitDataChanged()
        } catch {
            self.error = error.localizedDescription
        }
    }

    func loadHistory(for habitId: String) async {
        loading = true
        defer { loading = false }
        error = nil
        do {
            history = try await client.get("tracking/history/\(habitId)")
        } catch {
            self.error = error.localizedDescription
        }
    }
}
