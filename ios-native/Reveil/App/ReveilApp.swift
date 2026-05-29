import SwiftUI

@main
struct ReveilApp: App {
    @State private var auth = AuthStore()
    @State private var locale = LocaleStore.shared
    @State private var xpToast = XPToastController()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(auth)
                .environment(locale)
                .environment(xpToast)
                .preferredColorScheme(.dark)
                .tint(Theme.brand)
                .task {
                    auth.bootstrap()
                }
        }
    }
}
