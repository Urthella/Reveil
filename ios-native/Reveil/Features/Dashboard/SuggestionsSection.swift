import SwiftUI

/// Horizontal scroll of "Suggested for you" template cards. Logic:
/// look at the user's existing habit categories, pick templates from
/// categories the user hasn't covered yet, surface up to 3. Hidden entirely
/// when the user already has habits in every meaningful category.
struct SuggestionsSection: View {
    @Environment(LocaleStore.self) private var locale
    let existingHabits: [HabitWithProgress]
    let onCreate: (CreateHabitRequest) async -> Void

    @State private var pendingId: String? = nil

    private var tr: Bool { locale.current == "tr" }

    /// Categories already represented in the user's habits.
    private var coveredCategories: Set<String> {
        Set(existingHabits.map(\.category))
    }

    /// Up to 3 templates from categories the user hasn't touched yet.
    private var suggestions: [HabitTemplate] {
        var picked: [HabitTemplate] = []
        var seenCategories: Set<String> = []
        for template in HabitTemplate.allCases {
            if coveredCategories.contains(template.category) { continue }
            if seenCategories.contains(template.category) { continue }
            picked.append(template)
            seenCategories.insert(template.category)
            if picked.count >= 3 { break }
        }
        return picked
    }

    var body: some View {
        if suggestions.isEmpty {
            EmptyView()
        } else {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 6) {
                    Image(systemName: "sparkles")
                        .foregroundStyle(Theme.brand)
                    Text(L.t("Suggested for you", tr: "Sana öneriler"))
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Theme.textPrimary)
                }

                Text(L.t(
                    "Fill the gaps — categories you haven't touched yet.",
                    tr: "Henüz dokunmadığın kategorilerden öneriler."
                ))
                .font(.caption2)
                .foregroundStyle(Theme.textMuted)

                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 10) {
                        ForEach(suggestions) { template in
                            card(for: template)
                        }
                    }
                    .padding(.vertical, 2)
                }
            }
        }
    }

    @ViewBuilder
    private func card(for template: HabitTemplate) -> some View {
        Button {
            // Set pendingId SYNCHRONOUSLY before launching the Task — otherwise
            // a rapid second tap races through `guard` before the Task body
            // ever runs, and we POST the same template N times.
            guard pendingId == nil else { return }
            pendingId = template.id
            Haptic.tap(.medium)
            Task {
                await onCreate(template.toCreateRequest(tr: tr))
                Haptic.success()
                pendingId = nil
            }
        } label: {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(template.emoji).font(.system(size: 28))
                    Spacer()
                    if pendingId == template.id {
                        ProgressView().controlSize(.small)
                    } else {
                        Image(systemName: "plus.circle.fill")
                            .foregroundStyle(Theme.brand)
                    }
                }
                Text(template.title(tr: tr))
                    .font(.bodyStrong)
                    .foregroundStyle(Theme.textPrimary)
                    .lineLimit(1)
                Text(localizedCategory(template.category))
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
            }
            .padding(12)
            .frame(width: 168, alignment: .leading)
            .background(
                LinearGradient(
                    colors: [Theme.brand.opacity(0.12), Theme.surface],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                ),
                in: RoundedRectangle(cornerRadius: 12)
            )
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.brand.opacity(0.25), lineWidth: 1))
        }
        .buttonStyle(.plain)
        .disabled(pendingId != nil)
    }

    private func localizedCategory(_ raw: String) -> String {
        HabitCategory(rawValue: raw)?.label ?? raw.capitalized
    }
}
