import SwiftUI

/// Top-level state machine:
///   splash → (onboarding if !onboarded) → login (if signedOut) → main + tour (first time)
struct RootView: View {
    @Environment(AuthStore.self) private var auth

    @State private var showSplash = true
    @State private var onboarded: Bool = UserDefaults.standard.bool(forKey: "reveil:onboarded")
    @State private var showTour: Bool = false

    var body: some View {
        Group {
            if showSplash {
                SplashView()
                    .transition(.opacity)
            } else if !onboarded {
                OnboardingPager {
                    withAnimation(.easeInOut(duration: 0.3)) {
                        onboarded = true
                    }
                }
                .transition(.opacity)
            } else {
                switch auth.state {
                case .loading:
                    SplashView()
                case .signedOut:
                    LoginView()
                        .transition(.opacity)
                case .signedIn:
                    MainTabView()
                        .fullScreenCover(isPresented: $showTour) {
                            AppTourSheet { showTour = false }
                        }
                        .transition(.opacity)
                }
            }
        }
        .animation(.easeInOut(duration: 0.25), value: showSplash)
        .animation(.easeInOut(duration: 0.25), value: onboarded)
        .animation(.easeInOut(duration: 0.25), value: auth.state)
        .task {
            // Hold the splash long enough for the pulse animation to feel
            // intentional, then drop into the next state.
            try? await Task.sleep(for: .seconds(1.6))
            withAnimation(.easeInOut(duration: 0.35)) {
                showSplash = false
            }
        }
        .onChange(of: auth.state) { _, newState in
            switch newState {
            case .signedIn:
                if !UserDefaults.standard.bool(forKey: "reveil:tour-completed") {
                    // Give the tab view a beat to mount before covering it.
                    Task { @MainActor in
                        try? await Task.sleep(for: .milliseconds(450))
                        showTour = true
                    }
                }
            case .signedOut:
                // AuthStore.signOut() clears the persisted flags so the next
                // sign-in re-plays the full intro. Mirror that into the
                // in-memory @State here — otherwise the pager wouldn't show
                // again until the app is killed and relaunched.
                onboarded = UserDefaults.standard.bool(forKey: "reveil:onboarded")
                showTour = false
            case .loading:
                break
            }
        }
    }
}
