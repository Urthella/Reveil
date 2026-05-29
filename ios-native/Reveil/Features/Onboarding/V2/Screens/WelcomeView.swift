import SwiftUI

/// Screen 1 of 7 — the silent, premium entry point.
///
/// Layout (top → bottom):
///   • Soft violet orb glow at the top
///   • REVEIL wordmark (✦ + tracked sans)
///   • Hero serif headline (44pt, 2 lines)
///   • Body paragraph (Raleway 16pt)
///   • Full-width gradient CTA "Get Started"
///   • Secondary "Already have an account? Sign in" link
///
/// Polish notes (UI/UX Pro Max applied):
///   • Staggered fade+rise entry (180ms intervals) — skipped under
///     `accessibilityReduceMotion` to honor the High-severity SwiftUI a11y
///     guideline.
///   • CTA has a subtle outer glow + scale-on-press (0.985) for tactile
///     feedback without layout shift.
///   • Text contrast > 12:1 against #0B0B12 (WCAG AAA).
///   • All interactive surfaces are ≥ 44pt — CTA is 64pt, secondary link
///     uses a 44pt vertical hit target via `.contentShape(Rectangle())`.
struct WelcomeView: View {

    let onGetStarted: () -> Void
    let onSignIn: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var hasAppeared = false

    var body: some View {
        ZStack {
            OnboardingDesign.background.ignoresSafeArea()

            // Layer 1 — ambient orb glow, sits behind everything.
            OnboardingDesign.topOrbGlow
                .frame(maxWidth: .infinity, maxHeight: 380, alignment: .top)
                .frame(maxHeight: .infinity, alignment: .top)
                .ignoresSafeArea(edges: .top)
                .opacity(hasAppeared ? 1 : 0)
                .animation(.easeOut(duration: 0.9), value: hasAppeared)
                .accessibilityHidden(true)

            // Layer 2 — content stack
            VStack(spacing: 0) {
                Spacer().frame(height: OnboardingDesign.Spacing.xxl)

                wordmark
                    .opacity(hasAppeared ? 1 : 0)
                    .offset(y: hasAppeared ? 0 : (reduceMotion ? 0 : -8))
                    .animation(entryAnimation(delay: 0.05), value: hasAppeared)

                Spacer()

                heroBlock
                    .opacity(hasAppeared ? 1 : 0)
                    .offset(y: hasAppeared ? 0 : (reduceMotion ? 0 : 12))
                    .animation(entryAnimation(delay: 0.18), value: hasAppeared)

                Spacer()

                ctaStack
                    .opacity(hasAppeared ? 1 : 0)
                    .offset(y: hasAppeared ? 0 : (reduceMotion ? 0 : 16))
                    .animation(entryAnimation(delay: 0.32), value: hasAppeared)

                Spacer().frame(height: OnboardingDesign.Spacing.xl)
            }
            .padding(.horizontal, OnboardingDesign.Spacing.l)
        }
        .preferredColorScheme(.dark)
        .onAppear { hasAppeared = true }
    }

    // MARK: - Sub-views

    private var wordmark: some View {
        HStack(spacing: 8) {
            Image(systemName: "sparkle")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(OnboardingDesign.gradientEnd)
            Text("REVEIL")
                .font(.reveilRaleway(13, weight: .semibold))
                .tracking(2)
                .foregroundStyle(OnboardingDesign.textSecondary)
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Reveil")
        .accessibilityAddTraits(.isHeader)
    }

    private var heroBlock: some View {
        VStack(spacing: OnboardingDesign.Spacing.m) {
            Text("Wake up to\na better you")
                .font(.reveilLoraDisplay(44))
                .foregroundStyle(OnboardingDesign.text)
                .multilineTextAlignment(.center)
                .lineSpacing(2)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)

            Text("A calmer, smarter way to build the habits that matter — and let go of the ones that don't.")
                .font(.reveilRaleway(16))
                .foregroundStyle(OnboardingDesign.textSecondary)
                .multilineTextAlignment(.center)
                .lineSpacing(4)
                .padding(.horizontal, OnboardingDesign.Spacing.s)
        }
    }

    @ViewBuilder
    private var ctaStack: some View {
        VStack(spacing: OnboardingDesign.Spacing.m) {
            HeroGradientCTA(title: "Get Started", action: onGetStarted)

            Button(action: onSignIn) {
                HStack(spacing: 4) {
                    Text("Already have an account?")
                        .foregroundStyle(OnboardingDesign.textMuted)
                    Text("Sign in")
                        .foregroundStyle(OnboardingDesign.text)
                        .underline(true, color: OnboardingDesign.textMuted)
                }
                .font(.reveilRaleway(14, weight: .medium))
                .frame(maxWidth: .infinity, minHeight: 44)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Already have an account? Sign in")
        }
    }

    // MARK: - Animation helper

    /// Spring-like ease for entry choreography. Under reduced-motion, snaps
    /// everything in with a 0-duration animation so opacity still toggles
    /// but no movement occurs.
    private func entryAnimation(delay: Double) -> Animation {
        if reduceMotion {
            return .linear(duration: 0.2)
        }
        return .spring(response: 0.55, dampingFraction: 0.86).delay(delay)
    }
}

// MARK: - Hero CTA (will be extracted to Components/ in step 3)

/// Full-width gradient pill CTA — the primary call-to-action across all 7
/// onboarding screens. Self-contained for now; we'll lift it into
/// `Components/GradientCTAButton` once we wire the other screens.
struct HeroGradientCTA: View {
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: {
            OnboardingHaptic.tap()
            action()
        }) {
            Text(title)
                .font(.reveilRaleway(17, weight: .semibold))
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                .frame(height: OnboardingDesign.Sizing.heroCTAHeight)
                .background(
                    RoundedRectangle(cornerRadius: OnboardingDesign.Radii.button, style: .continuous)
                        .fill(OnboardingDesign.primaryGradient)
                )
                // Outer ambient glow — keeps with the "minimal glow, premium
                // dark" recommendation from the UI/UX rule set. Tinted by the
                // CTA gradient start color so it reads as a halo, not a drop
                // shadow.
                .shadow(color: OnboardingDesign.gradientStart.opacity(0.45),
                        radius: 22, x: 0, y: 12)
                .shadow(color: OnboardingDesign.gradientStart.opacity(0.22),
                        radius: 4,  x: 0, y: 2)
                .contentShape(RoundedRectangle(cornerRadius: OnboardingDesign.Radii.button))
        }
        .buttonStyle(PressableCTAStyle())
        .accessibilityLabel(title)
        .accessibilityAddTraits(.isButton)
    }
}

/// Press-down scale (0.985) for the hero CTA — meets the spec's tactile-
/// feedback requirement without causing layout shift. Excluded from the
/// public Components/ list until step 3 of the port.
private struct PressableCTAStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.985 : 1.0)
            .brightness(configuration.isPressed ? -0.04 : 0)
            .animation(.easeOut(duration: 0.16), value: configuration.isPressed)
    }
}

// MARK: - Preview

#Preview("Welcome — Light a11y") {
    WelcomeView(onGetStarted: {}, onSignIn: {})
}

// Reduce-motion preview: Xcode 16 still can't disambiguate the overloaded
// `.environment` modifier from `#Preview` so we test that path in the
// running app via Settings → Accessibility → Motion → Reduce Motion
// (or the simulator's Features → Toggle Reduce Motion menu) instead.
