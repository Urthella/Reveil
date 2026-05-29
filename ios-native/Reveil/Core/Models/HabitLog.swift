
import Foundation

struct HabitLog: Codable, Identifiable, Hashable {
    let id: String
    let habitId: String
    let userId: String
    let date: String          // "YYYY-MM-DD"
    let completed: Bool
    let frozen: Bool
    var moodScore: Int?       // 1-10
    var notes: String?
    let createdAt: String?
}

struct CreateLogRequest: Encodable {
    let habitId: String
    let date: String          // "YYYY-MM-DD" — bugün
    var completed: Bool? = true
    var frozen: Bool? = nil
    var moodScore: Int?       // 1-10
    var notes: String? = nil
}
