import Foundation

struct DashboardResponse: Codable {
    var habits: [HabitWithProgress]
    var consistencyScore: Int
    var currentStreak: Int
    var longestStreak: Int
    var completedToday: Int
    var totalHabits: Int
    var weeklySummary: [WeeklySummaryEntry]
    var badges: [Badge]?
    var categoryBreakdown: [CategoryRollup]?
    var progress: LevelInfo?
}

struct HabitWithProgress: Codable, Identifiable, Hashable {
    let id: String
    let title: String
    let frequency: String
    let targetCount: Int
    let timeOfDay: String?
    let category: String
    let weeklyTarget: Int
    var consistencyScore: Int
    var currentStreak: Int
    var completedToday: Bool
    var completedDays: Int
    var last7: [Int]   // 1 = completed, 0 = skipped/empty, -1 = frozen
}

struct WeeklySummaryEntry: Codable, Hashable, Identifiable {
    var id: String { date }
    let date: String        // "YYYY-MM-DD"
    let completed: Int
    let total: Int
}

struct CategoryRollup: Codable, Hashable, Identifiable {
    var id: String { category }
    let category: String
    let habitCount: Int
    let consistencyScore: Int
    let currentStreak: Int
}

struct Badge: Codable, Hashable, Identifiable {
    let id: String
    let label: String
    let description: String
    let threshold: Int
    let earned: Bool
    let progress: Double    // 0.0 ... 1.0
}

struct LevelInfo: Codable, Hashable {
    let xp: Int
    let level: Int
    let xpInLevel: Int
    let xpToNextLevel: Int
}
