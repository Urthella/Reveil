import SwiftUI

/// Compact streak pill — sits inside a dashboard hero / level card to give
/// the user a single, hot-spot read of their current streak length.
///
/// States:
///   • streak == 0     → ghosted (opacity 0.4, outline flame)
///   • 1 ≤ streak < 7  → amber flame, no glow
///   • streak ≥ 7      → amber flame + soft glow (subtle minimal-glow per
///                       the "premium dark" UI/UX rule)
///   • streak ≥ 30     → hotter red flame + stronger glow (30 days is an
///                       identity-level milestone, the chip should signal it)
struct StreakChip: View {
    let streak: Int
    var onTap: (() -> Void)? = nil

    var body: some View {
        Button(action: { onTap?() }) {
            HStack(spacing: 6) {
                flame
                Text("\(streak)")
                    .font(.reveilLoraHeading(22))
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .contentTransition(.numericText())

                Text(L.t("days", tr: "gün"))
                    .font(.reveilRaleway(12, weight: .semibold))
                    .foregroundStyle(Color.white.opacity(0.8))
                    .baselineOffset(2)   // optical alignment with the count
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(
                Capsule(style: .continuous)
                    .fill(Color.white.opacity(streak == 0 ? 0.04 : 0.10))
            )
            .overlay(
                Capsule(style: .continuous)
                    .stroke(borderColor, lineWidth: 0.5)
            )
            .opacity(streak == 0 ? 0.4 : 1.0)
        }
        .buttonStyle(.plain)
        .disabled(onTap == nil)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(
            L.t("\(streak)-day streak", tr: "\(streak) günlük seri")
        )
        .accessibilityAddTraits(onTap == nil ? [] : .isButton)
    }

    // MARK: - Pieces

    @ViewBuilder
    private var flame: some View {
        if streak == 0 {
            // Outline flame so the empty state reads as "not yet" rather
            // than "broken streak" — same icon, different weight.
            Image(systemName: "flame")
                .font(.system(size: 18, weight: .bold))
                .foregroundStyle(Color.white.opacity(0.85))
        } else {
            Image(systemName: "flame.fill")
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(flameColor)
                .shadow(
                    color: streak >= 7 ? flameColor.opacity(0.55) : .clear,
                    radius: streak >= 30 ? 10 : 8,
                    x: 0, y: 0
                )
                .shadow(
                    color: streak >= 30 ? flameColor.opacity(0.30) : .clear,
                    radius: 18, x: 0, y: 0
                )
        }
    }

    // MARK: - Color helpers

    private var flameColor: Color {
        // 30+ streaks shift to a hotter red — visual signal that the user
        // crossed identity-formation territory. Below 30, stays amber.
        streak >= 30 ? Color(hex: "#F87171") : Color(hex: "#FBA94D")
    }

    private var borderColor: Color {
        streak == 0 ? Color.white.opacity(0.10) : flameColor.opacity(0.35)
    }
}

// MARK: - Preview

#Preview {
    ZStack {
        Theme.background.ignoresSafeArea()
        VStack(spacing: 16) {
            StreakChip(streak: 0)
            StreakChip(streak: 3)
            StreakChip(streak: 7)
            StreakChip(streak: 12)
            StreakChip(streak: 30)
            StreakChip(streak: 88)
        }
    }
    .environment(LocaleStore.shared)
}
