import SwiftUI

struct TriggerJournalSheet: View {
    let habit: HabitWithProgress
    let onLogged: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(LocaleStore.self) private var locale
    @State private var triggerType: TriggerType = .stress
    @State private var notes: String = ""
    @State private var saving = false
    @State private var error: String?

    enum TriggerType: String, CaseIterable, Identifiable {
        case stress, boredom, social, emotional, physical, other
        var id: String { rawValue }
        var label: String {
            switch self {
            case .stress:    return L.t("Stress",     tr: "Stres")
            case .boredom:   return L.t("Boredom",    tr: "Sıkıntı")
            case .social:    return L.t("Social cue", tr: "Sosyal ortam")
            case .emotional: return L.t("Emotional",  tr: "Duygusal")
            case .physical:  return L.t("Physical",   tr: "Fiziksel")
            case .other:     return L.t("Other",      tr: "Diğer")
            }
        }
        var icon: String {
            switch self {
            case .stress:    return "bolt.fill"
            case .boredom:   return "moon.zzz.fill"
            case .social:    return "person.2.fill"
            case .emotional: return "heart.fill"
            case .physical:  return "figure.walk"
            case .other:     return "questionmark.circle"
            }
        }
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack {
                        Image(systemName: "shield.fill")
                            .foregroundStyle(Theme.brand)
                        Text(habit.title)
                            .font(.headline)
                            .foregroundStyle(Theme.textPrimary)
                        Spacer()
                        Text(L.t(
                            "\(habit.currentStreak) days clean",
                            tr: "\(habit.currentStreak) gün temiz"
                        ))
                        .font(.caption.weight(.semibold))
                        .padding(.horizontal, 8).padding(.vertical, 4)
                        .background(Color.green.opacity(0.18), in: Capsule())
                        .foregroundStyle(.green)
                    }
                }

                Section(L.t("What triggered it?", tr: "Seni ne tetikledi?")) {
                    LazyVGrid(
                        columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())],
                        spacing: 8
                    ) {
                        ForEach(TriggerType.allCases) { type in
                            TriggerChip(
                                type: type,
                                selected: triggerType == type,
                                onTap: { triggerType = type }
                            )
                        }
                    }
                    .padding(.vertical, 4)
                }

                Section(L.t("Notes (what happened?)", tr: "Notlar (ne oldu?)")) {
                    TextField(
                        L.t(
                            "e.g. Stressful meeting, reached for phone…",
                            tr: "ör. Stresli toplantı, telefona uzandım…"
                        ),
                        text: $notes,
                        axis: .vertical
                    )
                    .lineLimit(3...6)
                }

                Section {
                    Text(L.t(
                        "Logging an urge **protects your streak** — it counts as a freeze day, not a relapse. Honesty here strengthens your recovery awareness.",
                        tr: "Bir dürtüyü kaydetmek **seriyi korur** — nüks değil, donmuş gün sayılır. Buradaki dürüstlük iyileşme farkındalığını güçlendirir."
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
            .navigationTitle(L.t("Log an urge", tr: "Dürtü kaydet"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button(L.t("Cancel", tr: "İptal")) { dismiss() }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        Task { await save() }
                    } label: {
                        if saving { ProgressView() } else { Text(L.t("Save", tr: "Kaydet")).bold() }
                    }
                    .disabled(saving)
                }
            }
        }
    }

    private func save() async {
        saving = true
        defer { saving = false }
        error = nil

        // Persist the rawValue (always English: stress/boredom/social/…) so
        // backend search/analytics stays consistent across TR/EN UIs. The
        // user-facing label is only ever used in the picker.
        let combinedNotes = "[\(triggerType.rawValue)] " + notes.trimmingCharacters(in: .whitespaces)
        let req = CreateLogRequest(
            habitId: habit.id,
            date: TrackingViewModel.todayISO(),
            completed: false,
            frozen: true,
            moodScore: nil,
            notes: combinedNotes
        )
        let client = APIClient.shared
        do {
            let _: HabitLog = try await client.post("tracking/log", body: req)
            DataBus.notifyHabitDataChanged()
            onLogged()
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

private struct TriggerChip: View {
    let type: TriggerJournalSheet.TriggerType
    let selected: Bool
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            VStack(spacing: 4) {
                Image(systemName: type.icon)
                    .font(.title3)
                Text(type.label)
                    .font(.caption2)
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 10)
            .background(
                selected ? Theme.brand.opacity(0.25) : Theme.surfaceAlt,
                in: RoundedRectangle(cornerRadius: 8)
            )
            .foregroundStyle(selected ? Theme.brand : Theme.textPrimary)
        }
        .buttonStyle(.plain)
    }
}
