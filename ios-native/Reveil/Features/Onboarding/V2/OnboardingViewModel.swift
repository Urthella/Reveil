import Foundation
import SwiftUI
import Combine    // @Published + ObservableObject live here

/// 7-step onboarding flow shared state. Lives at the root of the new
/// onboarding NavigationStack and is injected into every screen via
/// `@EnvironmentObject` so back-button pops keep the user's prior choices.
///
/// We intentionally use `ObservableObject` (not `@Observable`) so the same
/// instance can drive `NavigationStack(path:)` via `@Published var path`
/// without the iOS 17-only macro syntax — keeps deployment compatible with
/// iOS 16 as the spec requires.
@MainActor
final class OnboardingViewModel: ObservableObject {

    // MARK: - User selections (persist between back/forward navigation)

    @Published var goal: Goal?
    @Published var tone: Tone = .coach
    @Published var starter: StarterHabit?

    // MARK: - Navigation path

    @Published var path: [OnboardingStep] = []

    // MARK: - Persisted (UserDefaults — `@AppStorage` is View-only)

    private let defaults = UserDefaults.standard

    /// Mirrors `@AppStorage("onboarded")` in RootView — flipped to true on
    /// Summary's "Review My Plan" so the next launch jumps straight to the
    /// signed-in shell.
    func finishOnboarding() {
        defaults.set(true, forKey: Self.onboardedKey)
        defaults.set(tone.rawValue, forKey: Self.preferredToneKey)
        if let goal = goal { defaults.set(goal.rawValue, forKey: Self.goalKey) }
        if let starter = starter { defaults.set(starter.rawValue, forKey: Self.starterKey) }
        OnboardingHaptic.success()
    }

    // MARK: - Navigation helpers

    func push(_ step: OnboardingStep) {
        OnboardingHaptic.tap()
        path.append(step)
    }

    func pop() {
        if !path.isEmpty {
            OnboardingHaptic.selection()
            path.removeLast()
        }
    }

    func popToRoot() { path.removeAll() }

    // MARK: - Derived plan text (used by Summary screen)

    /// 1-line description of the user's chosen focus area, EN/TR aware.
    func focusAreaCopy(tr: Bool) -> String {
        switch goal {
        case .positiveHabits:    return tr ? "Yeni alışkanlık inşası" : "Building new habits"
        case .overcomeAddiction: return tr ? "Zararlı alışkanlıklardan kurtulma" : "Overcoming addiction"
        case .boostProductivity: return tr ? "Üretkenlik artışı" : "Boosting productivity"
        case .none:              return tr ? "Bütünsel iyileşme" : "Holistic improvement"
        }
    }

    func companionCopy(tr: Bool) -> String {
        switch tone {
        case .coach:   return tr ? "Hesap verebilir koç tonu" : "Accountability-driven coach tone"
        case .gentle:  return tr ? "Yumuşak, destekleyici ton" : "Gentle, supportive tone"
        case .firm:    return tr ? "Net, direkt yönlendirme" : "Firm, direct guidance"
        case .playful: return tr ? "Eğlenceli ve esprili ton" : "Playful and witty tone"
        }
    }

    func firstMilestoneCopy(tr: Bool) -> String {
        guard let starter = starter else {
            return tr ? "İlk habit'ini sen seç" : "Pick your first habit"
        }
        return tr ? starter.titleTR : starter.titleEN
    }

    // MARK: - Storage keys (also referenced from RootView)

    static let onboardedKey     = "reveil:onboarded"
    static let preferredToneKey = "reveil:preferredTone"
    static let goalKey          = "reveil:onboarding.goal"
    static let starterKey       = "reveil:onboarding.starter"
}

// MARK: - Navigation steps

/// One enum per screen — used as the path value for `NavigationStack`.
/// `welcome` is the root and isn't pushed on the stack.
enum OnboardingStep: Hashable {
    case goal
    case aiCoach
    case tone
    case results
    case starter
    case summary
}

// MARK: - Domain models

/// What the user wants out of Reveil. Drives copy in Summary + the AI prompt
/// once they enter the main app.
enum Goal: String, CaseIterable, Identifiable {
    case positiveHabits    = "positive-habits"
    case overcomeAddiction = "overcome-addiction"
    case boostProductivity = "boost-productivity"

    var id: String { rawValue }

    var titleEN: String {
        switch self {
        case .positiveHabits:    return "Build Positive Habits"
        case .overcomeAddiction: return "Overcome Addiction"
        case .boostProductivity: return "Boost Productivity"
        }
    }
    var titleTR: String {
        switch self {
        case .positiveHabits:    return "Pozitif Alışkanlıklar Kur"
        case .overcomeAddiction: return "Bağımlılığı Yen"
        case .boostProductivity: return "Üretkenliği Artır"
        }
    }
    /// SF Symbol fallback. Replace with phosphor-swift names once the SPM
    /// package is added — see the bottom of DesignTokens.swift for mapping.
    var symbol: String {
        switch self {
        case .positiveHabits:    return "chart.line.uptrend.xyaxis"
        case .overcomeAddiction: return "shield.checkered"
        case .boostProductivity: return "bolt.fill"
        }
    }
}

/// AI coach tone. The "preferredTone" UserDefault feeds into the existing
/// `FeedbackTone` enum used by the Coach tab once the user lands on Home.
enum Tone: String, CaseIterable, Identifiable {
    case coach, gentle, firm, playful

    var id: String { rawValue }

    var titleEN: String {
        switch self {
        case .coach:   return "Coach"
        case .gentle:  return "Gentle"
        case .firm:    return "Firm"
        case .playful: return "Playful"
        }
    }
    var titleTR: String {
        switch self {
        case .coach:   return "Koç"
        case .gentle:  return "Yumuşak"
        case .firm:    return "Net"
        case .playful: return "Eğlenceli"
        }
    }
    var subtitleEN: String {
        switch self {
        case .coach:   return "Accountability + structure"
        case .gentle:  return "Encouragement, patient"
        case .firm:    return "Direct, no fluff"
        case .playful: return "Wit, lightness"
        }
    }
    var subtitleTR: String {
        switch self {
        case .coach:   return "Hesap verebilirlik + yapı"
        case .gentle:  return "Cesaretlendirici, sabırlı"
        case .firm:    return "Direkt, lafı dolandırmaz"
        case .playful: return "Esprili, hafif"
        }
    }
    var symbol: String {
        switch self {
        case .coach:   return "target"
        case .gentle:  return "leaf.fill"
        case .firm:    return "bolt.fill"
        case .playful: return "balloon.fill"
        }
    }
}

/// Optional first habit the user can spin up from the Summary screen so the
/// Home tab isn't empty on landing.
enum StarterHabit: String, CaseIterable, Identifiable {
    case reading, exercise, meditation, hydration, screenLimit

    var id: String { rawValue }

    var titleEN: String {
        switch self {
        case .reading:     return "Read 10 pages"
        case .exercise:    return "Move for 20 minutes"
        case .meditation:  return "5-min breathing"
        case .hydration:   return "Hydrate"
        case .screenLimit: return "Limit screen time"
        }
    }
    var titleTR: String {
        switch self {
        case .reading:     return "10 sayfa oku"
        case .exercise:    return "20 dk hareket et"
        case .meditation:  return "5 dk nefes"
        case .hydration:   return "Su iç"
        case .screenLimit: return "Ekran süresini sınırla"
        }
    }
    var symbol: String {
        switch self {
        case .reading:     return "book.fill"
        case .exercise:    return "figure.run"
        case .meditation:  return "leaf"
        case .hydration:   return "drop.fill"
        case .screenLimit: return "iphone.slash"
        }
    }
}
