import Foundation
import HealthKit

@MainActor
@Observable
final class HealthStore {

    /// Shared instance — HealthSection (Dashboard), HomeView (Hydrate row)
    /// and FeedbackViewModel (AI fitness context) all read from the same
    /// snapshot so the same Apple Health round-trip serves the whole app.
    static let shared = HealthStore()

    private let healthStore = HKHealthStore()

    var stepsToday: Int = 0
    var sleepHoursLastNight: Double = 0
    /// Most recent body mass sample (kg). Nil if HealthKit empty or denied.
    var bodyMassKg: Double? = nil
    /// Most recent height sample (meters).
    var heightMeters: Double? = nil

    // MARK: - Fitness (Apple Health rings + workout count)

    /// Total active energy burned today in kilocalories (Move ring on Watch).
    var activeEnergyKcal: Int = 0
    /// Total Apple-defined Exercise minutes today (Exercise ring on Watch).
    var exerciseMinutesToday: Int = 0
    /// Number of `HKWorkout` sessions logged in the rolling last 7 days.
    var workoutsThisWeek: Int = 0

    var authorizationRequested: Bool = false
    var available: Bool = HKHealthStore.isHealthDataAvailable()
    var loading: Bool = false
    var error: String?

    /// Standard hydration heuristic — 30 ml per kg of body weight.
    /// Falls back to a sensible default (70 kg → 2100 ml) when HealthKit
    /// doesn't have a recent weight sample.
    var recommendedWaterMl: Int {
        let kg = bodyMassKg ?? 70
        return Int((kg * 30).rounded())
    }

    /// At 200 ml per glass — rounded up so the user has an integer target.
    var glassesNeeded: Int {
        max(1, Int(ceil(Double(recommendedWaterMl) / 200.0)))
    }

    private let readTypes: Set<HKObjectType> = [
        HKQuantityType(.stepCount),
        HKCategoryType(.sleepAnalysis),
        HKQuantityType(.bodyMass),
        HKQuantityType(.height),
        // Fitness reads — Apple's Move/Exercise ring metrics + raw workouts.
        // Active energy + exercise time are zero on iPhone-only users, which
        // is fine — UI shows a graceful "no data yet" hint.
        HKQuantityType(.activeEnergyBurned),
        HKQuantityType(.appleExerciseTime),
        HKObjectType.workoutType(),
    ]

    /// Triggers Apple's permission sheet. After the user responds, refresh data.
    /// Note: Apple does not let us read whether the user said "yes" for read-only
    /// types (privacy). We just attempt the read after.
    func requestAuthorization() async {
        guard available else { return }
        do {
            try await healthStore.requestAuthorization(toShare: [], read: readTypes)
            authorizationRequested = true
            await refresh()
        } catch {
            self.error = error.localizedDescription
        }
    }

    func refresh() async {
        guard available else { return }
        loading = true
        defer { loading = false }
        async let stepsResult     = readStepsToday()
        async let sleepResult     = readSleepLastNight()
        async let weightResult    = readMostRecentBodyMassKg()
        async let heightResult    = readMostRecentHeightMeters()
        async let energyResult    = readActiveEnergyKcalToday()
        async let exerciseResult  = readExerciseMinutesToday()
        async let workoutsResult  = readWorkoutsThisWeek()
        stepsToday           = (try? await stepsResult)    ?? 0
        sleepHoursLastNight  = (try? await sleepResult)    ?? 0
        bodyMassKg           =  try? await weightResult
        heightMeters         =  try? await heightResult
        activeEnergyKcal     = (try? await energyResult)   ?? 0
        exerciseMinutesToday = (try? await exerciseResult) ?? 0
        workoutsThisWeek     = (try? await workoutsResult) ?? 0
    }

    // MARK: - Queries

    private func readStepsToday() async throws -> Int {
        let stepType = HKQuantityType(.stepCount)
        let startOfDay = Calendar.current.startOfDay(for: Date())
        let predicate = HKQuery.predicateForSamples(withStart: startOfDay, end: Date())

        let descriptor = HKStatisticsQueryDescriptor(
            predicate: HKSamplePredicate.quantitySample(type: stepType, predicate: predicate),
            options: .cumulativeSum
        )
        let result = try await descriptor.result(for: healthStore)
        let count = result?.sumQuantity()?.doubleValue(for: .count()) ?? 0
        return Int(count)
    }

    private func readSleepLastNight() async throws -> Double {
        let sleepType = HKCategoryType(.sleepAnalysis)
        // Window: yesterday 00:00 → now. Covers any sleep session that ended today.
        let cal = Calendar.current
        let start = cal.date(byAdding: .day, value: -1, to: cal.startOfDay(for: Date())) ?? Date()
        let predicate = HKQuery.predicateForSamples(withStart: start, end: Date())

        let descriptor = HKSampleQueryDescriptor(
            predicates: [.categorySample(type: sleepType, predicate: predicate)],
            sortDescriptors: [],
            limit: 200
        )
        let samples = try await descriptor.result(for: healthStore)

        // iOS 16+ HKCategoryValueSleepAnalysis values:
        //   inBed=0, asleepUnspecified=1, awake=2, asleepCore=3, asleepDeep=4, asleepREM=5
        // We count "asleep" states (1, 3, 4, 5) — exclude inBed and awake.
        let asleepValues: Set<Int> = [1, 3, 4, 5]
        var totalSeconds: TimeInterval = 0
        for sample in samples {
            if asleepValues.contains(sample.value) {
                totalSeconds += sample.endDate.timeIntervalSince(sample.startDate)
            }
        }
        return totalSeconds / 3600.0  // hours
    }

    /// Most-recent `.bodyMass` sample (kg). Optional because the user may
    /// have no weight history in Health.
    private func readMostRecentBodyMassKg() async throws -> Double? {
        let type = HKQuantityType(.bodyMass)
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: type)],
            sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)],
            limit: 1
        )
        let samples = try await descriptor.result(for: healthStore)
        guard let sample = samples.first else { return nil }
        return sample.quantity.doubleValue(for: .gramUnit(with: .kilo))
    }

    /// Most-recent `.height` sample (meters).
    private func readMostRecentHeightMeters() async throws -> Double? {
        let type = HKQuantityType(.height)
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: type)],
            sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)],
            limit: 1
        )
        let samples = try await descriptor.result(for: healthStore)
        guard let sample = samples.first else { return nil }
        return sample.quantity.doubleValue(for: .meter())
    }

    // MARK: - Fitness queries

    private func readActiveEnergyKcalToday() async throws -> Int {
        let type = HKQuantityType(.activeEnergyBurned)
        let startOfDay = Calendar.current.startOfDay(for: Date())
        let predicate = HKQuery.predicateForSamples(withStart: startOfDay, end: Date())
        let descriptor = HKStatisticsQueryDescriptor(
            predicate: HKSamplePredicate.quantitySample(type: type, predicate: predicate),
            options: .cumulativeSum
        )
        let result = try await descriptor.result(for: healthStore)
        let kcal = result?.sumQuantity()?.doubleValue(for: .kilocalorie()) ?? 0
        return Int(kcal.rounded())
    }

    private func readExerciseMinutesToday() async throws -> Int {
        let type = HKQuantityType(.appleExerciseTime)
        let startOfDay = Calendar.current.startOfDay(for: Date())
        let predicate = HKQuery.predicateForSamples(withStart: startOfDay, end: Date())
        let descriptor = HKStatisticsQueryDescriptor(
            predicate: HKSamplePredicate.quantitySample(type: type, predicate: predicate),
            options: .cumulativeSum
        )
        let result = try await descriptor.result(for: healthStore)
        let minutes = result?.sumQuantity()?.doubleValue(for: .minute()) ?? 0
        return Int(minutes.rounded())
    }

    /// Rolling last-7-days workout count. We only need the count, so we
    /// fetch a count-limited window rather than the full HKWorkout objects.
    private func readWorkoutsThisWeek() async throws -> Int {
        let cal = Calendar.current
        guard let since = cal.date(byAdding: .day, value: -7, to: Date()) else { return 0 }
        let predicate = HKQuery.predicateForSamples(withStart: since, end: Date())
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.workout(predicate)],
            sortDescriptors: [],
            limit: 500
        )
        let samples = try await descriptor.result(for: healthStore)
        return samples.count
    }
}
