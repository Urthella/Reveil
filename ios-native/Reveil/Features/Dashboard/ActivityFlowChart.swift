import SwiftUI
import Charts

/// Replaces the GitHub-style HeatmapView with a denser, Apple-tier
/// visualization: a gradient area chart of daily completions over the last
/// `days` days, with the peak day highlighted and a 3-stat footer.
///
/// Pass either aggregated logs (across all habits, for Dashboard) or a
/// single habit's history (for HabitDetailView) — the component just
/// counts `completed && !frozen` rows per ISO date.
struct ActivityFlowChart: View {
    @Environment(LocaleStore.self) private var locale
    let title: String
    let logs: [HabitLog]
    var days: Int = 90

    // MARK: - Derived data

    private struct DayPoint: Identifiable {
        let id: String
        let date: Date
        let count: Int
    }

    private var points: [DayPoint] {
        var counts: [String: Int] = [:]
        for log in logs where log.completed && !log.frozen {
            counts[log.date, default: 0] += 1
        }
        let isoIn = DateFormatter()
        isoIn.dateFormat = "yyyy-MM-dd"
        isoIn.locale = Locale(identifier: "en_US_POSIX")
        isoIn.timeZone = TimeZone.current

        return (0..<days).reversed().compactMap { offset in
            let iso = Self.dateString(daysAgo: offset)
            guard let date = isoIn.date(from: iso) else { return nil }
            return DayPoint(id: iso, date: date, count: counts[iso] ?? 0)
        }
    }

    private var todayCount: Int  { points.last?.count ?? 0 }
    private var peakCount: Int   { points.map(\.count).max() ?? 0 }
    private var totalCount: Int  { points.reduce(0) { $0 + $1.count } }
    private var activeDays: Int  { points.filter { $0.count > 0 }.count }

    private var peakPoint: DayPoint? {
        guard peakCount > 0 else { return nil }
        return points.first(where: { $0.count == peakCount })
    }

    // MARK: - Body

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            // Header
            HStack(alignment: .firstTextBaseline) {
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Theme.textPrimary)
                Spacer()
                Text(L.t(
                    "\(activeDays) active days",
                    tr: "\(activeDays) aktif gün"
                ))
                .font(.caption2)
                .foregroundStyle(Theme.textMuted)
            }

            chart
                .frame(height: 130)

            // Footer stats
            HStack(spacing: 0) {
                statBlock(
                    label: L.t("Today", tr: "Bugün"),
                    value: "\(todayCount)",
                    tint: Theme.brand
                )
                divider
                statBlock(
                    label: L.t("Peak", tr: "Zirve"),
                    value: "\(peakCount)",
                    tint: .orange
                )
                divider
                statBlock(
                    label: L.t("Total", tr: "Toplam"),
                    value: "\(totalCount)",
                    tint: .green
                )
            }
        }
        .padding(14)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.border, lineWidth: 1))
    }

    // MARK: - Pieces

    @ViewBuilder private var chart: some View {
        if peakCount == 0 {
            // Graceful empty state — beats a flat zero line.
            VStack(spacing: 6) {
                Image(systemName: "chart.xyaxis.line")
                    .font(.title2)
                    .foregroundStyle(Theme.textMuted)
                Text(L.t(
                    "Log a habit to see your flow take shape.",
                    tr: "Akışını görmek için bir alışkanlık kaydet."
                ))
                .font(.caption)
                .foregroundStyle(Theme.textMuted)
                .multilineTextAlignment(.center)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            Chart {
                ForEach(points) { p in
                    AreaMark(
                        x: .value("Date", p.date),
                        y: .value("Completions", p.count)
                    )
                    .interpolationMethod(.catmullRom)
                    .foregroundStyle(
                        LinearGradient(
                            colors: [
                                Theme.brand.opacity(0.55),
                                Theme.brand.opacity(0.04),
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )

                    LineMark(
                        x: .value("Date", p.date),
                        y: .value("Completions", p.count)
                    )
                    .interpolationMethod(.catmullRom)
                    .foregroundStyle(Theme.brand)
                    .lineStyle(StrokeStyle(lineWidth: 2, lineCap: .round))
                }

                if let peak = peakPoint {
                    PointMark(
                        x: .value("Date", peak.date),
                        y: .value("Count", peak.count)
                    )
                    .foregroundStyle(.orange)
                    .symbolSize(70)
                    .annotation(position: .top, alignment: .center, spacing: 2) {
                        Text("\(peak.count)")
                            .font(.caption2.weight(.semibold))
                            .foregroundStyle(.orange)
                    }
                }
            }
            .chartYAxis {
                AxisMarks(position: .leading, values: .automatic(desiredCount: 3)) { _ in
                    AxisGridLine().foregroundStyle(Theme.border.opacity(0.5))
                    AxisValueLabel()
                        .foregroundStyle(Theme.textMuted)
                }
            }
            .chartXAxis {
                AxisMarks(values: .stride(by: .day, count: 21)) { _ in
                    AxisGridLine().foregroundStyle(Theme.border.opacity(0.3))
                    AxisValueLabel(format: .dateTime.day().month(.abbreviated))
                        .foregroundStyle(Theme.textMuted)
                }
            }
        }
    }

    private var divider: some View {
        Rectangle()
            .fill(Theme.border)
            .frame(width: 1, height: 28)
    }

    private func statBlock(label: String, value: String, tint: Color) -> some View {
        VStack(spacing: 2) {
            Text(value)
                .font(.title3.bold().monospacedDigit())
                .foregroundStyle(tint)
                .contentTransition(.numericText())
            Text(label)
                .font(.caption2)
                .foregroundStyle(Theme.textMuted)
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: - Helpers

    private static func dateString(daysAgo: Int) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        let date = Calendar.current.date(byAdding: .day, value: -daysAgo, to: Date()) ?? Date()
        return f.string(from: date)
    }
}
