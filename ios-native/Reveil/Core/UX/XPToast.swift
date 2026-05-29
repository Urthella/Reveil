import SwiftUI

/// Global "+10 XP" toast surface. Inject `XPToastController()` once at the
/// app root and overlay `XPToastView()` on the signed-in shell — call
/// `controller.show(...)` from any view to fire a single brand-tinted
/// top capsule with a success haptic; it self-dismisses after ~1.8s.
@MainActor
@Observable
final class XPToastController {
    var current: XPToastPayload?

    struct XPToastPayload: Equatable, Identifiable {
        let id: UUID = UUID()
        let amount: Int
        let emoji: String
        let titleEN: String
        let titleTR: String

        func title(_ tr: Bool) -> String { tr ? titleTR : titleEN }
    }

    func show(amount: Int, emoji: String, en: String, tr: String) {
        Haptic.success()
        current = XPToastPayload(amount: amount, emoji: emoji, titleEN: en, titleTR: tr)
        Task { @MainActor [weak self] in
            try? await Task.sleep(for: .milliseconds(1800))
            // Only clear if no newer toast has overwritten us.
            self?.current = nil
        }
    }
}

/// Lightweight read-only view that watches the controller and animates the
/// toast in/out. Place inside an `.overlay(alignment: .top) { XPToastView() }`.
struct XPToastView: View {
    @Environment(XPToastController.self) private var controller
    @Environment(LocaleStore.self) private var locale

    var body: some View {
        ZStack {
            if let toast = controller.current {
                HStack(spacing: 10) {
                    Text(toast.emoji)
                        .font(.title3)
                    VStack(alignment: .leading, spacing: 0) {
                        if toast.amount > 0 {
                            Text("+\(toast.amount) XP")
                                .font(.subheadline.weight(.bold))
                                .foregroundStyle(.white)
                            Text(toast.title(locale.current == "tr"))
                                .font(.caption2)
                                .foregroundStyle(.white.opacity(0.85))
                                .lineLimit(1)
                        } else {
                            // Title-only mode — used for level-ups and milestones
                            // where the celebration is the message itself.
                            Text(toast.title(locale.current == "tr"))
                                .font(.subheadline.weight(.bold))
                                .foregroundStyle(.white)
                                .lineLimit(2)
                        }
                    }
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 10)
                .background(
                    LinearGradient(
                        colors: [Theme.brand, Theme.brandDim],
                        startPoint: .leading, endPoint: .trailing
                    ),
                    in: Capsule()
                )
                .shadow(color: Theme.brand.opacity(0.45), radius: 12, x: 0, y: 6)
                .transition(.move(edge: .top).combined(with: .opacity))
                .id(toast.id)
            }
        }
        .padding(.top, 8)
        .animation(.spring(response: 0.4, dampingFraction: 0.78), value: controller.current?.id)
    }
}
