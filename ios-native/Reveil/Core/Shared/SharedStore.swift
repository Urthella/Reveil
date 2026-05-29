import Foundation
import WidgetKit

/// Snapshot of dashboard data shared between the main app and widget extension
/// via an App Group UserDefaults. The widget can't make network calls cheaply,
/// so the app writes here after every dashboard fetch.
struct WidgetSnapshot: Codable {
    let updatedAt: Date
    let currentStreak: Int
    let longestStreak: Int
    let consistencyScore: Int
    let todayCompleted: Int
    let totalHabits: Int
    let topHabits: [SnapshotHabit]   // up to 4

    struct SnapshotHabit: Codable, Identifiable, Hashable {
        let id: String
        let title: String
        let category: String
        let completedToday: Bool
        let currentStreak: Int
    }

    /// Demo placeholder used when nothing has been written yet (e.g. user
    /// installed app, added widget, never opened Dashboard).
    static let placeholder = WidgetSnapshot(
        updatedAt: Date(),
        currentStreak: 12,
        longestStreak: 21,
        consistencyScore: 78,
        todayCompleted: 2,
        totalHabits: 4,
        topHabits: [
            .init(id: "1", title: "Daily Reading",    category: "general",  completedToday: true,  currentStreak: 12),
            .init(id: "2", title: "Morning Run",      category: "health",   completedToday: true,  currentStreak: 5),
            .init(id: "3", title: "No Social Media",  category: "recovery", completedToday: false, currentStreak: 3),
            .init(id: "4", title: "Meditate",         category: "mindfulness", completedToday: false, currentStreak: 0),
        ]
    )
}

/// App Group UserDefaults wrapper. Both the main app and ReveilWidgets target
/// must have the `group.app.reveil.shared` App Groups capability enabled.
enum SharedStore {
    static let appGroupID = "group.app.reveil.shared"
    private static let snapshotKey = "reveil.widget.snapshot.v1"

    static var defaults: UserDefaults? {
        UserDefaults(suiteName: appGroupID)
    }

    static func writeSnapshot(_ snapshot: WidgetSnapshot) {
        guard let defaults else { return }
        do {
            let data = try JSONEncoder().encode(snapshot)
            defaults.set(data, forKey: snapshotKey)
            // Tell WidgetKit to refresh visible widgets ASAP.
            WidgetCenter.shared.reloadAllTimelines()
        } catch {
            // Silent — widget will just keep its previous snapshot.
        }
    }

    static func readSnapshot() -> WidgetSnapshot {
        guard
            let defaults,
            let data = defaults.data(forKey: snapshotKey),
            let snapshot = try? JSONDecoder().decode(WidgetSnapshot.self, from: data)
        else {
            return .placeholder
        }
        return snapshot
    }
}
