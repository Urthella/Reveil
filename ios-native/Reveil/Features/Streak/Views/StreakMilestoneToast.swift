import SwiftUI
import UIKit   // UIAccessibility.post

/// Celebratory top-of-screen toast surfaced when a habit's streak crosses
/// 7 / 14 / 30 days. Drop into the signed-in shell as a top-aligned overlay:
///
///     ZStack {
///         MainTabView()
///     }
///     .overlay(alignment: .top) {
///         if let milestone = streakStore.active {
///             StreakMilestoneToast(milestone: milestone) {
///                 streakStore.dismiss()
///             }
///             .padding(.horizontal, 24)
///             .padding(.top, 12)
///         }
///     }
///
/// The toast owns its own enter/exit animation via a local `appeared`
/// gate so SwiftUI's overlay transitions cooperate with the spring entry
/// the spec asks for. The parent store handles the 5-second auto-dismiss.
struct StreakMilestoneToast: View {
    let milestone: StreakMilestone
    let onDismiss: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(LocaleStore.self) private var locale

    @State private var appeared = false

    private var tr: Bool { locale.current == "tr" }

    var body: some View {
        Button(action: requestDismiss) {
            card
        }
        .buttonStyle(.plain)
        .opacity(appeared ? 1 : 0)
        .scaleEffect(appeared ? 1.0 : (reduceMotion ? 1.0 : 0.92))
        .offset(y: appeared ? 0 : (reduceMotion ? 0 : -180))
        .animation(enterAnimation, value: appeared)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityLabel(
            tr
                ? "\(milestone.days.rawValue) günlük seri: \(milestone.habitTitle)"
                : "\(milestone.days.rawValue)-day streak: \(milestone.habitTitle)"
        )
        .accessibilityHint(
            tr ? "Bildirimi kapatmak için iki kez dokun."
               : "Double-tap to dismiss."
        )
        .onAppear {
            // VoiceOver announce — iOS 16-compatible alternative to the
            // iOS 17-only `.accessibilityRole(.alert)`.
            UIAccessibility.post(
                notification: .announcement,
                argument: milestone.title(tr: tr)
            )
            withAnimation(enterAnimation) { appeared = true }
        }
    }

    // MARK: - Pieces

    private var card: some View {
        VStack(spacing: 4) {
            // Icon halo — minimal glow per "premium dark" guidance.
            ZStack {
                Circle()
                    .fill(milestone.accent.opacity(0.18))
                    .frame(width: 60, height: 60)
                Image(systemName: milestone.symbol)
                    .font(.system(size: 30, weight: .semibold))
                    .foregroundStyle(milestone.accent)
                    .shadow(color: milestone.accent.opacity(0.55), radius: 8, x: 0, y: 0)
            }
            .padding(.bottom, 2)

            Text(milestone.title(tr: tr))
                .font(.reveilLoraHeading(22))
                .foregroundStyle(Color.white)
                .multilineTextAlignment(.center)

            Text(milestone.subject())
                .font(.reveilRaleway(13))
                .foregroundStyle(Theme.textSecondary)
                .lineLimit(1)
                .truncationMode(.tail)

            Text(milestone.body(tr: tr))
                .font(.reveilRaleway(15))
                .foregroundStyle(Theme.textSecondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 6)
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 24)
        .frame(maxWidth: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(Color(hex: "#16161F"))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .stroke(milestone.accent, lineWidth: 2)
        )
        // Three-stop dimensional shadow — deeper drop for visual weight,
        // tighter near-shadow to read the card edge against the tab bar.
        .shadow(color: Color.black.opacity(0.35), radius: 14, x: 0, y: 6)
        .shadow(color: milestone.accent.opacity(0.18), radius: 24, x: 0, y: 10)
        .contentShape(RoundedRectangle(cornerRadius: 20))
    }

    // MARK: - Animation

    private var enterAnimation: Animation {
        if reduceMotion {
            return .easeOut(duration: 0.2)
        }
        return .spring(response: 0.55, dampingFraction: 0.7)
    }

    private func requestDismiss() {
        // Local exit choreography — collapses card visually before the
        // store strips us from the overlay tree. Without this the toast
        // would just pop out without a slide.
        let exit: Animation = reduceMotion
            ? .easeIn(duration: 0.18)
            : .easeIn(duration: 0.25)
        withAnimation(exit) { appeared = false }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
            onDismiss()
        }
    }
}

// MARK: - Preview

#Preview("7-day recovery") {
    ZStack {
        Theme.background.ignoresSafeArea()
        VStack {
            StreakMilestoneToast(
                milestone: StreakMilestone(
                    habitId: "demo",
                    habitTitle: "Alcohol-free day",
                    category: .recovery,
                    days: .seven
                ),
                onDismiss: {}
            )
            .padding(.horizontal, 24)
            .padding(.top, 12)
            Spacer()
        }
    }
    .environment(LocaleStore.shared)
}

#Preview("30-day generic") {
    ZStack {
        Theme.background.ignoresSafeArea()
        VStack {
            StreakMilestoneToast(
                milestone: StreakMilestone(
                    habitId: "demo",
                    habitTitle: "Daily Reading",
                    category: .general,
                    days: .thirty
                ),
                onDismiss: {}
            )
            .padding(.horizontal, 24)
            .padding(.top, 12)
            Spacer()
        }
    }
    .environment(LocaleStore.shared)
}
