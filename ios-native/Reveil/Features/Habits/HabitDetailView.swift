import SwiftUI

struct HabitDetailView: View {
    let habit: Habit

    @Environment(LocaleStore.self) private var locale
    @State private var vm = TrackingViewModel()
    @State private var showingLog = false
    @State private var confettiActive = false

    /// Milestones where we trigger a confetti burst when streak hits them
    /// for the first time during this session.
    private static let streakMilestones: Set<Int> = [3, 7, 14, 30, 60, 100]

    private var todayLog: HabitLog? {
        vm.history.first(where: { $0.date == TrackingViewModel.todayISO() })
    }

    private var last7Days: [(date: String, log: HabitLog?)] {
        (0..<7).reversed().map { offset in
            let date = dateString(daysAgo: offset)
            return (date, vm.history.first(where: { $0.date == date }))
        }
    }

    private var categoryLabel: String {
        HabitCategory(rawValue: habit.category)?.label ?? habit.category.capitalized
    }

    var body: some View {
        List {
            // Header
            Section {
                VStack(alignment: .leading, spacing: 12) {
                    HStack(spacing: 12) {
                        Image(systemName: HabitCategory(rawValue: habit.category)?.icon ?? "circle")
                            .font(.title)
                            .foregroundStyle(Theme.brand)
                            .frame(width: 44, height: 44)
                            .background(Theme.brand.opacity(0.15), in: Circle())
                        VStack(alignment: .leading) {
                            Text(habit.title)
                                .font(.title3.weight(.semibold))
                                .foregroundStyle(Theme.textPrimary)
                            Text(L.t(
                                "\(habit.weeklyTarget)×/week · \(categoryLabel)",
                                tr: "\(habit.weeklyTarget)×/hafta · \(categoryLabel)"
                            ))
                            .font(.caption)
                            .foregroundStyle(Theme.textSecondary)
                        }
                    }
                    if let desc = habit.description, !desc.isEmpty {
                        Text(desc)
                            .font(.body)
                            .foregroundStyle(Theme.textPrimary)
                    }
                }
                .padding(.vertical, 4)
                .listRowBackground(Theme.surface)
            }

            // Last 7 days strip
            Section(L.t("Last 7 days", tr: "Son 7 gün")) {
                HStack(spacing: 8) {
                    ForEach(last7Days, id: \.date) { day in
                        VStack(spacing: 4) {
                            Text(weekdayLabel(day.date))
                                .font(.caption2)
                                .foregroundStyle(Theme.textMuted)
                            Circle()
                                .fill(dotColor(for: day.log))
                                .frame(width: 26, height: 26)
                                .overlay {
                                    if day.log?.frozen == true {
                                        Image(systemName: "snowflake")
                                            .font(.caption2)
                                            .foregroundStyle(.white)
                                    } else if day.log?.completed == true {
                                        Image(systemName: "checkmark")
                                            .font(.caption2.bold())
                                            .foregroundStyle(.white)
                                    }
                                }
                        }
                        .frame(maxWidth: .infinity)
                    }
                }
                .padding(.vertical, 4)
                .listRowBackground(Theme.surface)
            }

            // Log today button
            Section {
                Button {
                    showingLog = true
                } label: {
                    HStack {
                        Image(systemName: todayLog == nil ? "plus.circle.fill" : "pencil.circle.fill")
                        Text(todayLog == nil
                             ? L.t("Log today", tr: "Bugünü kaydet")
                             : L.t("Update today", tr: "Bugünü güncelle"))
                            .bold()
                        Spacer()
                        if let log = todayLog, let mood = log.moodScore {
                            Text("\(mood)/10")
                                .font(.subheadline)
                                .foregroundStyle(Theme.textSecondary)
                        }
                    }
                }
                .listRowBackground(Theme.surface)
            }

            // 90-day flow (per habit)
            Section {
                ActivityFlowChart(
                    title: L.t("Last 90 days", tr: "Son 90 gün"),
                    logs: vm.history
                )
                .listRowInsets(EdgeInsets())
                .listRowBackground(Color.clear)
            }

            // History
            Section(L.t("History", tr: "Geçmiş")) {
                if vm.history.isEmpty && !vm.loading {
                    Text(L.t(
                        "No logs yet — tap 'Log today' above",
                        tr: "Henüz kayıt yok — yukarıdan 'Bugünü kaydet'e dokun"
                    ))
                    .font(.caption)
                    .foregroundStyle(Theme.textMuted)
                    .listRowBackground(Theme.surface)
                } else {
                    ForEach(vm.history) { log in
                        HistoryRow(log: log)
                            .listRowBackground(Theme.surface)
                            .swipeActions(edge: .trailing) {
                                Button(role: .destructive) {
                                    Task { await vm.deleteLog(log) }
                                } label: {
                                    Label(L.t("Delete", tr: "Sil"), systemImage: "trash")
                                }
                            }
                    }
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Theme.background)
        .navigationTitle(L.t("Habit", tr: "Alışkanlık"))
        .navigationBarTitleDisplayMode(.inline)
        .refreshable { await vm.loadHistory(for: habit.id) }
        .task {
            if vm.history.isEmpty { await vm.loadHistory(for: habit.id) }
        }
        .sheet(isPresented: $showingLog) {
            LogSheet(habit: habit) {
                // onLogged — check if the new streak just hit a milestone.
                let newStreak = computeCurrentStreak(from: vm.history)
                if Self.streakMilestones.contains(newStreak) {
                    Haptic.celebrate()
                    confettiActive = true
                }
            }
        }
        .overlay(
            ConfettiView(isActive: $confettiActive)
                .allowsHitTesting(false)
        )
        .alert(L.t("Error", tr: "Hata"), isPresented: Binding(
            get: { vm.error != nil },
            set: { if !$0 { vm.error = nil } }
        )) {
            Button(L.t("OK", tr: "Tamam")) { vm.error = nil }
        } message: {
            Text(vm.error ?? "")
        }
    }

    // MARK: - Helpers

    private func dateString(daysAgo: Int) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        let date = Calendar.current.date(byAdding: .day, value: -daysAgo, to: Date()) ?? Date()
        return f.string(from: date)
    }

    private func weekdayLabel(_ iso: String) -> String {
        let inF = DateFormatter()
        inF.dateFormat = "yyyy-MM-dd"
        inF.locale = Locale(identifier: "en_US_POSIX")
        guard let date = inF.date(from: iso) else { return "?" }
        let outF = DateFormatter()
        outF.dateFormat = "EEE"
        // Honor app locale, falling back to system if not tr/en.
        outF.locale = Locale(identifier: LocaleStore.shared.current == "tr" ? "tr_TR" : "en_US")
        return String(outF.string(from: date).prefix(2))
    }

    /// Walk backwards from today, count consecutive completed days; freeze
    /// days are walked past without breaking the chain. Mirrors backend's
    /// `computeStats.currentStreak` so the milestone we celebrate locally
    /// matches the streak the user sees on the Dashboard next refresh.
    private func computeCurrentStreak(from logs: [HabitLog]) -> Int {
        let completed = Set(logs.filter { $0.completed && !$0.frozen }.map(\.date))
        let frozen = Set(logs.filter { $0.frozen }.map(\.date))
        let cal = Calendar.current
        var streak = 0
        for i in 0..<365 {
            let date = cal.date(byAdding: .day, value: -i, to: Date()) ?? Date()
            let iso = dateString(daysAgo: i)
            _ = date
            if completed.contains(iso) {
                streak += 1
            } else if frozen.contains(iso) {
                continue
            } else if i == 0 {
                continue
            } else {
                break
            }
        }
        return streak
    }

    private func dotColor(for log: HabitLog?) -> Color {
        guard let log else { return Theme.border }
        if log.frozen { return .blue }
        if log.completed { return .green }
        return Theme.textMuted
    }
}

private struct HistoryRow: View {
    let log: HabitLog

    private var moodEmoji: String? {
        guard let mood = log.moodScore else { return nil }
        switch mood {
        case ...2:  return "😞"
        case 3...4: return "😕"
        case 5...6: return "😐"
        case 7...8: return "🙂"
        default:    return "😄"
        }
    }

    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text(log.date)
                        .font(.body.weight(.medium))
                        .foregroundStyle(Theme.textPrimary)
                    if log.frozen {
                        Image(systemName: "snowflake").foregroundStyle(.blue).font(.caption)
                    } else if log.completed {
                        Image(systemName: "checkmark.circle.fill").foregroundStyle(.green).font(.caption)
                    }
                }
                if let notes = log.notes, !notes.isEmpty {
                    Text(notes)
                        .font(.caption)
                        .foregroundStyle(Theme.textSecondary)
                        .lineLimit(2)
                }
            }
            Spacer()
            if let emoji = moodEmoji, let mood = log.moodScore {
                VStack {
                    Text(emoji).font(.title3)
                    Text("\(mood)")
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                }
            }
        }
        .padding(.vertical, 2)
    }
}
