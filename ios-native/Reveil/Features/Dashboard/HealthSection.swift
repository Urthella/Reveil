import SwiftUI

struct HealthSection: View {
    @Environment(LocaleStore.self) private var locale
    // Shared singleton — same instance HomeView's Hydrate row + the AI
    // feedback request use, so one HealthKit fetch serves the whole app.
    @State private var store = HealthStore.shared

    var body: some View {
        if !store.available {
            EmptyView()
        } else {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Image(systemName: "heart.fill")
                        .foregroundStyle(.pink)
                    Text(L.t("Health & Activity", tr: "Sağlık & Aktivite"))
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Theme.textPrimary)
                    Spacer()
                    if store.loading {
                        ProgressView().controlSize(.small)
                    }
                }

                if !store.authorizationRequested {
                    Button {
                        Task { await store.requestAuthorization() }
                    } label: {
                        HStack {
                            Image(systemName: "applelogo")
                            Text(L.t("Connect Apple Health", tr: "Apple Health'e bağlan"))
                                .bold()
                            Spacer()
                            Image(systemName: "chevron.right")
                        }
                    }
                    .buttonStyle(.bordered)
                    .controlSize(.large)
                } else {
                    // Row 1 — Move ring + supporting cardio metrics
                    HStack(spacing: 10) {
                        HealthMetric(
                            icon: "figure.walk",
                            tint: .green,
                            value: formatSteps(store.stepsToday),
                            label: L.t("Steps today", tr: "Bugünkü adım")
                        )
                        HealthMetric(
                            icon: "flame.fill",
                            tint: .orange,
                            value: formatKcal(store.activeEnergyKcal),
                            label: L.t("Active kcal", tr: "Aktif kcal")
                        )
                        HealthMetric(
                            icon: "figure.run",
                            tint: .red,
                            value: formatMinutes(store.exerciseMinutesToday),
                            label: L.t("Exercise", tr: "Egzersiz")
                        )
                    }

                    // Row 2 — Recovery / workout-count + sleep
                    HStack(spacing: 10) {
                        HealthMetric(
                            icon: "dumbbell.fill",
                            tint: .pink,
                            value: "\(store.workoutsThisWeek)",
                            label: L.t("Workouts (7d)", tr: "Antrenman (7g)")
                        )
                        HealthMetric(
                            icon: "bed.double.fill",
                            tint: .indigo,
                            value: formatSleep(store.sleepHoursLastNight),
                            label: L.t("Last night", tr: "Dün gece")
                        )
                    }

                    if isAllEmpty {
                        Text(L.t(
                            "No HealthKit data yet. On a real device, this pulls from Apple Watch / iPhone Motion.",
                            tr: "Henüz HealthKit verisi yok. Gerçek cihazda Apple Watch / iPhone Motion'dan çekilir."
                        ))
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                    }
                }
            }
            .padding(14)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.border, lineWidth: 1))
            .task {
                if store.authorizationRequested {
                    await store.refresh()
                }
            }
        }
    }

    private func formatSteps(_ count: Int) -> String {
        if count >= 1000 {
            return String(format: "%.1fk", Double(count) / 1000)
        }
        return "\(count)"
    }

    private func formatSleep(_ hours: Double) -> String {
        guard hours > 0 else { return "—" }
        let h = Int(hours)
        let m = Int((hours - Double(h)) * 60)
        return L.t("\(h)h \(m)m", tr: "\(h)sa \(m)dk")
    }

    private func formatKcal(_ kcal: Int) -> String {
        guard kcal > 0 else { return "—" }
        if kcal >= 1000 { return String(format: "%.1fk", Double(kcal) / 1000) }
        return "\(kcal)"
    }

    private func formatMinutes(_ minutes: Int) -> String {
        guard minutes > 0 else { return "—" }
        if minutes >= 60 {
            let h = minutes / 60
            let m = minutes % 60
            return L.t("\(h)h \(m)m", tr: "\(h)sa \(m)dk")
        }
        return L.t("\(minutes)m", tr: "\(minutes)dk")
    }

    private var isAllEmpty: Bool {
        store.stepsToday == 0 &&
        store.sleepHoursLastNight == 0 &&
        store.activeEnergyKcal == 0 &&
        store.exerciseMinutesToday == 0 &&
        store.workoutsThisWeek == 0
    }
}

private struct HealthMetric: View {
    let icon: String
    let tint: Color
    let value: String
    let label: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Image(systemName: icon)
                .foregroundStyle(tint)
            Text(value)
                .font(.title3.bold())
                .monospacedDigit()
                .foregroundStyle(Theme.textPrimary)
            Text(label)
                .font(.caption2)
                .foregroundStyle(Theme.textMuted)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(tint.opacity(0.12), in: RoundedRectangle(cornerRadius: 10))
    }
}
