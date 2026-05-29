import SwiftUI
import Charts

/// Line chart of average mood per day over the last `days` days.
/// Uses all available logs (across habits). Days with no mood data are skipped.
struct MoodTrendChart: View {
    @Environment(LocaleStore.self) private var locale
    let logs: [HabitLog]
    var days: Int = 30

    private struct Point: Identifiable, Hashable {
        let id: String
        let date: String
        let avg: Double
        let count: Int
    }

    private var points: [Point] {
        let cutoff = isoDate(daysAgo: days - 1)
        let recent = logs.filter { $0.date >= cutoff && $0.moodScore != nil }
        let byDate = Dictionary(grouping: recent, by: \.date)
        let pts: [Point] = byDate.map { (date, group) in
            let moods = group.compactMap(\.moodScore)
            let avg = Double(moods.reduce(0, +)) / Double(moods.count)
            return Point(id: date, date: date, avg: avg, count: moods.count)
        }
        return pts.sorted { $0.date < $1.date }
    }

    private var overallAverage: Double {
        guard !points.isEmpty else { return 0 }
        let weightedSum = points.reduce(0.0) { $0 + $1.avg * Double($1.count) }
        let totalCount = points.reduce(0) { $0 + $1.count }
        return totalCount > 0 ? weightedSum / Double(totalCount) : 0
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(L.t("Mood trend", tr: "Mood trendi"))
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Theme.textSecondary)
                Spacer()
                if !points.isEmpty {
                    Text(L.t(
                        "avg \(String(format: "%.1f", overallAverage))/10",
                        tr: "ort. \(String(format: "%.1f", overallAverage))/10"
                    ))
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(Theme.textMuted)
                }
            }

            if points.isEmpty {
                Text(L.t(
                    "Log a few moods to see your trend",
                    tr: "Trendini görmek için birkaç mood kaydet"
                ))
                .font(.caption)
                .foregroundStyle(Theme.textMuted)
                .frame(maxWidth: .infinity, minHeight: 140)
            } else {
                Chart(points) { point in
                    LineMark(
                        x: .value(L.t("Date", tr: "Tarih"), point.date),
                        y: .value(L.t("Mood", tr: "Mood"), point.avg)
                    )
                    .interpolationMethod(.catmullRom)
                    .foregroundStyle(Theme.brand)

                    PointMark(
                        x: .value(L.t("Date", tr: "Tarih"), point.date),
                        y: .value(L.t("Mood", tr: "Mood"), point.avg)
                    )
                    .foregroundStyle(moodColor(point.avg))
                    .symbolSize(60)

                    RuleMark(y: .value(L.t("Neutral", tr: "Nötr"), 5))
                        .foregroundStyle(Theme.textMuted.opacity(0.4))
                        .lineStyle(StrokeStyle(lineWidth: 1, dash: [3, 3]))
                }
                .chartYScale(domain: 1...10)
                .chartYAxis {
                    AxisMarks(position: .leading, values: [1, 5, 10])
                }
                .chartXAxis {
                    AxisMarks(values: .stride(by: .day, count: 7)) { _ in
                        AxisGridLine()
                        AxisValueLabel(format: .dateTime.day().month(.abbreviated))
                    }
                }
                .frame(height: 160)
            }
        }
        .padding(14)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.border, lineWidth: 1))
    }

    private func moodColor(_ avg: Double) -> Color {
        if avg <= 3 { return .red }
        if avg <= 5 { return .orange }
        if avg <= 7 { return .yellow }
        return .green
    }

    private func isoDate(daysAgo: Int) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        let date = Calendar.current.date(byAdding: .day, value: -daysAgo, to: Date()) ?? Date()
        return f.string(from: date)
    }
}
