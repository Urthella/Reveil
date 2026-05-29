import WidgetKit
import SwiftUI

// Timeline provider — reuses the same SharedStore snapshot but typed as
// a distinct entry so widget previews work independently.

struct TodayTimelineProvider: TimelineProvider {
    func placeholder(in context: Context) -> TodayEntry {
        TodayEntry(date: Date(), snapshot: .placeholder)
    }

    func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) {
        completion(TodayEntry(date: Date(), snapshot: SharedStore.readSnapshot()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TodayEntry>) -> Void) {
        let entry = TodayEntry(date: Date(), snapshot: SharedStore.readSnapshot())
        let next = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(next)))
    }
}

struct TodayEntry: TimelineEntry {
    let date: Date
    let snapshot: WidgetSnapshot
}

// MARK: - Widget

struct TodayHabitsWidget: Widget {
    let kind: String = "TodayHabitsWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: TodayTimelineProvider()) { entry in
            TodayHabitsWidgetView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("Today's habits")
        .description("Quick glance at today's habits and completion.")
        .supportedFamilies([.systemMedium, .systemLarge])
    }
}

struct TodayHabitsWidgetView: View {
    let entry: TodayEntry
    @Environment(\.widgetFamily) private var family

    private var habits: [WidgetSnapshot.SnapshotHabit] {
        let limit = family == .systemLarge ? 6 : 3
        return Array(entry.snapshot.topHabits.prefix(limit))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 4) {
                Image(systemName: "sparkles")
                    .foregroundStyle(.blue)
                    .font(.caption2)
                Text("Reveil — Today")
                    .font(.system(size: 11, weight: .semibold))
                Spacer()
                Text("\(entry.snapshot.todayCompleted)/\(entry.snapshot.totalHabits)")
                    .font(.system(size: 12, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(.blue)
            }

            Divider().opacity(0.4)

            if habits.isEmpty {
                Spacer()
                Text("Add your first habit in Reveil")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, alignment: .center)
                Spacer()
            } else {
                VStack(alignment: .leading, spacing: 3) {
                    ForEach(habits) { habit in
                        HabitRow(habit: habit)
                    }
                }
                Spacer(minLength: 0)
            }
        }
        .widgetURL(URL(string: "reveil://habits"))
    }
}

private struct HabitRow: View {
    let habit: WidgetSnapshot.SnapshotHabit

    private var icon: String {
        switch habit.category {
        case "health":       return "heart.fill"
        case "productivity": return "bolt.fill"
        case "mindfulness":  return "leaf.fill"
        case "social":       return "person.2.fill"
        case "recovery":     return "shield.fill"
        default:             return "circle"
        }
    }

    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: habit.completedToday ? "checkmark.circle.fill" : "circle")
                .foregroundStyle(habit.completedToday ? .green : .secondary)
                .font(.system(size: 12))

            Image(systemName: icon)
                .foregroundStyle(.tint)
                .font(.system(size: 10))
                .frame(width: 10)

            Text(habit.title)
                .font(.system(size: 12))
                .lineLimit(1)
                .strikethrough(habit.completedToday, color: .secondary)
                .foregroundStyle(habit.completedToday ? .secondary : .primary)

            Spacer(minLength: 0)

            if habit.currentStreak > 0 {
                HStack(spacing: 1) {
                    Image(systemName: "flame.fill").font(.system(size: 8))
                    Text("\(habit.currentStreak)")
                        .font(.system(size: 10, weight: .semibold).monospacedDigit())
                }
                .foregroundStyle(.orange)
            }
        }
    }
}

#Preview(as: .systemMedium) {
    TodayHabitsWidget()
} timeline: {
    TodayEntry(date: .now, snapshot: .placeholder)
}
