import SwiftUI

/// 4-step in-app tour shown once on first sign-in. Gated by
/// `reveil:tour-completed` in UserDefaults.
struct AppTourSheet: View {
    let onDone: () -> Void

    @Environment(LocaleStore.self) private var locale
    @State private var page = 0

    private struct Step: Identifiable {
        let id = UUID()
        let emoji: String
        let title: String
        let body: String
    }

    private var steps: [Step] {
        [
            .init(
                emoji: "📊",
                title: L.t("Your Dashboard", tr: "Panonun"),
                body:  L.t(
                    "Streaks, weekly progress, mood trend, badges and level — everything at a glance.",
                    tr: "Seriler, haftalık ilerleme, mood trendi, rozetler ve seviyen — hepsi tek bakışta."
                )
            ),
            .init(
                emoji: "✅",
                title: L.t("Tap a habit, log it.", tr: "Bir alışkanlığa dokun, kaydet."),
                body:  L.t(
                    "On the Home tab, tap any habit row to mark today done. Tap the row again to open it and add notes or a mood score.",
                    tr: "Ana sayfada bir alışkanlık satırına dokunarak bugünü tamamla. Tekrar dokunup not veya mood ekleyebilirsin."
                )
            ),
            .init(
                emoji: "🎙️",
                title: L.t("Voice journal & mood.", tr: "Sesli günlük & mood."),
                body:  L.t(
                    "Hold the mic to dictate how you felt today — Reveil scores sentiment locally on-device.",
                    tr: "Mikrofonu basılı tutup bugünü anlat — Reveil duyguyu cihazda yerel olarak değerlendirir."
                )
            ),
            .init(
                emoji: "🤖",
                title: L.t("Your AI Coach.", tr: "AI Koçun."),
                body:  L.t(
                    "Personalized feedback in your chosen tone — Coach, Gentle, Firm or Playful.",
                    tr: "Seçtiğin tonda kişisel geri bildirim — Koç, Yumuşak, Net veya Eğlenceli."
                )
            ),
        ]
    }

    var body: some View {
        ZStack {
            Theme.background.ignoresSafeArea()

            VStack(spacing: 0) {
                HStack {
                    Spacer()
                    Button(L.t("Skip tour", tr: "Turu geç")) {
                        finish()
                    }
                    .font(.buttonR)
                    .foregroundStyle(Theme.textMuted)
                    .padding(.horizontal, Spacing.l)
                    .padding(.top, Spacing.m)
                }

                TabView(selection: $page) {
                    ForEach(Array(steps.enumerated()), id: \.offset) { idx, step in
                        VStack(spacing: Spacing.l) {
                            Spacer()
                            Text(step.emoji).font(.system(size: 96))
                            Text(step.title)
                                .font(.h2)
                                .foregroundStyle(Theme.textPrimary)
                                .multilineTextAlignment(.center)
                            Text(step.body)
                                .font(.bodyR)
                                .foregroundStyle(Theme.textSecondary)
                                .multilineTextAlignment(.center)
                                .padding(.horizontal, Spacing.xl)
                            Spacer()
                            Spacer()
                        }
                        .padding(.horizontal, Spacing.m)
                        .tag(idx)
                    }
                }
                .tabViewStyle(.page(indexDisplayMode: .never))

                HStack(spacing: 6) {
                    ForEach(0..<steps.count, id: \.self) { i in
                        Capsule()
                            .fill(i == page ? Theme.brand : Theme.border)
                            .frame(width: i == page ? 22 : 6, height: 6)
                            .animation(.spring(response: 0.3), value: page)
                    }
                }
                .padding(.top, Spacing.m)

                Button {
                    if page < steps.count - 1 {
                        withAnimation { page += 1 }
                    } else {
                        finish()
                    }
                } label: {
                    Text(page < steps.count - 1
                         ? L.t("Next", tr: "İleri")
                         : L.t("Got it", tr: "Anladım"))
                        .font(.buttonR)
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.xl)
                        .padding(.vertical, Spacing.m - 2)
                        .background(Theme.brand, in: Capsule())
                }
                .padding(.vertical, Spacing.l)
            }
        }
    }

    private func finish() {
        UserDefaults.standard.set(true, forKey: "reveil:tour-completed")
        onDone()
    }
}
