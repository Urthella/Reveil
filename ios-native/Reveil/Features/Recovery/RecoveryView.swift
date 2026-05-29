import SwiftUI

struct RecoveryView: View {
    @Environment(LocaleStore.self) private var locale
    @Environment(XPToastController.self) private var xpToast
    @State private var vm = RecoveryViewModel()
    @State private var selectedHabit: HabitWithProgress?
    @State private var showingCreate = false
    @State private var showingTemplates = false

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.background.ignoresSafeArea()

                ScrollView {
                    if vm.loading && vm.recoveryHabits.isEmpty {
                        ProgressView()
                            .frame(maxWidth: .infinity, minHeight: 200)
                    } else if vm.recoveryHabits.isEmpty {
                        emptyState
                    } else {
                        VStack(spacing: 16) {
                            heroCard
                            ctaStrip
                            ForEach(vm.recoveryHabits) { habit in
                                RecoveryHabitCard(
                                    habit: habit,
                                    onUrge: { selectedHabit = habit },
                                    onCleanToday: { await markClean(habit) }
                                )
                            }
                        }
                        .padding()
                    }
                }
            }
            .navigationTitle(L.t("Recovery", tr: "İyileşme"))
            .toolbar {
                if !vm.recoveryHabits.isEmpty {
                    ToolbarItem(placement: .topBarTrailing) {
                        Menu {
                            Button {
                                showingTemplates = true
                            } label: {
                                Label(
                                    L.t("Choose a template", tr: "Bir şablon seç"),
                                    systemImage: "sparkles"
                                )
                            }
                            Button {
                                showingCreate = true
                            } label: {
                                Label(
                                    L.t("Create from scratch", tr: "Sıfırdan oluştur"),
                                    systemImage: "plus"
                                )
                            }
                        } label: {
                            Image(systemName: "plus")
                        }
                    }
                }
            }
            .refreshable { await vm.load() }
            .task {
                // Unconditional — TabView keeps inactive tabs alive, so a
                // guarded load would miss habits created from Home and miss
                // streak/XP changes from cross-tab mutations.
                await vm.load()
            }
            .onReceive(NotificationCenter.default.publisher(for: DataBus.habitDataChanged)) { _ in
                Task { await vm.load() }
            }
            .sheet(item: $selectedHabit) { habit in
                TriggerJournalSheet(habit: habit) {
                    Task { await vm.load() }
                }
            }
            .sheet(isPresented: $showingCreate) {
                CreateHabitView(
                    onCreate: { req in try await vm.create(req) },
                    initialCategory: .recovery
                )
            }
            .sheet(isPresented: $showingTemplates) {
                TemplateBrowserSheet(mode: .recovery) { req in
                    try? await vm.create(req)
                }
            }
        }
    }

    @ViewBuilder private var emptyState: some View {
        VStack(spacing: Spacing.l) {
            Spacer().frame(height: Spacing.xl)

            ZStack {
                Circle()
                    .fill(
                        LinearGradient(
                            colors: [Color.green.opacity(0.30), Color.green.opacity(0.08)],
                            startPoint: .top, endPoint: .bottom
                        )
                    )
                    .frame(width: 120, height: 120)
                Image(systemName: "shield.fill")
                    .font(.system(size: 56, weight: .semibold))
                    .foregroundStyle(.green)
            }

            VStack(spacing: Spacing.s) {
                Text(L.t("Start a recovery habit", tr: "Bir iyileşme alışkanlığı başlat"))
                    .font(.h3)
                    .foregroundStyle(Theme.textPrimary)
                    .multilineTextAlignment(.center)
                Text(L.t(
                    "Track relapse prevention day-by-day. Log urges to protect your streak — honesty is the muscle.",
                    tr: "Nüks önlemeyi günü gününe takip et. Seriyi korumak için dürtüleri kaydet — dürüstlük antrenmanın kendisi."
                ))
                .font(.bodyR)
                .foregroundStyle(Theme.textSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, Spacing.l)
            }

            VStack(spacing: Spacing.s) {
                Button {
                    showingTemplates = true
                } label: {
                    HStack(spacing: Spacing.s) {
                        Image(systemName: "sparkles")
                        Text(L.t("Choose a template", tr: "Bir şablon seç"))
                            .font(.buttonR)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, Spacing.m)
                    .foregroundStyle(.white)
                    .background(Theme.brand, in: Capsule())
                }

                Button {
                    showingCreate = true
                } label: {
                    HStack(spacing: Spacing.s) {
                        Image(systemName: "plus")
                        Text(L.t("Create from scratch", tr: "Sıfırdan oluştur"))
                            .font(.buttonR)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, Spacing.m)
                    .foregroundStyle(Theme.textPrimary)
                    .background(Theme.surface, in: Capsule())
                    .overlay(Capsule().stroke(Theme.border, lineWidth: 1))
                }
            }
            .padding(.horizontal, Spacing.l)

            Spacer()
        }
        .padding(.horizontal, Spacing.l)
        .frame(maxWidth: .infinity, minHeight: 520)
    }

    @ViewBuilder private var ctaStrip: some View {
        HStack(spacing: Spacing.s) {
            Button {
                Haptic.tap()
                showingTemplates = true
            } label: {
                HStack(spacing: 6) {
                    Image(systemName: "sparkles")
                    Text(L.t("Templates", tr: "Şablonlar"))
                        .font(.subheadline.weight(.semibold))
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, Spacing.m - 2)
                .foregroundStyle(.white)
                .background(
                    LinearGradient(
                        colors: [Theme.brand, Theme.brandDim],
                        startPoint: .leading, endPoint: .trailing
                    ),
                    in: Capsule()
                )
            }
            .buttonStyle(.pressableScale)

            Button {
                Haptic.tap()
                showingCreate = true
            } label: {
                HStack(spacing: 6) {
                    Image(systemName: "plus")
                    Text(L.t("New", tr: "Yeni"))
                        .font(.subheadline.weight(.semibold))
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, Spacing.m - 2)
                .foregroundStyle(Theme.textPrimary)
                .background(Theme.surface, in: Capsule())
                .overlay(Capsule().stroke(Theme.border, lineWidth: 1))
            }
            .buttonStyle(.pressableScale)
        }
    }

    @ViewBuilder private var heroCard: some View {
        if let best = vm.bestHabit {
            VStack(spacing: 6) {
                Image(systemName: "shield.fill")
                    .font(.system(size: 36))
                    .foregroundStyle(.green)
                Text("\(best.currentStreak)")
                    .font(.system(size: 64, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(.green)
                Text(L.t(
                    "days clean — \(best.title)",
                    tr: "gün temiz — \(best.title)"
                ))
                .font(.subheadline)
                .foregroundStyle(Theme.textSecondary)
                if vm.recoveryHabits.count > 1 {
                    Text(L.t(
                        "Total across all recovery habits: \(vm.totalDaysClean) days",
                        tr: "Tüm iyileşme alışkanlıklarında toplam: \(vm.totalDaysClean) gün"
                    ))
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
                }
            }
            .padding(20)
            .frame(maxWidth: .infinity)
            .background(
                LinearGradient(
                    colors: [Color.green.opacity(0.22), Color.green.opacity(0.05)],
                    startPoint: .top,
                    endPoint: .bottom
                ),
                in: RoundedRectangle(cornerRadius: 16)
            )
        }
    }
}

extension RecoveryView {
    fileprivate func markClean(_ habit: HabitWithProgress) async {
        do {
            try await vm.markCleanToday(habit)
            xpToast.show(
                amount: 10,
                emoji: "🛡️",
                en: "Clean day — \"\(habit.title)\".",
                tr: "Temiz gün — \"\(habit.title)\"."
            )
        } catch {
            Haptic.error()
        }
    }
}

private struct RecoveryHabitCard: View {
    let habit: HabitWithProgress
    let onUrge: () -> Void
    let onCleanToday: () async -> Void

    @State private var marking = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(habit.title)
                        .font(.headline)
                        .foregroundStyle(Theme.textPrimary)
                    Text(L.t(
                        "\(habit.consistencyScore)% consistency · \(habit.completedDays) clean days",
                        tr: "%\(habit.consistencyScore) tutarlılık · \(habit.completedDays) temiz gün"
                    ))
                    .font(.caption)
                    .foregroundStyle(Theme.textSecondary)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    Text("\(habit.currentStreak)")
                        .font(.title2.bold().monospacedDigit())
                        .foregroundStyle(.green)
                    Text(L.t("days", tr: "gün"))
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                }
            }

            // Unified 7-day timeline (see StreakHistoryDots — handles
            // frozen-day outlines + today-empty gradient affordance).
            StreakHistoryDots(last7: habit.last7)

            HStack(spacing: Spacing.s) {
                Button {
                    // Synchronous guard + assignment — see TodayHabitRow in
                    // HomeView for the same race fix. Without this, the
                    // optimistic-UI snapshot lag still lets a double-tap
                    // queue two POSTs before the disabled-binding catches up.
                    guard !marking, !habit.completedToday else { return }
                    marking = true
                    Haptic.tap(.medium)
                    Task {
                        await onCleanToday()
                        marking = false
                    }
                } label: {
                    HStack(spacing: 6) {
                        if habit.completedToday {
                            // Optimistic + post-success state — VM has already
                            // flipped completedToday locally, no spinner needed.
                            Image(systemName: "checkmark.shield.fill")
                            Text(L.t("Done today", tr: "Bugün yapıldı"))
                                .font(.subheadline.weight(.semibold))
                        } else {
                            Image(systemName: "checkmark.shield.fill")
                            Text(L.t("Clean today", tr: "Bugün temizim"))
                                .font(.subheadline.weight(.semibold))
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                    .foregroundStyle(.white)
                    .background(
                        LinearGradient(
                            colors: habit.completedToday
                                ? [Color.green.opacity(0.55), Color.green.opacity(0.35)]
                                : [.green, Color.green.opacity(0.75)],
                            startPoint: .leading, endPoint: .trailing
                        ),
                        in: Capsule()
                    )
                }
                .buttonStyle(.pressableScale)
                .disabled(habit.completedToday || marking)

                Button {
                    Haptic.tap()
                    onUrge()
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "exclamationmark.bubble.fill")
                        Text(L.t("Urge", tr: "Dürtü"))
                            .font(.subheadline.weight(.semibold))
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                    .foregroundStyle(.orange)
                    .background(Color.orange.opacity(0.15), in: Capsule())
                    .overlay(Capsule().stroke(Color.orange.opacity(0.4), lineWidth: 1))
                }
                .buttonStyle(.pressableScale)
            }
        }
        .padding(14)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
        .overlay(
            RoundedRectangle(cornerRadius: 12).stroke(Theme.border, lineWidth: 1)
        )
    }

}
