import SwiftUI

// MARK: - Color hex initializer

extension Color {
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "#", with: "")
        var int: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&int)
        let r, g, b, a: UInt64
        switch cleaned.count {
        case 6:  (r, g, b, a) = ((int >> 16) & 0xff, (int >> 8) & 0xff, int & 0xff, 255)
        case 8:  (r, g, b, a) = ((int >> 24) & 0xff, (int >> 16) & 0xff, (int >> 8) & 0xff, int & 0xff)
        default: (r, g, b, a) = (0, 0, 0, 255)
        }
        self.init(
            .sRGB,
            red:   Double(r) / 255,
            green: Double(g) / 255,
            blue:  Double(b) / 255,
            opacity: Double(a) / 255
        )
    }
}

// MARK: - Theme tokens

enum Theme {
    // Dark palette (Reveil default)
    static let background    = Color(hex: "#0F0F14")
    static let surface       = Color(hex: "#1A1A22")
    static let surfaceAlt    = Color(hex: "#23232E")
    static let border        = Color(hex: "#2A2A36")

    static let textPrimary   = Color.white
    static let textSecondary = Color(hex: "#B0B0C0")
    static let textMuted     = Color(hex: "#7A7A8C")

    static let brand         = Color(hex: "#6C63FF")
    static let brandDim      = Color(hex: "#4A43D6")

    static let success       = Color(hex: "#00C851")
    static let warning       = Color(hex: "#FFBB33")
    static let error         = Color(hex: "#CF6679")
}

enum Spacing {
    static let xs:  CGFloat = 4
    static let s:   CGFloat = 8
    static let m:   CGFloat = 16
    static let l:   CGFloat = 24
    static let xl:  CGFloat = 32
    static let xxl: CGFloat = 48
}

enum Radii {
    static let s:    CGFloat = 6
    static let m:    CGFloat = 12
    static let l:    CGFloat = 18
    static let pill: CGFloat = 999
}

extension Font {
    static let h1          = Font.system(size: 32, weight: .semibold)
    static let h2          = Font.system(size: 24, weight: .semibold)
    static let h3          = Font.system(size: 18, weight: .semibold)
    static let bodyR       = Font.system(size: 16, weight: .regular)
    static let bodyStrong  = Font.system(size: 16, weight: .semibold)
    static let captionR    = Font.system(size: 13, weight: .regular)
    static let buttonR     = Font.system(size: 16, weight: .semibold)
}

// MARK: - Common modifiers

extension View {
    func cardSurface() -> some View {
        self
            .padding(Spacing.m)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
            .overlay(
                RoundedRectangle(cornerRadius: Radii.m)
                    .stroke(Theme.border, lineWidth: 1)
            )
    }
}
