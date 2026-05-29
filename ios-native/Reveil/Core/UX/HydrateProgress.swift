import Foundation
import Observation

/// Per-day glass counter for the Hydrate habit. Survives app relaunches via
/// UserDefaults and auto-resets at midnight by using the ISO date as the key.
///
/// Day boundary is "local calendar midnight" — we cache the date string in
/// the key so a fresh count comes back the moment the user crosses into a
/// new day, no manual reset needed.
@MainActor
@Observable
final class HydrateProgressStore {
    static let shared = HydrateProgressStore()

    private(set) var glasses: Int

    private var todayKey: String { "reveil:hydrate-\(Self.todayISO())" }

    private init() {
        glasses = UserDefaults.standard.integer(forKey: "reveil:hydrate-\(Self.todayISO())")
    }

    /// Bump the day's glass count. Pass the user's daily target so we cap
    /// at it — without the cap, the Home row could display "12/11" and the
    /// +Glass button would keep accepting taps after the habit was already
    /// auto-marked done.
    @discardableResult
    func increment(cap: Int? = nil) -> Int {
        let next = glasses + 1
        glasses = cap.map { min(next, max($0, 1)) } ?? next
        UserDefaults.standard.set(glasses, forKey: todayKey)
        return glasses
    }

    func reset() {
        glasses = 0
        UserDefaults.standard.removeObject(forKey: todayKey)
    }

    /// Re-read from UserDefaults — useful if the key changed mid-session
    /// (rare, but happens when crossing midnight while the app is open).
    func refresh() {
        glasses = UserDefaults.standard.integer(forKey: todayKey)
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

/// Detects whether a habit title is a "hydrate-like" — drives the special
/// per-glass UI in HomeView. Matches EN/TR variants users actually pick.
extension String {
    var looksLikeHydration: Bool {
        let lower = self.lowercased()
        return lower.contains("hydrate")
            || lower.contains("water")
            || lower.contains("su iç")
            || lower == "su"
    }
}
