import SwiftUI

struct SplashView: View {
    @State private var visible = false
    @State private var pulse = false

    var body: some View {
        ZStack {
            Theme.background.ignoresSafeArea()

            VStack(spacing: Spacing.m) {
                Text("☀️")
                    .font(.system(size: 72))

                Text("Reveil")
                    .font(.h1)
                    .foregroundStyle(Theme.textPrimary)

                Text(L.t("Wake up to your habits", tr: "Alışkanlıklarına uyan"))
                    .font(.captionR)
                    .foregroundStyle(Theme.textMuted)

                HStack(spacing: Spacing.s) {
                    ForEach(0..<3) { i in
                        Circle()
                            .fill(Theme.brand)
                            .frame(width: 8, height: 8)
                            .opacity(pulse ? 1.0 : 0.3)
                            .animation(
                                .easeInOut(duration: 0.9)
                                    .repeatForever(autoreverses: true)
                                    .delay(Double(i) * 0.18),
                                value: pulse
                            )
                    }
                }
                .padding(.top, Spacing.s)
            }
            .opacity(visible ? 1 : 0)
            .offset(y: visible ? 0 : 30)
        }
        .onAppear {
            withAnimation(.spring(response: 0.6, dampingFraction: 0.7)) {
                visible = true
            }
            pulse = true
        }
    }
}

#Preview {
    SplashView()
}
