import SwiftUI
import UIKit

struct LogSheet: View {
    let habit: Habit
    var initialDate: String = TrackingViewModel.todayISO()
    let onLogged: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(LocaleStore.self) private var locale
    @Environment(XPToastController.self) private var xpToast
    @State private var vm = TrackingViewModel()
    @State private var moodScore: Double = 7
    @State private var notes: String = ""
    @State private var status: LogStatus = .completed
    @State private var error: String?
    @State private var showingVoiceJournal = false

    enum LogStatus: String, CaseIterable, Identifiable {
        case completed, frozen
        var id: String { rawValue }
        var label: String {
            switch self {
            case .completed: return L.t("Done",   tr: "Yapıldı")
            case .frozen:    return L.t("Freeze", tr: "Donduruldu")
            }
        }
    }

    private var moodEmoji: String {
        switch Int(moodScore.rounded()) {
        case ...2:  return "😞"
        case 3...4: return "😕"
        case 5...6: return "😐"
        case 7...8: return "🙂"
        default:    return "😄"
        }
    }

    private var moodColor: Color {
        if moodScore <= 3 { return .red }
        if moodScore <= 5 { return .orange }
        if moodScore <= 7 { return .yellow }
        return .green
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack {
                        Image(systemName: HabitCategory(rawValue: habit.category)?.icon ?? "circle")
                            .foregroundStyle(Theme.brand)
                        Text(habit.title)
                            .font(.headline)
                            .foregroundStyle(Theme.textPrimary)
                        Spacer()
                        Text(initialDate)
                            .font(.caption)
                            .foregroundStyle(Theme.textMuted)
                    }
                }

                Section(L.t("How did you feel?", tr: "Bugün nasıl hissettin?")) {
                    VStack(spacing: 12) {
                        HStack(alignment: .firstTextBaseline) {
                            Text(moodEmoji).font(.system(size: 56))
                            Spacer()
                            Text("\(Int(moodScore.rounded()))/10")
                                .font(.title.bold())
                                .foregroundStyle(moodColor)
                                .monospacedDigit()
                        }
                        Slider(value: $moodScore, in: 1...10, step: 1)
                            .tint(moodColor)
                    }
                    .padding(.vertical, 4)
                }

                Section(L.t("Status", tr: "Durum")) {
                    Picker("", selection: $status) {
                        ForEach(LogStatus.allCases) { Text($0.label).tag($0) }
                    }
                    .pickerStyle(.segmented)

                    if status == .frozen {
                        Text(L.t(
                            "Frozen days protect your streak — useful for sick or travel days.",
                            tr: "Donmuş günler seriyi korur — hasta veya seyahatte olduğun günlerde kullan."
                        ))
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                    }
                }

                Section {
                    TextField(
                        L.t("Anything to remember…", tr: "Hatırlamak istediğin bir şey…"),
                        text: $notes,
                        axis: .vertical
                    )
                    .lineLimit(3...6)
                    Button {
                        showingVoiceJournal = true
                    } label: {
                        HStack {
                            Image(systemName: "mic.fill")
                            Text(L.t("Speak instead", tr: "Sesle gir"))
                                .bold()
                            Spacer()
                            Text(L.t("AI mood", tr: "AI mood"))
                                .font(.caption2)
                                .foregroundStyle(Theme.textMuted)
                        }
                    }
                    .buttonStyle(.borderless)
                    .tint(Theme.brand)
                } header: {
                    Text(L.t("Notes (optional)", tr: "Notlar (isteğe bağlı)"))
                } footer: {
                    Text(L.t(
                        "Voice → on-device transcript → sentiment → auto mood.",
                        tr: "Ses → cihazda metne → duygu analizi → otomatik mood."
                    ))
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
                }

                if let error {
                    Section { Text(error).foregroundStyle(Theme.error) }
                }
            }
            .scrollContentBackground(.hidden)
            .background(Theme.background)
            .navigationTitle(L.t("Log today", tr: "Bugünü kaydet"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button(L.t("Cancel", tr: "İptal")) { dismiss() }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        Task { await save() }
                    } label: {
                        if vm.saving { ProgressView() } else { Text(L.t("Save", tr: "Kaydet")).bold() }
                    }
                    .disabled(vm.saving)
                }
            }
            .sheet(isPresented: $showingVoiceJournal) {
                VoiceJournalSheet { transcript, inferredMood in
                    notes = transcript
                    moodScore = Double(inferredMood)
                }
            }
        }
    }

    private func save() async {
        error = nil
        let req = CreateLogRequest(
            habitId: habit.id,
            date: initialDate,
            completed: status == .completed,
            frozen: status == .frozen,
            moodScore: Int(moodScore.rounded()),
            notes: notes.isEmpty ? nil : notes
        )
        do {
            _ = try await vm.log(req)
            if status == .completed {
                await ReveilActivityController.shared.updateLatestHabit(
                    title: habit.title,
                    emoji: nil
                )
                // Brand-styled "+10 XP" toast — backend's XP/level engine
                // counts the log on its next dashboard read, so this is
                // immediate UI confirmation while the number stays the
                // source of truth.
                let polarityIsHarmful = habit.polarity == .harmful
                xpToast.show(
                    amount: 10,
                    emoji: polarityIsHarmful ? "🛡️" : "✨",
                    en: polarityIsHarmful
                        ? "Clean day — \"\(habit.title)\"."
                        : "Nice — \"\(habit.title)\" done.",
                    tr: polarityIsHarmful
                        ? "Temiz gün — \"\(habit.title)\"."
                        : "Tebrikler — \"\(habit.title)\" tamam."
                )
            } else {
                Haptic.success()
            }
            onLogged()
            dismiss()
        } catch {
            Haptic.error()
            self.error = error.localizedDescription
        }
    }
}
