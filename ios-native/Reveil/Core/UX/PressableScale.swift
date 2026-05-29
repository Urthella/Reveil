import SwiftUI

/// Subtle press-down scale for primary CTAs. Apply with `.buttonStyle(.pressableScale)`.
/// Spring response keeps it snappy (~250ms) without feeling floaty.
struct PressableScale: ButtonStyle {
    var scale: CGFloat = 0.96
    var dim: Double = 0.85

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? scale : 1.0)
            .opacity(configuration.isPressed ? dim : 1.0)
            .animation(.spring(response: 0.25, dampingFraction: 0.72),
                       value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == PressableScale {
    static var pressableScale: PressableScale { PressableScale() }
}
