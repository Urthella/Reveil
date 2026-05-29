import SwiftUI

struct HabitRowView: View {
    @Environment(LocaleStore.self) private var locale
    let habit: Habit

    private var categoryIcon: String {
        HabitCategory(rawValue: habit.category)?.icon ?? "circle"
    }

    private var timeOfDayLabel: String? {
        guard let raw = habit.timeOfDay,
              let t = HabitTimeOfDay(rawValue: raw),
              t != .anytime else { return nil }
        switch t {
        case .morning:   return L.t("Morning",   tr: "Sabah")
        case .afternoon: return L.t("Afternoon", tr: "Öğleden sonra")
        case .evening:   return L.t("Evening",   tr: "Akşam")
        case .anytime:   return nil
        }
    }

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: categoryIcon)
                .font(.title3)
                .foregroundStyle(Theme.brand)
                .frame(width: 32)

            VStack(alignment: .leading, spacing: 4) {
                Text(habit.title)
                    .font(.body.weight(.medium))
                    .foregroundStyle(Theme.textPrimary)

                if let desc = habit.description, !desc.isEmpty {
                    Text(desc)
                        .font(.caption)
                        .foregroundStyle(Theme.textSecondary)
                        .lineLimit(1)
                }

                HStack(spacing: 10) {
                    Label(
                        L.t("\(habit.weeklyTarget)×/week", tr: "\(habit.weeklyTarget)×/hafta"),
                        systemImage: "calendar"
                    )
                    if let timeLabel = timeOfDayLabel {
                        Label(timeLabel, systemImage: "clock")
                    }
                }
                .font(.caption2)
                .foregroundStyle(Theme.textMuted)
            }

            Spacer()

            if !habit.active {
                Text(L.t("Paused", tr: "Duraklatıldı"))
                    .font(.caption2.weight(.semibold))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Color.orange.opacity(0.2), in: Capsule())
                    .foregroundStyle(.orange)
            }
        }
        .padding(.vertical, 4)
    }
}
