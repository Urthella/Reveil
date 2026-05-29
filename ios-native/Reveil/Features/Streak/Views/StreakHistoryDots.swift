import SwiftUI

/// 7-day mini timeline rendered as a row of 8pt dots — oldest on the left,
/// today on the right. Accepts the backend's `last7: [Int]` shape directly:
///
///     1  → completed (solid accent green)
///    -1  → frozen day (outline only, preserves streak)
///     0  → empty / missed
///         · today's empty slot fills with the primary gradient as a
///           "do it now" affordance
///         · prior days' empty slots fall back to the border colour
///
/// Pads to 7 entries if the input is shorter so the row always renders the
/// full week at fixed width.
struct StreakHistoryDots: View {
    /// `[Int]` from `HabitWithProgress.last7`; index 0 = oldest, index 6 = today.
    let last7: [Int]

    private static let primaryGradient = LinearGradient(
        colors: [Color(hex: "#6B66FF"), Color(hex: "#A08BFF")],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )

    private var paddedHistory: [Int] {
        // Defensive — server has occasionally returned <7 entries during
        // demo-reset windows. Pad the left side with 0s so today stays at
        // index 6 and the visual cadence isn't off-by-one.
        if last7.count >= 7 { return Array(last7.suffix(7)) }
        return Array(repeating: 0, count: 7 - last7.count) + last7
    }

    var body: some View {
        HStack(spacing: 2) {
            ForEach(Array(paddedHistory.enumerated()), id: \.offset) { idx, value in
                dot(for: value, isToday: idx == paddedHistory.count - 1)
                    .frame(width: 8, height: 8)
                    .accessibilityHidden(true)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilitySummary)
    }

    // MARK: - Dot factory

    @ViewBuilder
    private func dot(for value: Int, isToday: Bool) -> some View {
        switch value {
        case 1:
            // Completed — full accent fill.
            Circle().fill(Color(hex: "#34D399"))
        case -1:
            // Frozen — outline only; conveys "neutral hold".
            Circle()
                .stroke(Theme.textMuted, lineWidth: 1)
        default:
            // Empty / missed.
            if isToday {
                // Today's slot is the call-to-action — gradient fill.
                Circle().fill(Self.primaryGradient)
            } else {
                Circle().fill(Theme.border)
            }
        }
    }

    // MARK: - VoiceOver summary

    private var accessibilitySummary: String {
        let done = paddedHistory.filter { $0 == 1 }.count
        let frozen = paddedHistory.filter { $0 == -1 }.count
        let total = paddedHistory.count
        return L.t(
            "\(done) of last \(total) days completed, \(frozen) frozen",
            tr: "Son \(total) günün \(done) tamamlandı, \(frozen) donduruldu"
        )
    }
}

// MARK: - Preview

#Preview {
    ZStack {
        Theme.background.ignoresSafeArea()
        VStack(alignment: .leading, spacing: 16) {
            // Strong week
            StreakHistoryDots(last7: [1, 1, 1, 1, 1, 1, 1])

            // Mixed week with a freeze
            StreakHistoryDots(last7: [1, 1, -1, 1, 0, 1, 1])

            // Today not done yet
            StreakHistoryDots(last7: [1, 0, 1, 1, 0, 1, 0])

            // Empty week
            StreakHistoryDots(last7: [0, 0, 0, 0, 0, 0, 0])

            // Short input — padded to 7
            StreakHistoryDots(last7: [1, 1])
        }
        .padding()
    }
    .environment(LocaleStore.shared)
}
