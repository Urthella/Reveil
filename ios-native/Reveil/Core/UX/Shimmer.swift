import SwiftUI

/// Apply via `.shimmering()` to any placeholder view (rectangle, capsule, etc.)
/// to get a gentle left-to-right highlight sweep — Apple Music / News pattern.
/// Disable by passing `active: false`.
struct ShimmerModifier: ViewModifier {
    var active: Bool = true
    @State private var phase: CGFloat = -1

    func body(content: Content) -> some View {
        if !active {
            content
        } else {
            content
                .overlay(
                    GeometryReader { geo in
                        LinearGradient(
                            colors: [
                                .clear,
                                Color.white.opacity(0.18),
                                .clear,
                            ],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                        .frame(width: geo.size.width * 0.5)
                        .offset(x: phase * geo.size.width * 1.6)
                        .blendMode(.plusLighter)
                    }
                )
                .clipped()
                .onAppear {
                    withAnimation(.linear(duration: 1.4).repeatForever(autoreverses: false)) {
                        phase = 1.5
                    }
                }
        }
    }
}

extension View {
    /// Adds a shimmer sweep overlay. Use on skeleton placeholders while
    /// content is loading; remove (or pass `active: false`) once data arrives.
    func shimmering(active: Bool = true) -> some View {
        modifier(ShimmerModifier(active: active))
    }
}

/// Reusable rounded-rect skeleton block to compose loading screens with.
struct SkeletonBlock: View {
    var height: CGFloat = 18
    var width: CGFloat? = nil
    var radius: CGFloat = 6

    var body: some View {
        RoundedRectangle(cornerRadius: radius)
            .fill(Theme.surfaceAlt)
            .frame(width: width, height: height)
            .shimmering()
    }
}
