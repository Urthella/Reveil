import UIKit

/// Centralized haptic helpers so call sites stay terse and consistent.
/// Each call instantiates a fresh generator — that's intentional, the API
/// is cheap and trying to cache one across views creates retain headaches.
enum Haptic {
    /// Quick impact for taps on rows, cards, and lightweight controls.
    static func tap(_ style: UIImpactFeedbackGenerator.FeedbackStyle = .light) {
        UIImpactFeedbackGenerator(style: style).impactOccurred()
    }

    /// Two-stage notification — use for "saved" / "habit logged" confirmations.
    static func success() {
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }

    /// Use for failed network calls / validation errors.
    static func error() {
        UINotificationFeedbackGenerator().notificationOccurred(.error)
    }

    /// Stronger thump for celebratory moments (streak milestone, etc.).
    static func celebrate() {
        let gen = UIImpactFeedbackGenerator(style: .heavy)
        gen.impactOccurred()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        }
    }
}
