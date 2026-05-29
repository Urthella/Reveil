import SwiftUI

struct StatsCards: View {
    @Environment(LocaleStore.self) private var locale
    let dashboard: DashboardResponse

    @State private var appeared = false
    @State private var explainer: StatExplainer? = nil

    /// Each card's tap surfaces a short bilingual definition — Consistency
    /// is the load-bearing one (users ask "what does 73% mean?") but the
    /// same affordance for streak / longest / today is "tap to learn more".
    private struct StatExplainer: Identifiable {
        let id = UUID()
        let title: String
        let body: String
    }

    var body: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 12),
                            GridItem(.flexible(), spacing: 12)],
                  spacing: 12) {
            consistencyCard
            streakCard
            longestCard
            todayCard
        }
        .onAppear { appeared = true }
        .alert(
            explainer?.title ?? "",
            isPresented: Binding(
                get: { explainer != nil },
                set: { if !$0 { explainer = nil } }
            )
        ) {
            Button(L.t("Got it", tr: "Anladım"), role: .cancel) { explainer = nil }
        } message: {
            Text(explainer?.body ?? "")
        }
    }

    // MARK: - Individual cards

    private var consistencyCard: some View {
        StatCard(
            title: L.t("Consistency", tr: "Tutarlılık"),
            value: "\(dashboard.consistencyScore)%",
            icon: "chart.line.uptrend.xyaxis",
            tint: consistencyColor(dashboard.consistencyScore),
            footnote: consistencyFootnote(dashboard.consistencyScore),
            onTap: {
                Haptic.tap()
                explainer = StatExplainer(
                    title: L.t("Consistency", tr: "Tutarlılık"),
                    body: L.t(
                        "The average of each habit's 30-day success rate. Marking only one habit done barely moves it — bring every habit up together. Freeze days (sickness, travel) are neutral so they don't punish you.",
                        tr: "Her alışkanlığın son 30 gündeki başarı oranının ortalaması. Sadece bir alışkanlığı işaretlemek skoru fazla oynatmaz — hepsini birlikte yukarı taşıman gerek. Donmuş günler (hastalık/seyahat) nötrdür, seni cezalandırmaz."
                    )
                )
            }
        )
        .opacity(appeared ? 1 : 0)
        .offset(y: appeared ? 0 : 16)
        .animation(.spring(response: 0.45, dampingFraction: 0.78).delay(0.05), value: appeared)
    }

    private var streakCard: some View {
        StatCard(
            title: L.t("Current streak", tr: "Mevcut seri"),
            value: L.t("\(dashboard.currentStreak) d", tr: "\(dashboard.currentStreak) g"),
            icon: "flame.fill",
            tint: .orange,
            footnote: nil,
            onTap: {
                Haptic.tap()
                explainer = StatExplainer(
                    title: L.t("Current streak", tr: "Mevcut seri"),
                    body: L.t(
                        "Consecutive days you logged at least one habit. Freeze days (for sickness or travel) protect the streak without extending it — log them via the 'Freeze' status.",
                        tr: "En az bir alışkanlık kaydettiğin ardışık günler. Donmuş günler (hastalık/seyahat) seriyi büyütmez ama korur — Log ekranındaki 'Donduruldu' durumuyla işaretle."
                    )
                )
            }
        )
        .opacity(appeared ? 1 : 0)
        .offset(y: appeared ? 0 : 16)
        .animation(.spring(response: 0.45, dampingFraction: 0.78).delay(0.12), value: appeared)
    }

    private var longestCard: some View {
        StatCard(
            title: L.t("Longest", tr: "En uzun"),
            value: L.t("\(dashboard.longestStreak) d", tr: "\(dashboard.longestStreak) g"),
            icon: "trophy.fill",
            tint: .yellow,
            footnote: nil,
            onTap: {
                Haptic.tap()
                explainer = StatExplainer(
                    title: L.t("Longest streak", tr: "En uzun seri"),
                    body: L.t(
                        "Your personal best — the longest run you've ever strung together across any active habit. Goes up only when you beat it.",
                        tr: "Kişisel rekorun — herhangi bir aktif alışkanlıkta üst üste ulaştığın en uzun gün sayısı. Sadece geçtiğinde büyür."
                    )
                )
            }
        )
        .opacity(appeared ? 1 : 0)
        .offset(y: appeared ? 0 : 16)
        .animation(.spring(response: 0.45, dampingFraction: 0.78).delay(0.19), value: appeared)
    }

    private var todayCard: some View {
        StatCard(
            title: L.t("Today", tr: "Bugün"),
            value: "\(dashboard.completedToday)/\(dashboard.totalHabits)",
            icon: "checkmark.circle.fill",
            tint: .green,
            footnote: nil,
            onTap: {
                Haptic.tap()
                explainer = StatExplainer(
                    title: L.t("Today", tr: "Bugün"),
                    body: L.t(
                        "How many of your active habits you've already logged today vs the total. Tap any habit row on the Home tab to mark it done in one tap.",
                        tr: "Bugün aktif alışkanlıklarının kaçını kaydettin / toplam kaç tane. Anasayfadaki satırlara tek dokunuşla 'Yapıldı' işaretle."
                    )
                )
            }
        )
        .opacity(appeared ? 1 : 0)
        .offset(y: appeared ? 0 : 16)
        .animation(.spring(response: 0.45, dampingFraction: 0.78).delay(0.26), value: appeared)
    }

    // MARK: - Helpers

    private func consistencyColor(_ score: Int) -> Color {
        switch score {
        case ..<40:  return .red
        case 40..<70: return .orange
        default:     return .green
        }
    }

    private func consistencyFootnote(_ score: Int) -> String? {
        switch score {
        case ..<40:
            return L.t("Build the floor — small wins", tr: "Temeli at — küçük adımlarla")
        case 40..<70:
            return L.t("Solid base — stack two days", tr: "Sağlam temel — iki günü üst üste")
        default:
            return L.t("Strong rhythm — protect it", tr: "Güçlü ritim — koru")
        }
    }
}

private struct StatCard: View {
    let title: String
    let value: String
    let icon: String
    let tint: Color
    let footnote: String?
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Image(systemName: icon)
                        .foregroundStyle(tint)
                    Spacer()
                    Image(systemName: "info.circle")
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted.opacity(0.55))
                }
                Text(value)
                    .font(.title2.bold())
                    .monospacedDigit()
                    .foregroundStyle(Theme.textPrimary)
                    .contentTransition(.numericText())
                Text(title)
                    .font(.caption)
                    .foregroundStyle(Theme.textSecondary)
                if let footnote {
                    Text(footnote)
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                }
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
            .overlay(
                RoundedRectangle(cornerRadius: 12).stroke(Theme.border, lineWidth: 1)
            )
        }
        .buttonStyle(.pressableScale)
    }
}
