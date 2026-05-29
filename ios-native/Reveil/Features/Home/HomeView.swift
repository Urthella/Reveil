import SwiftUI

struct HomeView: View {
    @Environment(LocaleStore.self) private var locale
    @Environment(AuthStore.self) private var auth
    @Environment(XPToastController.self) private var xpToast

    @State private var vm = HomeViewModel()
    @State private var health = HealthStore.shared
    @State private var hydration = HydrateProgressStore.shared
    @State private var showingCreate = false
    @State private var showingTemplates = false
    @State private var lastSeenLevel: Int? = nil
    @State private var levelUpConfetti = false

    private var tr: Bool { locale.current == "tr" }

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.background.ignoresSafeArea()

                ScrollView {
                    VStack(spacing: Spacing.l) {
                        if vm.dashboard == nil && vm.loading {
                            homeSkeleton
                        } else {
                            greetingHeader
                            levelRingCard
                            todayProgressCard

                            if !vm.benevolentToday.isEmpty {
                                section(
                                    title: L.t("Do today", tr: "Bugün yap"),
                                    items: vm.benevolentToday,
                                    actionLabel: L.t("Mark done", tr: "Tamam"),
                                    doneLabel: L.t("Done", tr: "Yapıldı")
                                ) { habit in
                                    await markDone(habit)
                                }
                            }

                            if !vm.harmfulToday.isEmpty {
                                section(
                                    title: L.t("Avoid today", tr: "Bugün uzak dur"),
                                    items: vm.harmfulToday,
                                    actionLabel: L.t("Clean today", tr: "Bugün temizim"),
                                    doneLabel: L.t("Clean", tr: "Temiz")
                                ) { habit in
                                    await markClean(habit)
                                }
                            }

                            if vm.benevolentToday.isEmpty && vm.harmfulToday.isEmpty {
                                emptyHint
                            }

                            if !vm.allHabits.isEmpty {
                                allHabitsSection
                            }
                        }
                    }
                    .padding(Spacing.l)
                }
            }
            .navigationDestination(for: Habit.self) { habit in
                HabitDetailView(habit: habit)
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Button {
                            showingTemplates = true
                        } label: {
                            Label(
                                L.t("Browse templates", tr: "Şablonlara göz at"),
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
            .sheet(isPresented: $showingCreate) {
                CreateHabitView { req in
                    _ = try await vm.createHabit(req)
                }
            }
            .sheet(isPresented: $showingTemplates) {
                TemplateBrowserSheet(mode: .both) { req in
                    _ = try? await vm.createHabit(req)
                }
            }
            .refreshable {
                // Parallel — both are independent GETs, no need to serialize.
                async let a: Void = vm.load()
                async let b: Void = vm.loadAllHabits()
                _ = await (a, b)
                await reconcileHydrationWithBackend()
            }
            .task {
                async let a: Void = vm.load()
                async let b: Void = vm.loadAllHabits()
                async let c: Void = refreshHealth()
                _ = await (a, b, c)
                await reconcileHydrationWithBackend()
            }
            .onReceive(NotificationCenter.default.publisher(for: DataBus.habitDataChanged)) { _ in
                // Catches clean check-ins from Recovery and saves from LogSheet
                // so the Home greeting / progress ring / all-habits list stay
                // in sync without TabView lifecycle assumptions.
                Task {
                    async let a: Void = vm.load()
                    async let b: Void = vm.loadAllHabits()
                    _ = await (a, b)
                    await reconcileHydrationWithBackend()
                }
            }
            .onChange(of: vm.dashboard?.progress?.level) { oldLevel, newLevel in
                // Fire confetti the moment XP crosses into a new level. Skip
                // the very first load (oldLevel nil) — that's the initial
                // server state, not a real level-up event.
                guard let newLevel else { return }
                if let prev = lastSeenLevel, newLevel > prev {
                    Haptic.celebrate()
                    levelUpConfetti = true
                    xpToast.show(
                        amount: 0,
                        emoji: "🏆",
                        en: "Level \(newLevel)! Keep going.",
                        tr: "Seviye \(newLevel)! Devam et."
                    )
                }
                lastSeenLevel = newLevel
            }
            .overlay(
                ConfettiView(isActive: $levelUpConfetti)
                    .allowsHitTesting(false)
            )
        }
    }

    private func refreshHealth() async {
        if !health.authorizationRequested {
            await health.requestAuthorization()
        } else {
            await health.refresh()
        }
        hydration.refresh()
    }

    /// Hydrate row's glass count lives in UserDefaults while `completedToday`
    /// lives on the backend. Backend is the source of truth — we reconcile
    /// in both directions so a `demo/reset-today` wipe (or just the daily
    /// midnight roll-over) clears the local counter too, and a backend log
    /// added from another surface (e.g. LogSheet) is reflected in the row.
    private func reconcileHydrationWithBackend() async {
        guard let habits = vm.dashboard?.habits,
              let hydrateHabit = habits.first(where: { $0.title.looksLikeHydration }) else { return }
        let target = health.glassesNeeded
        if hydrateHabit.completedToday && hydration.glasses < target {
            // Backend says done — fast-forward UD so the row renders done.
            while hydration.glasses < target {
                _ = hydration.increment(cap: target)
            }
        } else if !hydrateHabit.completedToday && hydration.glasses >= target {
            // Backend says NOT done but local says complete (stale state —
            // demo reset / midnight rollover / external wipe). Trust the
            // backend and reset the local counter so the row goes back to
            // 0/N and the +Glass button re-activates.
            hydration.reset()
        }
        // In-progress local counts (0 < glasses < target) are preserved —
        // user might still be incrementing, no decision possible.
    }

    // MARK: - Hero pieces

    private var greetingHeader: some View {
        HStack(alignment: .firstTextBaseline) {
            VStack(alignment: .leading, spacing: 4) {
                Text(greetingEmoji() + " " + greetingText())
                    .font(.h2)
                    .foregroundStyle(Theme.textPrimary)
                if case let .signedIn(uid) = auth.state {
                    Text(uid == "demo-user"
                         ? L.t("Welcome back, demo", tr: "Hoş geldin, demo")
                         : uid)
                        .font(.caption)
                        .foregroundStyle(Theme.textMuted)
                }
            }
            Spacer()
        }
    }

    private var levelRingCard: some View {
        HStack(spacing: Spacing.l) {
            xpRing
            VStack(alignment: .leading, spacing: 4) {
                Text(L.t(
                    "Level \(vm.dashboard?.progress?.level ?? 0)",
                    tr: "Seviye \(vm.dashboard?.progress?.level ?? 0)"
                ))
                .font(.h3)
                .foregroundStyle(Theme.textPrimary)
                Text(L.t(
                    "\(vm.dashboard?.progress?.xpInLevel ?? 0) / \(vm.dashboard?.progress?.xpToNextLevel ?? 100) XP",
                    tr: "\(vm.dashboard?.progress?.xpInLevel ?? 0) / \(vm.dashboard?.progress?.xpToNextLevel ?? 100) XP"
                ))
                .font(.caption.monospacedDigit())
                .foregroundStyle(Theme.textSecondary)
                Text(L.t(
                    "Streak \(vm.dashboard?.currentStreak ?? 0) days",
                    tr: "Seri \(vm.dashboard?.currentStreak ?? 0) gün"
                ))
                .font(.caption)
                .foregroundStyle(Theme.brand)
            }
            Spacer()
        }
        .padding(Spacing.m)
        .background(
            LinearGradient(
                colors: [Theme.brand.opacity(0.22), Theme.surface],
                startPoint: .topLeading, endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: Radii.l)
        )
        .overlay(RoundedRectangle(cornerRadius: Radii.l).stroke(Theme.brand.opacity(0.3), lineWidth: 1))
    }

    private var xpRing: some View {
        let progress = vm.dashboard?.progress
        let ratio: Double = {
            guard let p = progress, p.xpToNextLevel > 0 else { return 0 }
            return min(1.0, Double(p.xpInLevel) / Double(p.xpToNextLevel))
        }()
        return ZStack {
            Circle()
                .stroke(Theme.brand.opacity(0.18), lineWidth: 8)
            Circle()
                .trim(from: 0, to: ratio)
                .stroke(Theme.brand, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .animation(.spring(response: 0.6, dampingFraction: 0.8), value: ratio)
            VStack(spacing: 0) {
                Text("\(Int(ratio * 100))%")
                    .font(.title3.bold().monospacedDigit())
                    .foregroundStyle(Theme.brand)
                Text("XP")
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
            }
        }
        .frame(width: 72, height: 72)
    }

    private var todayProgressCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                Text("\(vm.completedToday)")
                    .font(.system(size: 30, weight: .bold))
                    .foregroundStyle(Theme.brand)
                Text(L.t("of \(vm.totalHabits) habits today", tr: "/ \(vm.totalHabits) bugün"))
                    .font(.subheadline)
                    .foregroundStyle(Theme.textSecondary)
                Spacer()
                if vm.todayProgress >= 1.0 && vm.totalHabits > 0 {
                    Label(L.t("Complete", tr: "Tamam"), systemImage: "checkmark.seal.fill")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.green)
                }
            }
            ProgressView(value: vm.todayProgress)
                .tint(Theme.brand)
        }
        .padding(Spacing.m)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
        .overlay(RoundedRectangle(cornerRadius: Radii.m).stroke(Theme.border, lineWidth: 1))
    }

    @ViewBuilder
    private func section(
        title: String,
        items: [HabitWithProgress],
        actionLabel: String,
        doneLabel: String,
        onAct: @escaping (HabitWithProgress) async -> Void
    ) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s) {
            Text(title)
                .font(.caption.weight(.semibold))
                .foregroundStyle(Theme.textMuted)
                .textCase(.uppercase)
            VStack(spacing: Spacing.s) {
                ForEach(items) { habit in
                    if habit.title.looksLikeHydration {
                        HydrateRow(
                            habit: habit,
                            target: health.glassesNeeded,
                            count: hydration.glasses,
                            recommendedMl: health.recommendedWaterMl,
                            bodyMassKg: health.bodyMassKg,
                            doneLabel: doneLabel,
                            onAddGlass: {
                                // Cap at target so the row never reads "12/11"
                                // and the +Glass button can't be tapped past
                                // the daily goal.
                                let target = health.glassesNeeded
                                let next = hydration.increment(cap: target)
                                Haptic.tap()
                                // Hitting the target auto-marks the habit done
                                // (single backend log + the usual XP toast).
                                if next >= target && !habit.completedToday {
                                    Task { await onAct(habit) }
                                }
                            }
                        )
                    } else {
                        TodayHabitRow(
                            habit: habit,
                            actionLabel: actionLabel,
                            doneLabel: doneLabel,
                            onAct: { await onAct(habit) }
                        )
                    }
                }
            }
        }
    }

    // MARK: - Loading skeleton

    @ViewBuilder private var homeSkeleton: some View {
        VStack(spacing: Spacing.l) {
            // Greeting placeholder
            HStack {
                VStack(alignment: .leading, spacing: 8) {
                    SkeletonBlock(height: 28, width: 220)
                    SkeletonBlock(height: 14, width: 120)
                }
                Spacer()
            }

            // Level ring card placeholder
            HStack(spacing: Spacing.l) {
                RoundedRectangle(cornerRadius: 36)
                    .fill(Theme.surfaceAlt)
                    .frame(width: 72, height: 72)
                    .shimmering()
                VStack(alignment: .leading, spacing: 6) {
                    SkeletonBlock(height: 20, width: 100)
                    SkeletonBlock(height: 14, width: 140)
                    SkeletonBlock(height: 14, width: 90)
                }
                Spacer()
            }
            .padding(Spacing.m)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.l))

            // Today card placeholder
            VStack(alignment: .leading, spacing: 12) {
                SkeletonBlock(height: 30, width: 180)
                SkeletonBlock(height: 8, radius: 4)
            }
            .padding(Spacing.m)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))

            // Row placeholders
            ForEach(0..<3, id: \.self) { _ in
                HStack(spacing: Spacing.m) {
                    Circle().fill(Theme.surfaceAlt).frame(width: 28, height: 28).shimmering()
                    VStack(alignment: .leading, spacing: 6) {
                        SkeletonBlock(height: 14, width: 160)
                        SkeletonBlock(height: 11, width: 80)
                    }
                    Spacer()
                    SkeletonBlock(height: 28, width: 72, radius: 14)
                }
                .padding(Spacing.m)
                .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
            }
        }
    }

    // MARK: - All habits section (took over from the now-deleted HabitsListView)

    @ViewBuilder private var allHabitsSection: some View {
        VStack(alignment: .leading, spacing: Spacing.s) {
            HStack {
                Text(L.t("All habits", tr: "Tüm alışkanlıklar"))
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Theme.textMuted)
                    .textCase(.uppercase)
                Spacer()
                Text("\(vm.allHabits.count)")
                    .font(.caption2.monospacedDigit())
                    .foregroundStyle(Theme.textMuted)
            }

            VStack(spacing: Spacing.s) {
                ForEach(vm.allHabits) { habit in
                    NavigationLink(value: habit) {
                        AllHabitRow(habit: habit)
                    }
                    .buttonStyle(.plain)
                    .contextMenu {
                        Button {
                            Haptic.tap()
                            Task { await vm.togglePause(habit) }
                        } label: {
                            Label(
                                habit.active
                                    ? L.t("Pause", tr: "Duraklat")
                                    : L.t("Resume", tr: "Devam ettir"),
                                systemImage: habit.active ? "pause.fill" : "play.fill"
                            )
                        }
                        Button(role: .destructive) {
                            Haptic.tap(.heavy)
                            Task { await vm.deleteHabit(habit) }
                        } label: {
                            Label(L.t("Delete", tr: "Sil"), systemImage: "trash")
                        }
                    }
                }
            }
        }
    }

    @ViewBuilder
    private var emptyHint: some View {
        VStack(spacing: Spacing.m) {
            Spacer().frame(height: Spacing.l)
            Image(systemName: "plus.circle.dashed")
                .font(.system(size: 48))
                .foregroundStyle(Theme.textMuted)
            Text(L.t("No habits yet — tap + above to add your first.",
                     tr: "Henüz alışkanlık yok — yukarıdaki + ile ilkini ekle."))
                .font(.bodyR)
                .foregroundStyle(Theme.textSecondary)
                .multilineTextAlignment(.center)
        }
        .padding(Spacing.l)
    }

    // MARK: - Actions

    private func markDone(_ habit: HabitWithProgress) async {
        do {
            _ = try await vm.markDone(habit)
            xpToast.show(
                amount: 10,
                emoji: "✨",
                en: "Nice — \"\(habit.title)\" done.",
                tr: "Tebrikler — \"\(habit.title)\" tamam."
            )
        } catch {
            Haptic.error()
        }
    }

    private func markClean(_ habit: HabitWithProgress) async {
        do {
            _ = try await vm.markClean(habit)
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

    // MARK: - Greeting helpers

    private func greetingEmoji() -> String {
        let h = Calendar.current.component(.hour, from: Date())
        switch h {
        case 5..<12:  return "☀️"
        case 12..<17: return "🌤️"
        case 17..<21: return "🌇"
        default:      return "🌙"
        }
    }

    private func greetingText() -> String {
        let h = Calendar.current.component(.hour, from: Date())
        switch h {
        case 5..<12:  return L.t("Good morning",   tr: "Günaydın")
        case 12..<17: return L.t("Good afternoon", tr: "İyi öğleden sonralar")
        case 17..<21: return L.t("Good evening",   tr: "İyi akşamlar")
        default:      return L.t("Good night",     tr: "İyi geceler")
        }
    }
}

// MARK: - All habits row (full Habit, navigates to detail)

private struct AllHabitRow: View {
    let habit: Habit

    private var categoryLabel: String {
        HabitCategory(rawValue: habit.category)?.label ?? habit.category.capitalized
    }

    private var categoryIcon: String {
        HabitCategory(rawValue: habit.category)?.icon ?? "circle"
    }

    var body: some View {
        HStack(spacing: Spacing.m) {
            Image(systemName: categoryIcon)
                .font(.title3)
                .foregroundStyle(habit.polarity == .harmful ? .orange : Theme.brand)
                .frame(width: 28)

            VStack(alignment: .leading, spacing: 2) {
                Text(habit.title)
                    .font(.bodyStrong)
                    .foregroundStyle(Theme.textPrimary)
                Text(L.t(
                    "\(categoryLabel) · \(habit.weeklyTarget)×/week",
                    tr: "\(categoryLabel) · \(habit.weeklyTarget)×/hafta"
                ))
                .font(.caption2)
                .foregroundStyle(Theme.textMuted)
            }

            Spacer()

            if !habit.active {
                Text(L.t("Paused", tr: "Duraklatıldı"))
                    .font(.caption2.weight(.semibold))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Color.orange.opacity(0.18), in: Capsule())
                    .foregroundStyle(.orange)
            }

            Image(systemName: "chevron.right")
                .font(.caption.weight(.semibold))
                .foregroundStyle(Theme.textMuted)
        }
        .padding(Spacing.m)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
        .overlay(RoundedRectangle(cornerRadius: Radii.m).stroke(Theme.border, lineWidth: 1))
    }
}

// MARK: - Hydrate row (HealthKit-aware, per-glass counter)

private struct HydrateRow: View {
    let habit: HabitWithProgress
    let target: Int
    let count: Int
    let recommendedMl: Int
    let bodyMassKg: Double?
    let doneLabel: String
    let onAddGlass: () -> Void

    private var progress: Double {
        guard target > 0 else { return 0 }
        return min(1.0, Double(count) / Double(target))
    }
    private var isComplete: Bool { count >= target }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: Spacing.m) {
                Image(systemName: "drop.fill")
                    .foregroundStyle(.cyan)
                    .frame(width: 28)

                VStack(alignment: .leading, spacing: 2) {
                    Text(habit.title)
                        .font(.bodyStrong)
                        .foregroundStyle(Theme.textPrimary)
                        .strikethrough(isComplete, color: Theme.textMuted)
                    if let weight = bodyMassKg {
                        Text(L.t(
                            "\(Int(weight.rounded())) kg → \(recommendedMl) ml/day",
                            tr: "\(Int(weight.rounded())) kg → günde \(recommendedMl) ml"
                        ))
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                    } else {
                        Text(L.t(
                            "~\(recommendedMl) ml/day (set weight in Health for personal target)",
                            tr: "~\(recommendedMl) ml/gün (kişisel hedef için Health'te kilo gir)"
                        ))
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                    }
                }

                Spacer()

                if isComplete {
                    Label(doneLabel, systemImage: "checkmark.circle.fill")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.green)
                }
            }

            HStack(spacing: Spacing.s) {
                // Defensive clamp: even if a stale UserDefaults count from
                // before the cap-on-increment fix is read on cold-start, the
                // visible number never exceeds the target.
                Text("\(min(count, target))/\(target)")
                    .font(.title3.weight(.bold).monospacedDigit())
                    .foregroundStyle(.cyan)
                    .contentTransition(.numericText())

                Text(L.t("glasses", tr: "bardak"))
                    .font(.caption)
                    .foregroundStyle(Theme.textMuted)

                Spacer()

                Button {
                    onAddGlass()
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: isComplete ? "checkmark" : "plus")
                        Text(isComplete
                             ? L.t("Done", tr: "Tamam")
                             : L.t("Glass", tr: "Bardak"))
                            .font(.caption.weight(.semibold))
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .foregroundStyle(.white)
                    .background(
                        LinearGradient(
                            colors: isComplete
                                ? [Color.green.opacity(0.55), Color.green.opacity(0.35)]
                                : [.cyan, Color(hex: "#3793FF")],
                            startPoint: .leading, endPoint: .trailing
                        ),
                        in: Capsule()
                    )
                }
                .buttonStyle(.pressableScale)
                .disabled(isComplete)
            }

            ProgressView(value: progress)
                .tint(.cyan)
        }
        .padding(Spacing.m)
        .background(
            LinearGradient(
                colors: [Color.cyan.opacity(0.08), Theme.surface],
                startPoint: .topLeading, endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: Radii.m)
        )
        .overlay(
            RoundedRectangle(cornerRadius: Radii.m)
                .stroke(isComplete ? .green.opacity(0.4) : .cyan.opacity(0.25), lineWidth: 1)
        )
        .opacity(isComplete ? 0.85 : 1.0)
    }
}

// MARK: - Today row (quick-log)

private struct TodayHabitRow: View {
    let habit: HabitWithProgress
    let actionLabel: String
    let doneLabel: String
    let onAct: () async -> Void

    @State private var inFlight = false

    private var categoryIcon: String {
        HabitCategory(rawValue: habit.category)?.icon ?? "circle"
    }

    var body: some View {
        HStack(spacing: Spacing.m) {
            Image(systemName: categoryIcon)
                .foregroundStyle(habit.polarity == .harmful ? .orange : Theme.brand)
                .frame(width: 28)

            VStack(alignment: .leading, spacing: 4) {
                Text(habit.title)
                    .font(.bodyStrong)
                    .foregroundStyle(Theme.textPrimary)
                    .strikethrough(habit.completedToday, color: Theme.textMuted)
                HStack(spacing: 8) {
                    Text(L.t("\(habit.currentStreak) day streak",
                             tr: "\(habit.currentStreak) gün seri"))
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                    StreakHistoryDots(last7: habit.last7)
                }
            }

            Spacer()

            if habit.completedToday {
                Label(doneLabel, systemImage: "checkmark.circle.fill")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.green)
            } else {
                Button {
                    // Synchronous guard + assignment — assigning inFlight
                    // inside the Task lets a rapid second tap slip through
                    // before the body runs (same race the Suggestions /
                    // Templates buttons hit earlier; pattern fix is identical).
                    guard !inFlight else { return }
                    inFlight = true
                    Haptic.tap(.medium)
                    Task {
                        await onAct()
                        inFlight = false
                    }
                } label: {
                    Group {
                        if inFlight {
                            ProgressView().tint(.white)
                        } else {
                            Text(actionLabel)
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(.white)
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(
                        habit.polarity == .harmful
                            ? AnyShapeStyle(LinearGradient(colors: [.orange, .pink],
                                                           startPoint: .leading, endPoint: .trailing))
                            : AnyShapeStyle(LinearGradient(colors: [Theme.brand, Theme.brandDim],
                                                           startPoint: .leading, endPoint: .trailing)),
                        in: Capsule()
                    )
                }
                .buttonStyle(.pressableScale)
                .disabled(inFlight)
            }
        }
        .padding(Spacing.m)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
        .overlay(RoundedRectangle(cornerRadius: Radii.m).stroke(Theme.border, lineWidth: 1))
        .opacity(habit.completedToday ? 0.7 : 1.0)
    }
}
