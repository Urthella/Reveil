import Foundation

/// Library of starter habits surfaced in three places:
///  • Onboarding "Pick your first habit" (only the 5 `isOnboardingHighlight` rows)
///  • Templates sheet from HabitsListView empty state / "+" menu (all rows)
///  • Dashboard "Suggested for you" — filtered by category gaps
///
/// Keeping this enum the single source of truth means a new template
/// shows up in all three surfaces automatically.
enum HabitTemplate: String, CaseIterable, Identifiable {
    case read, move, breathe, hydrate, noSocial,
         gratitude, stretch, learn, journal, walk,
         meditate, callFamily, sleepEarly, cookHome

    var id: String { rawValue }

    var emoji: String {
        switch self {
        case .read:        return "📖"
        case .move:        return "🏃"
        case .breathe:     return "🧘"
        case .hydrate:     return "💧"
        case .noSocial:    return "🚭"
        case .gratitude:   return "🙏"
        case .stretch:     return "🤸"
        case .learn:       return "🎓"
        case .journal:     return "✍️"
        case .walk:        return "🚶"
        case .meditate:    return "🧘‍♀️"
        case .callFamily:  return "📞"
        case .sleepEarly:  return "🛏️"
        case .cookHome:    return "🍳"
        }
    }

    var category: String {
        switch self {
        case .read, .learn:                              return "productivity"
        case .move, .stretch, .walk, .hydrate:           return "health"
        case .breathe, .meditate, .gratitude, .journal,
             .sleepEarly:                                return "mindfulness"
        case .callFamily:                                return "social"
        case .noSocial:                                  return "recovery"
        case .cookHome:                                  return "general"
        }
    }

    var timeOfDay: String {
        switch self {
        case .breathe, .meditate, .stretch, .hydrate, .gratitude: return "morning"
        case .journal, .sleepEarly, .noSocial:                    return "evening"
        case .read, .move, .walk, .learn, .callFamily, .cookHome: return "anytime"
        }
    }

    var weeklyTarget: Int {
        switch self {
        case .callFamily: return 2     // weekly intent, not daily
        case .cookHome:   return 4
        default:          return 7
        }
    }

    func title(tr: Bool) -> String {
        switch self {
        case .read:       return tr ? "10 sayfa oku"        : "Read 10 pages"
        case .move:       return tr ? "20 dk hareket"        : "Move 20 minutes"
        case .breathe:    return tr ? "5 dk nefes"           : "5 min breathing"
        case .hydrate:    return tr ? "Su iç"                : "Hydrate"
        case .noSocial:   return tr ? "Sosyal medyasız gün"  : "No social media"
        case .gratitude:  return tr ? "3 şükür notu"         : "3 gratitudes"
        case .stretch:    return tr ? "5 dk esneme"          : "5 min stretching"
        case .learn:      return tr ? "15 dk öğren"          : "Learn 15 minutes"
        case .journal:    return tr ? "Günlük yaz"           : "Daily journal"
        case .walk:       return tr ? "10 bin adım"          : "10k steps"
        case .meditate:   return tr ? "10 dk meditasyon"     : "10 min meditation"
        case .callFamily: return tr ? "Sevdiğini ara"        : "Call someone you love"
        case .sleepEarly: return tr ? "23:00'te yat"          : "Bed by 11 PM"
        case .cookHome:   return tr ? "Evde yemek pişir"     : "Cook at home"
        }
    }

    func subtitle(tr: Bool) -> String {
        switch self {
        case .read:       return tr ? "Beyne günde 10 sayfa." : "Ten pages of anything, daily."
        case .move:       return tr ? "Yürü, koş, dans et — fark etmez." : "Walk, run, dance — anything."
        case .breathe:    return tr ? "Sabah aklını topla."   : "Center your morning."
        case .hydrate:    return tr ? "Yeterince su iç."      : "Drink enough water."
        case .noSocial:   return tr ? "Tüm gün uzak dur."     : "Stay away all day."
        case .gratitude:  return tr ? "Yazıya dök, hafiflesin." : "Write three down. Get lighter."
        case .stretch:    return tr ? "Bel ve omuz için 5 dk." : "Five minutes for hips and shoulders."
        case .learn:      return tr ? "Yeni bir şey öğren."   : "Anything new — code, language, art."
        case .journal:    return tr ? "Aklındakini akıt."     : "Empty the day onto a page."
        case .walk:       return tr ? "Sayaç dolsun."         : "Get the steps in."
        case .meditate:   return tr ? "Sessizce otur."        : "Sit still, breathe."
        case .callFamily: return tr ? "Kısa bir sesli iyilik." : "A short voice can carry far."
        case .sleepEarly: return tr ? "Yarına dinç başla."    : "Wake up to a real morning."
        case .cookHome:   return tr ? "Mutfakta küçük zafer." : "Small win in the kitchen."
        }
    }

    /// The 5 templates that appear in onboarding. Picked for breadth across
    /// the most common starter intents (health / mindfulness / recovery /
    /// productivity / hydration) so any new user finds something close.
    var isOnboardingHighlight: Bool {
        switch self {
        case .read, .move, .breathe, .hydrate, .noSocial: return true
        default: return false
        }
    }

    static var onboardingPicks: [HabitTemplate] {
        allCases.filter(\.isOnboardingHighlight)
    }

    /// Templates grouped by category — drives the Templates sheet's sections.
    /// Order matches the sheet's visual top-to-bottom.
    static let libraryGroups: [(category: String, items: [HabitTemplate])] = [
        ("health",        [.move, .hydrate, .stretch, .walk]),
        ("mindfulness",   [.breathe, .meditate, .gratitude, .journal, .sleepEarly]),
        ("productivity",  [.read, .learn]),
        ("social",        [.callFamily]),
        ("recovery",      [.noSocial]),
        ("general",       [.cookHome]),
    ]

    func toCreateRequest(tr: Bool) -> CreateHabitRequest {
        CreateHabitRequest(
            title: title(tr: tr),
            description: subtitle(tr: tr),
            frequency: "daily",
            targetCount: nil,
            timeOfDay: timeOfDay,
            category: category,
            weeklyTarget: weeklyTarget
        )
    }
}

// MARK: - Recovery templates

/// Sensitive-but-healthy presets surfaced from RecoveryView's empty state.
/// Each one becomes a `recovery`-category habit with a frame that fits
/// the trigger-journal flow (urges → frozen day, not relapse).
enum RecoveryTemplate: String, CaseIterable, Identifiable {
    case alcohol, smoking, screens, sugar, spending, caffeine

    var id: String { rawValue }

    var emoji: String {
        switch self {
        case .alcohol:  return "🍺"
        case .smoking:  return "🚭"
        case .screens:  return "📵"
        case .sugar:    return "🍬"
        case .spending: return "💳"
        case .caffeine: return "☕"
        }
    }

    func title(tr: Bool) -> String {
        switch self {
        case .alcohol:  return tr ? "Alkolsüz gün"           : "Alcohol-free day"
        case .smoking:  return tr ? "Sigarasız gün"          : "Smoke-free day"
        case .screens:  return tr ? "22:00 sonrası ekransız" : "No screens after 10 PM"
        case .sugar:    return tr ? "Eklenmiş şekersiz gün"  : "No added sugar"
        case .spending: return tr ? "Dürtüsel harcama yok"   : "No impulse spending"
        case .caffeine: return tr ? "Öğleden sonra kafeinsiz" : "No caffeine after noon"
        }
    }

    func subtitle(tr: Bool) -> String {
        switch self {
        case .alcohol:
            return tr
            ? "İçmediğin her gün — seri olarak büyür. Dürtüleri 'Dürtü hissettim' ile kaydet."
            : "Every day you don't drink — counts as streak. Log urges with 'I felt an urge'."
        case .smoking:
            return tr
            ? "Sigarasız geçen günler. Tetikleyicileri günlüğe al."
            : "Days without smoking. Journal triggers in the urge log."
        case .screens:
            return tr
            ? "Akşam 22'den sonra telefonu/laptopu rafa kaldır."
            : "Put phone and laptop down after 10 PM."
        case .sugar:
            return tr
            ? "Eklenmiş şeker olmayan tam gün."
            : "A full day without added sugar."
        case .spending:
            return tr
            ? "Yemek/temel ihtiyaç dışı sıfır impulse harcama."
            : "Zero impulse buys outside essentials."
        case .caffeine:
            return tr
            ? "Öğleden sonra kahve/çay yok — uyku kalitesi için."
            : "No coffee or tea after noon — for sleep quality."
        }
    }

    func toCreateRequest(tr: Bool) -> CreateHabitRequest {
        CreateHabitRequest(
            title: title(tr: tr),
            description: subtitle(tr: tr),
            frequency: "daily",
            targetCount: nil,
            timeOfDay: "anytime",
            category: "recovery",
            weeklyTarget: 7
        )
    }
}
