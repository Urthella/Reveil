import Foundation

@MainActor
@Observable
final class AuthStore {
    enum State: Equatable {
        case loading
        case signedOut
        case signedIn(userId: String)
    }

    var state: State = .loading

    private let client = APIClient.shared
    private let storageKey = "reveil.auth.userId"

    func bootstrap() {
        if let saved = UserDefaults.standard.string(forKey: storageKey), !saved.isEmpty {
            client.authToken = "mock-token"
            client.userId = saved
            state = .signedIn(userId: saved)
        } else {
            state = .signedOut
        }
    }

    /// Mock sign-in: backend's FirebaseAdminService is in mock mode and trusts
    /// the `x-user-id` header. When we wire real Firebase later, replace this
    /// with Firebase iOS SDK's sign-in + getIDToken().
    func signIn(userId: String) async throws {
        let trimmed = userId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        client.authToken = "mock-token"
        client.userId = trimmed
        UserDefaults.standard.set(trimmed, forKey: storageKey)

        // Demo-only: clear today's logs + the local hydration counter so the
        // jury always starts from a pristine "0/12 today" Home screen, no
        // matter what the previous tester left behind on this device.
        if trimmed == "demo-user" {
            await resetTodayForDemo()
        }

        state = .signedIn(userId: trimmed)
    }

    private func resetTodayForDemo() async {
        struct ResetResponse: Decodable {
            let deleted: Int
            let date: String
        }
        // Best-effort: a backend hiccup shouldn't block sign-in.
        let _: ResetResponse? = try? await client.post("demo/reset-today", body: EmptyBody())
        HydrateProgressStore.shared.reset()
        // Clear the streak-milestone seen-history too — the jury should
        // see the 7-day toast even on the third run-through of the demo.
        StreakMilestoneStore.shared.resetSeenForDemo()
    }

    private struct EmptyBody: Encodable {}

    func signOut() {
        UserDefaults.standard.removeObject(forKey: storageKey)
        // Replay the full intro on the next sign-in (graduation-demo flow —
        // jury reviewers want to see the onboarding pager + tour every time
        // they bounce out and back in, not just once per device install).
        UserDefaults.standard.removeObject(forKey: "reveil:onboarded")
        UserDefaults.standard.removeObject(forKey: "reveil:tour-completed")
        client.authToken = nil
        client.userId = nil
        state = .signedOut
    }
}

