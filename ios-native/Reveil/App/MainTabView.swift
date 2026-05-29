import SwiftUI

struct MainTabView: View {
    @Environment(LocaleStore.self) private var locale

    // Singleton store — owns the streak-milestone queue + persisted "seen"
    // history. Observing as a single source of truth here means VMs can
    // call `.scan(...)` directly via `.shared` without needing env wiring.
    @ObservedObject private var streakStore = StreakMilestoneStore.shared

    var body: some View {
        TabView {
            HomeView()
                .tabItem {
                    Label(L.t("Home", tr: "Anasayfa"), systemImage: "sun.max.fill")
                }

            DashboardView()
                .tabItem {
                    Label(L.t("Dashboard", tr: "Pano"), systemImage: "chart.bar.fill")
                }

            RecoveryView()
                .tabItem {
                    Label(L.t("Recovery", tr: "İyileşme"), systemImage: "shield.fill")
                }

            FeedbackView()
                .tabItem {
                    Label(L.t("Coach", tr: "Koç"), systemImage: "sparkles")
                }

            ProfileView()
                .tabItem {
                    Label(L.t("Profile", tr: "Profil"), systemImage: "person.crop.circle")
                }
        }
        .overlay(alignment: .top) {
            // XP toast (small +10 capsule) lives at the very top; the
            // streak-milestone toast lands just below it so both can
            // co-exist when a Mark-Done both grants XP and crosses a
            // milestone threshold in the same tap.
            VStack(spacing: 8) {
                XPToastView()

                if let milestone = streakStore.active {
                    StreakMilestoneToast(milestone: milestone) {
                        streakStore.dismiss()
                    }
                    .padding(.horizontal, 24)
                    .transition(.move(edge: .top).combined(with: .opacity))
                }
            }
            .animation(.spring(response: 0.5, dampingFraction: 0.78),
                       value: streakStore.active?.id)
        }
    }
}
