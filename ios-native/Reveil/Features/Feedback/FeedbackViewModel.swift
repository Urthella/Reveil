import Foundation

/// Holds NotificationCenter tokens off-actor so `FeedbackViewModel`'s deinit
/// (which is nonisolated) can clean them up without crossing the `@MainActor`
/// boundary. `@unchecked Sendable` is safe here: tokens are appended only
/// during `init` (on the main actor) and read once in `deinit`, no races.
private final class NotificationBag: @unchecked Sendable {
    var tokens: [NSObjectProtocol] = []
    // Explicit nonisolated init — without it Swift 6 infers @MainActor from
    // the file's MainActor-annotated class below, then warns when we call
    // `NotificationBag()` from the `nonisolated let bag` stored property.
    nonisolated init() {}
    deinit {
        for token in tokens {
            NotificationCenter.default.removeObserver(token)
        }
    }
}

@MainActor
@Observable
final class FeedbackViewModel {
    var habits: [Habit] = []
    var history: [Feedback] = []
    var current: Feedback?

    var selectedHabitId: String? = nil
    var tone: FeedbackTone = .coach
    var autoTone: Bool = true

    /// Average mood from logs in the last 7 days, across all habits.
    /// Drives auto-tone selection.
    var recentMoodAverage: Double?
    var recentMoodLogCount: Int = 0

    var loading = false
    var generating = false
    var error: String?

    private let client = APIClient.shared
    private nonisolated let bag = NotificationBag()

    // MARK: - Init

    init() {
        tone = FeedbackTone.preferred
        autoTone = FeedbackTone.autoToneEnabled

        let center = NotificationCenter.default
        bag.tokens.append(
            center.addObserver(forName: .preferredToneChanged, object: nil, queue: .main) { _ in
                Task { @MainActor [weak self] in
                    self?.applyPreferenceChange()
                }
            }
        )
        bag.tokens.append(
            center.addObserver(forName: .autoToneChanged, object: nil, queue: .main) { _ in
                Task { @MainActor [weak self] in
                    self?.applyPreferenceChange()
                }
            }
        )
    }

    /// Re-read from UserDefaults and, if auto-tone is on with mood data,
    /// re-apply the mood-derived override.
    private func applyPreferenceChange() {
        autoTone = FeedbackTone.autoToneEnabled
        if autoTone, let avg = recentMoodAverage {
            tone = Self.suggestedTone(for: avg)
        } else {
            tone = FeedbackTone.preferred
        }
    }

    // MARK: - Loading

    func load() async {
        loading = true
        defer { loading = false }
        error = nil
        do {
            async let habitsResp: [Habit] = client.get("habits")
            async let historyResp: [Feedback] = client.get("ai/feedback", query: ["limit": "20"])
            habits = try await habitsResp
            history = try await historyResp
            current = history.first
            await computeRecentMood()
        } catch {
            self.error = error.localizedDescription
        }
    }

    /// Fans out per-habit history fetches, filters last 7 days, averages mood.
    private func computeRecentMood() async {
        let cutoff = Self.isoDate(daysAgo: 6)
        var collected: [HabitLog] = []
        await withTaskGroup(of: [HabitLog].self) { group in
            for id in habits.map(\.id) {
                group.addTask { @MainActor in
                    do {
                        let logs: [HabitLog] = try await APIClient.shared.get("tracking/history/\(id)")
                        return logs.filter { $0.date >= cutoff }
                    } catch {
                        return []
                    }
                }
            }
            for await logs in group {
                collected.append(contentsOf: logs)
            }
        }
        let moods = collected.compactMap(\.moodScore)
        recentMoodLogCount = moods.count
        guard !moods.isEmpty else {
            recentMoodAverage = nil
            return
        }
        let avg = Double(moods.reduce(0, +)) / Double(moods.count)
        recentMoodAverage = avg
        if autoTone {
            tone = Self.suggestedTone(for: avg)
        }
    }

    // MARK: - Tone selection

    static func suggestedTone(for mood: Double) -> FeedbackTone {
        switch mood {
        case ..<4:   return .gentle
        case 4..<6:  return .coach
        case 6..<8:  return .playful
        default:     return .firm
        }
    }

    var toneRationale: String {
        guard autoTone, let avg = recentMoodAverage else { return "" }
        switch avg {
        case ..<4:   return L.t(
            "Lower mood lately — leaning into gentle support.",
            tr: "Son zamanlarda mood düşük — yumuşak destek tercih ediliyor."
        )
        case 4..<6:  return L.t(
            "Steady mood — coach mode for accountability.",
            tr: "Mood dengeli — sorumluluk için koç modu."
        )
        case 6..<8:  return L.t(
            "Strong week — playful nudges work well.",
            tr: "Güçlü bir hafta — eğlenceli dürtüler iyi gider."
        )
        default:     return L.t(
            "High momentum — direct push to level up.",
            tr: "Yüksek ivme — seviyeyi yükseltmek için doğrudan teşvik."
        )
        }
    }

    // MARK: - API

    /// `overrideTone` lets the "Try another tone" UI generate a one-off
    /// feedback in a different voice without disturbing the user's saved
    /// Profile tone preference.
    func generate(overrideTone: FeedbackTone? = nil) async {
        generating = true
        defer { generating = false }
        error = nil
        let toneToUse = overrideTone ?? tone
        // Pull whatever HealthKit data the shared store has cached. If the
        // user hasn't granted permission yet, all counts will be 0 — backend
        // still accepts the request, AI engine just skips the fitness phrase.
        let health = HealthStore.shared
        let req = GenerateFeedbackRequest(
            habitId: selectedHabitId,
            locale: LocaleStore.shared.current,
            tone: toneToUse.rawValue,
            stepsToday:           health.stepsToday > 0           ? health.stepsToday           : nil,
            activeEnergyKcal:     health.activeEnergyKcal > 0     ? health.activeEnergyKcal     : nil,
            exerciseMinutesToday: health.exerciseMinutesToday > 0 ? health.exerciseMinutesToday : nil,
            workoutsThisWeek:     health.workoutsThisWeek > 0     ? health.workoutsThisWeek     : nil
        )
        do {
            let new: Feedback = try await client.post("ai/feedback", body: req)
            current = new
            history.insert(new, at: 0)
        } catch {
            self.error = error.localizedDescription
        }
    }

    /// `reason` is captured for local diagnostics today (printed); a future
    /// backend DTO can accept it without touching the call site.
    func rate(_ feedback: Feedback, to rating: Int, reason: String? = nil) async {
        let actual = (feedback.rating == rating) ? 0 : rating
        if let reason, !reason.isEmpty {
            print("[Feedback] negative rating reason for \(feedback.id): \(reason)")
        }
        do {
            let updated: Feedback = try await client.patch(
                "ai/feedback/\(feedback.id)/rating",
                body: RateFeedbackRequest(rating: actual)
            )
            if let idx = history.firstIndex(where: { $0.id == feedback.id }) {
                history[idx] = updated
            }
            if current?.id == feedback.id {
                current = updated
            }
        } catch {
            self.error = error.localizedDescription
        }
    }

    // MARK: - Helpers

    private static func isoDate(daysAgo: Int) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        let date = Calendar.current.date(byAdding: .day, value: -daysAgo, to: Date()) ?? Date()
        return f.string(from: date)
    }
}
