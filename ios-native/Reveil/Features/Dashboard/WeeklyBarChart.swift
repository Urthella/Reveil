import SwiftUI
import Charts

struct WeeklyBarChart: View {
    @Environment(LocaleStore.self) private var locale
    let weeklySummary: [WeeklySummaryEntry]

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(L.t("Last 7 days", tr: "Son 7 gün"))
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Theme.textSecondary)

            Chart(weeklySummary) { entry in
                // Clamp the bar to the day's habit total so a "12 done out
                // of 11 scheduled" edge (or future weeklyTarget arithmetic
                // surprise) can't push a bar past the dashed target line.
                BarMark(
                    x: .value(L.t("Day", tr: "Gün"), weekdayLabel(entry.date)),
                    y: .value(L.t("Completed", tr: "Tamam"),
                              entry.total > 0 ? min(entry.completed, entry.total) : entry.completed)
                )
                .foregroundStyle(barColor(entry))
                .cornerRadius(4)

                if entry.total > 0 {
                    RuleMark(y: .value(L.t("Target", tr: "Hedef"), entry.total))
                        .foregroundStyle(Theme.textMuted.opacity(0.4))
                        .lineStyle(StrokeStyle(lineWidth: 1, dash: [3, 3]))
                }
            }
            .chartYScale(domain: 0...(maxY))
            .chartYAxis {
                AxisMarks(position: .leading, values: .automatic(desiredCount: 3))
            }
            .frame(height: 160)
        }
        .padding(14)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.border, lineWidth: 1))
    }

    private var maxY: Double {
        let totals = weeklySummary.map { Double($0.total) }
        return max(totals.max() ?? 1, 1)
    }

    private func barColor(_ entry: WeeklySummaryEntry) -> Color {
        guard entry.total > 0 else { return Theme.textMuted.opacity(0.5) }
        let ratio = Double(entry.completed) / Double(entry.total)
        if ratio == 0 { return Theme.textMuted.opacity(0.5) }
        if ratio < 0.5 { return .orange }
        if ratio < 1.0 { return .yellow }
        return .green
    }

    private func weekdayLabel(_ iso: String) -> String {
        let inF = DateFormatter()
        inF.dateFormat = "yyyy-MM-dd"
        inF.locale = Locale(identifier: "en_US_POSIX")
        guard let date = inF.date(from: iso) else { return "?" }
        let outF = DateFormatter()
        outF.dateFormat = "EEE"
        outF.locale = Locale(identifier: LocaleStore.shared.current == "tr" ? "tr_TR" : "en_US")
        return String(outF.string(from: date).prefix(2))
    }
}
