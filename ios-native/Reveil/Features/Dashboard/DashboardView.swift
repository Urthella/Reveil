import SwiftUI

struct DashboardView: View {
    @Environment(LocaleStore.self) private var locale
    @State private var vm = DashboardViewModel()

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.background.ignoresSafeArea()

                ScrollView {
                    if vm.loading && vm.dashboard == nil {
                        ProgressView()
                            .frame(maxWidth: .infinity, minHeight: 300)
                    } else if let dashboard = vm.dashboard {
                        VStack(spacing: 16) {
                            StatsCards(dashboard: dashboard)
                            SuggestionsSection(existingHabits: dashboard.habits) { req in
                                _ = try? await vm.createHabit(req)
                            }
                            HealthSection()
                            WeeklyBarChart(weeklySummary: dashboard.weeklySummary)
                            ActivityFlowChart(
                                title: L.t("Activity — last 90 days", tr: "Aktivite — son 90 gün"),
                                logs: vm.allLogs
                            )
                            MoodTrendChart(logs: vm.allLogs)

                            if let progress = dashboard.progress {
                                LevelStrip(
                                    progress: progress,
                                    currentStreak: dashboard.currentStreak
                                )
                            }
                        }
                        .padding()
                    } else {
                        ContentUnavailableView(
                            L.t("Couldn't load dashboard", tr: "Pano yüklenemedi"),
                            systemImage: "exclamationmark.triangle",
                            description: Text(
                                vm.error ?? L.t("Pull to refresh", tr: "Yenilemek için çek")
                            )
                        )
                    }
                }
            }
            .navigationTitle(L.t("Dashboard", tr: "Pano"))
            .refreshable { await vm.load() }
            .task {
                // Every time the tab becomes visible, re-fetch so XP / streak
                // / completedToday picked up from a Home-tab Mark-Done show up
                // here without the user having to pull-to-refresh.
                await vm.load()
            }
            .onReceive(NotificationCenter.default.publisher(for: DataBus.habitDataChanged)) { _ in
                // Mutations from Home / Recovery / LogSheet broadcast on this
                // channel — keep dashboard numbers honest without TabView
                // re-mount tricks.
                Task { await vm.load() }
            }
        }
    }
}

private struct LevelStrip: View {
    let progress: LevelInfo
    let currentStreak: Int

    private var fillRatio: Double {
        guard progress.xpToNextLevel > 0 else { return 0 }
        // Clamp [0,1] — the backend can return xpInLevel slightly past
        // xpToNextLevel on the boundary tick before levelFromXp rebases,
        // and an unclamped ratio overflows the bar visually.
        return min(1.0, max(0.0, Double(progress.xpInLevel) / Double(progress.xpToNextLevel)))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 12) {
                Label(
                    L.t("Level \(progress.level)", tr: "Seviye \(progress.level)"),
                    systemImage: "star.fill"
                )
                .foregroundStyle(Theme.brand)
                .font(.subheadline.weight(.semibold))
                Spacer()
                // Streak chip sits alongside the level badge so the user reads
                // their "progress signal" (XP + flame) at a single glance.
                StreakChip(streak: currentStreak)
            }

            HStack {
                Text("\(progress.xpInLevel) / \(progress.xpToNextLevel) XP")
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(Theme.textSecondary)
                Spacer()
            }

            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    RoundedRectangle(cornerRadius: 4)
                        .fill(Theme.border)
                    RoundedRectangle(cornerRadius: 4)
                        .fill(Theme.brand)
                        .frame(width: max(0, geo.size.width * fillRatio))
                }
            }
            .frame(height: 8)
        }
        .padding(14)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
        .overlay(
            RoundedRectangle(cornerRadius: 12).stroke(Theme.border, lineWidth: 1)
        )
    }
}
