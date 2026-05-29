import SwiftUI

/// Drop this as an overlay anywhere — toggle `isActive` true to fire one
/// burst of 60 emoji particles falling + rotating across the bounds.
///
/// Self-disarms after 3 seconds, flipping `isActive` back to false so the
/// caller can re-fire on the next milestone without a manual reset.
struct ConfettiView: View {
    @Binding var isActive: Bool
    @State private var spawnCount: Int = 0
    @State private var spawnNonce: Int = 0

    private let burstSize = 60

    var body: some View {
        GeometryReader { geo in
            ZStack {
                ForEach(0..<spawnCount, id: \.self) { i in
                    ConfettiPiece(
                        width: geo.size.width,
                        height: geo.size.height
                    )
                    .id("\(spawnNonce)-\(i)")
                }
            }
        }
        .allowsHitTesting(false)
        .onChange(of: isActive) { _, newValue in
            guard newValue else { return }
            spawnNonce &+= 1
            spawnCount = burstSize
            Task { @MainActor in
                try? await Task.sleep(for: .seconds(3))
                spawnCount = 0
                isActive = false
            }
        }
    }
}

private struct ConfettiPiece: View {
    let width: CGFloat
    let height: CGFloat

    @State private var y: CGFloat
    @State private var rotation: Double = 0
    @State private var opacity: Double = 1

    private let emoji: String
    private let xPos: CGFloat
    private let delay: Double
    private let finalRotation: Double
    private let driftX: CGFloat

    init(width: CGFloat, height: CGFloat) {
        self.width = width
        self.height = height
        let palette = ["🎉", "⭐️", "💫", "✨", "🎊", "🔥", "💜"]
        self.emoji = palette.randomElement() ?? "🎉"
        self.xPos = CGFloat.random(in: 0...1)
        self.delay = Double.random(in: 0...0.6)
        self.finalRotation = Double.random(in: -540...540)
        self.driftX = CGFloat.random(in: -40...40)
        _y = State(initialValue: -30)
    }

    var body: some View {
        Text(emoji)
            .font(.system(size: CGFloat.random(in: 18...26)))
            .position(x: xPos * width + driftX, y: y)
            .rotationEffect(.degrees(rotation))
            .opacity(opacity)
            .onAppear {
                withAnimation(.easeIn(duration: 2.4).delay(delay)) {
                    y = height + 40
                    rotation = finalRotation
                }
                withAnimation(.easeIn(duration: 0.6).delay(2.0 + delay)) {
                    opacity = 0
                }
            }
    }
}
