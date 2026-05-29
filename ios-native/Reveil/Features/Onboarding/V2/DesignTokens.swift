import SwiftUI
import UIKit

/// V2 onboarding design tokens — kept in its own namespace so it doesn't
/// collide with the existing `Theme` used by the tabbed main app. Once the
/// new flow ships, we can decide whether to fold these into `Theme` or
/// keep them scoped to the onboarding surface.
///
/// `Color(hex:)` lives in [Theme.swift](../../Design/Theme.swift) — we reuse
/// the existing extension rather than redefining it (would be a build error).
enum OnboardingDesign {

    // MARK: - Colors

    static let background    = Color(hex: "#0B0B12")  // deep dark canvas
    static let surface       = Color(hex: "#16161F")  // card
    static let surfaceAlt    = Color(hex: "#1F1F2C")  // raised tiles
    static let border        = Color(hex: "#26263A")
    static let text          = Color(hex: "#F5F5FA")
    static let textSecondary = Color(hex: "#B6B6C9")
    static let textMuted     = Color(hex: "#7E7E94")
    static let accentGreen   = Color(hex: "#4ADE80")

    // Primary "sunrise" gradient — used by hero CTA + active selection borders.
    static let gradientStart = Color(hex: "#6B66FF")
    static let gradientEnd   = Color(hex: "#A08BFF")

    static let primaryGradient = LinearGradient(
        colors: [gradientStart, gradientEnd],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )

    /// Subtle radial glow we drop behind the wordmark on the Welcome screen
    /// and behind the hero on the Summary screen. Sits on top of `background`.
    static let topOrbGlow = RadialGradient(
        colors: [
            gradientStart.opacity(0.45),
            gradientEnd.opacity(0.18),
            Color.clear,
        ],
        center: .top,
        startRadius: 4,
        endRadius: 320
    )

    // MARK: - Spacing (4pt grid)

    enum Spacing {
        static let xxs: CGFloat = 2
        static let xs:  CGFloat = 4
        static let s:   CGFloat = 8
        static let m:   CGFloat = 16
        static let l:   CGFloat = 24
        static let xl:  CGFloat = 32
        static let xxl: CGFloat = 48
    }

    // MARK: - Corner radii

    enum Radii {
        static let card:     CGFloat = 24
        static let button:   CGFloat = 16
        static let pill:     CGFloat = 999
        static let iconTile: CGFloat = 14
    }

    // MARK: - Sizing

    enum Sizing {
        static let heroCTAHeight:   CGFloat = 64
        static let iconTileSide:    CGFloat = 32
        static let bigIconCircle:   CGFloat = 160   // AI Coach hero
        static let summaryHero:     CGFloat = 100   // green halo on Summary
        static let progressDotW:    CGFloat = 6
        static let progressDotActiveW: CGFloat = 22
    }
}

// MARK: - Typography
//
// Lora (serif) + Raleway (sans) live in Google Fonts. Add the .otf files to
// the Xcode target + list them under `UIAppFonts` in Info.plist to enable
// the custom faces. Until then we fall back to system serif / default sans
// so layouts render without empty boxes during development.

extension Font {

    /// Big display serif used for screen-opening headings ("Wake up to…").
    static func reveilLoraDisplay(_ size: CGFloat = 40) -> Font {
        font(name: "Lora-Bold", size: size, fallbackWeight: .bold, design: .serif)
    }

    /// Section heading serif ("Your Personal AI Coach"). Slightly smaller
    /// than display and used twice per screen at most.
    static func reveilLoraHeading(_ size: CGFloat = 28) -> Font {
        font(name: "Lora-Bold", size: size, fallbackWeight: .bold, design: .serif)
    }

    static func reveilLoraMedium(_ size: CGFloat = 20) -> Font {
        font(name: "Lora-Medium", size: size, fallbackWeight: .medium, design: .serif)
    }

    /// Body sans (default) — matches Raleway 400.
    static func reveilRaleway(_ size: CGFloat = 16, weight: Font.Weight = .regular) -> Font {
        font(name: ralewayPostscriptName(for: weight),
             size: size,
             fallbackWeight: weight,
             design: .default)
    }

    /// Uppercase 11pt overline ("SECURE PLAN GENERATION") — caller adds
    /// `.tracking(1.2)` separately on the Text for letter spacing.
    static var reveilOverline: Font {
        font(name: "Raleway-SemiBold", size: 11, fallbackWeight: .semibold, design: .default)
    }

    // MARK: - Internal helpers

    private static func font(
        name: String,
        size: CGFloat,
        fallbackWeight: Font.Weight,
        design: Font.Design
    ) -> Font {
        if UIFont(name: name, size: size) != nil {
            return .custom(name, size: size)
        }
        return .system(size: size, weight: fallbackWeight, design: design)
    }

    private static func ralewayPostscriptName(for weight: Font.Weight) -> String {
        switch weight {
        case .bold:     return "Raleway-Bold"
        case .semibold: return "Raleway-SemiBold"
        case .medium:   return "Raleway-Medium"
        default:        return "Raleway-Regular"
        }
    }
}

// MARK: - Haptics convenience

enum OnboardingHaptic {
    static func tap() {
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
    }
    static func selection() {
        UISelectionFeedbackGenerator().selectionChanged()
    }
    static func success() {
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }
}
