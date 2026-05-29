import SwiftUI

struct CreateHabitView: View {
    let onCreate: (CreateHabitRequest) async throws -> Void
    var initialCategory: HabitCategory = .general

    @Environment(\.dismiss) private var dismiss
    @Environment(LocaleStore.self) private var locale
    @State private var title = ""
    @State private var description = ""
    @State private var category: HabitCategory = .general
    @State private var frequency: HabitFrequency = .daily
    @State private var timeOfDay: HabitTimeOfDay = .anytime
    @State private var weeklyTarget = 7
    @State private var saving = false
    @State private var error: String?

    /// Apply the preset category once the view mounts; this lets call sites
    /// like RecoveryView open the form pre-filled with `.recovery`.
    private func applyInitialState() {
        category = initialCategory
    }

    private func timeLabel(_ t: HabitTimeOfDay) -> String {
        switch t {
        case .anytime:   return L.t("Anytime",   tr: "Her zaman")
        case .morning:   return L.t("Morning",   tr: "Sabah")
        case .afternoon: return L.t("Afternoon", tr: "Öğleden sonra")
        case .evening:   return L.t("Evening",   tr: "Akşam")
        }
    }

    var body: some View {
        NavigationStack {
            Form {
                Section(L.t("Title", tr: "Başlık")) {
                    TextField(
                        L.t("e.g. Morning run", tr: "ör. Sabah koşusu"),
                        text: $title
                    )
                }

                Section(L.t("Details", tr: "Detaylar")) {
                    TextField(
                        L.t("Description (optional)", tr: "Açıklama (isteğe bağlı)"),
                        text: $description,
                        axis: .vertical
                    )
                    .lineLimit(2...4)

                    Picker(L.t("Category", tr: "Kategori"), selection: $category) {
                        ForEach(HabitCategory.allCases) { c in
                            Label(c.label, systemImage: c.icon).tag(c)
                        }
                    }

                    Picker(L.t("Frequency", tr: "Sıklık"), selection: $frequency) {
                        Text(L.t("Daily",  tr: "Günlük")).tag(HabitFrequency.daily)
                        Text(L.t("Weekly", tr: "Haftalık")).tag(HabitFrequency.weekly)
                    }

                    Picker(L.t("Time of day", tr: "Günün vakti"), selection: $timeOfDay) {
                        ForEach(HabitTimeOfDay.allCases) { t in
                            Text(timeLabel(t)).tag(t)
                        }
                    }

                    Stepper(
                        L.t("Target: \(weeklyTarget)×/week", tr: "Hedef: \(weeklyTarget)×/hafta"),
                        value: $weeklyTarget, in: 1...7
                    )
                }

                if let error {
                    Section { Text(error).foregroundStyle(Theme.error) }
                }
            }
            .scrollContentBackground(.hidden)
            .background(Theme.background)
            .onAppear { applyInitialState() }
            .navigationTitle(L.t("New Habit", tr: "Yeni Alışkanlık"))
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
                    .disabled(title.trimmingCharacters(in: .whitespaces).isEmpty || saving)
                }
            }
        }
    }

    private func save() async {
        saving = true
        defer { saving = false }
        error = nil
        let req = CreateHabitRequest(
            title: title.trimmingCharacters(in: .whitespaces),
            description: description.isEmpty ? nil : description,
            frequency: frequency.rawValue,
            targetCount: nil,
            timeOfDay: timeOfDay.rawValue,
            category: category.rawValue,
            weeklyTarget: weeklyTarget
        )
        do {
            try await onCreate(req)
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}
