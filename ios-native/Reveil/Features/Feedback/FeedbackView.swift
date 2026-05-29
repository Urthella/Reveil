import SwiftUI

struct FeedbackView: View {
    @Environment(LocaleStore.self) private var locale
    @State private var vm = FeedbackViewModel()

    // Regenerate-with-tone sheet
    @State private var showToneSwitcher = false

    // Negative-rating reason capture
    @State private var ratingTarget: Feedback? = nil
    @State private var ratingReason: String = ""

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.background.ignoresSafeArea()

                ScrollView {
                    VStack(spacing: 16) {
                        composer
                        if let current = vm.current {
                            FeedbackCard(
                                feedback: current,
                                onRate: { newRating in
                                    if newRating == -1 && current.rating != -1 {
                                        // Open the reason sheet instead of toggling directly.
                                        ratingReason = ""
                                        ratingTarget = current
                                    } else {
                                        Task { await vm.rate(current, to: newRating) }
                                    }
                                },
                                onRegenerate: { showToneSwitcher = true }
                            )
                        }
                        historySection
                    }
                    .padding()
                }
            }
            .navigationTitle(L.t("Coach", tr: "Koç"))
            .refreshable { await vm.load() }
            .task {
                // Unconditional — habit list / mood may have shifted since the
                // last tab visit. Network calls are parallelized inside load().
                await vm.load()
            }
            .onReceive(NotificationCenter.default.publisher(for: DataBus.habitDataChanged)) { _ in
                Task { await vm.load() }
            }
            .alert(L.t("Error", tr: "Hata"), isPresented: Binding(
                get: { vm.error != nil },
                set: { if !$0 { vm.error = nil } }
            )) {
                Button(L.t("OK", tr: "Tamam")) { vm.error = nil }
            } message: {
                Text(vm.error ?? "")
            }
            .sheet(isPresented: $showToneSwitcher) {
                ToneSwitcherSheet(
                    current: vm.tone,
                    onPick: { picked in
                        showToneSwitcher = false
                        Task { await vm.generate(overrideTone: picked) }
                    }
                )
                .presentationDetents([.medium])
            }
            .sheet(item: $ratingTarget) { target in
                RatingReasonSheet(
                    feedback: target,
                    reason: $ratingReason,
                    onSubmit: {
                        let textToSend = ratingReason
                        ratingTarget = nil
                        Task { await vm.rate(target, to: -1, reason: textToSend.isEmpty ? nil : textToSend) }
                    },
                    onSkip: {
                        ratingTarget = nil
                        Task { await vm.rate(target, to: -1) }
                    }
                )
                .presentationDetents([.medium])
            }
        }
    }

    // MARK: - Composer

    @ViewBuilder private var composer: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(L.t("Generate feedback", tr: "Geri bildirim üret"))
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Theme.textSecondary)

            if let avg = vm.recentMoodAverage {
                MoodBanner(
                    average: avg,
                    logCount: vm.recentMoodLogCount,
                    autoTone: vm.autoTone,
                    rationale: vm.toneRationale
                )
            }

            // Tone readout — tone is set in Profile → AI Coach, not here.
            ToneReadout(tone: vm.tone, autoTone: vm.autoTone)

            HStack {
                Image(systemName: "target")
                    .foregroundStyle(Theme.brand)
                    .frame(width: 24)
                Picker(L.t("Habit", tr: "Alışkanlık"), selection: $vm.selectedHabitId) {
                    Text(L.t("Overall", tr: "Genel")).tag(String?.none)
                    ForEach(vm.habits) { h in
                        Text(h.title).tag(String?.some(h.id))
                    }
                }
                .pickerStyle(.menu)
            }

            Button {
                Task { await vm.generate() }
            } label: {
                HStack {
                    if vm.generating {
                        ProgressView().tint(.white)
                    } else {
                        Image(systemName: "sparkles")
                        Text(L.t("Generate", tr: "Üret")).bold()
                    }
                }
                .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .disabled(vm.generating)
        }
        .padding(14)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.border, lineWidth: 1))
    }

    // MARK: - History

    @ViewBuilder private var historySection: some View {
        if !vm.history.isEmpty {
            VStack(alignment: .leading, spacing: 8) {
                Text(L.t("History", tr: "Geçmiş"))
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Theme.textSecondary)
                ForEach(vm.history.dropFirst()) { fb in
                    HistoryRow(feedback: fb, habits: vm.habits)
                }
            }
        }
    }
}

// MARK: - Card

private struct FeedbackCard: View {
    let feedback: Feedback
    let onRate: (Int) -> Void
    let onRegenerate: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                SourceBadge(source: feedback.source)
                Spacer()
                Text(timeAgo(feedback.generatedAt))
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
            }

            TypewriterText(text: feedback.feedbackText)
                .font(.body)
                .foregroundStyle(Theme.textPrimary)
                .fixedSize(horizontal: false, vertical: true)

            // Regenerate row
            Button(action: onRegenerate) {
                HStack(spacing: 6) {
                    Image(systemName: "arrow.triangle.2.circlepath")
                    Text(L.t("Try another tone", tr: "Farklı bir ton dene"))
                        .font(.caption.weight(.semibold))
                }
                .padding(.horizontal, 10).padding(.vertical, 6)
                .background(Theme.brand.opacity(0.15), in: Capsule())
                .foregroundStyle(Theme.brand)
            }
            .buttonStyle(.plain)

            HStack(spacing: 14) {
                Label("\(feedback.consistencyScore)%", systemImage: "chart.line.uptrend.xyaxis")
                Label(
                    L.t("\(feedback.streak)d", tr: "\(feedback.streak)g"),
                    systemImage: "flame.fill"
                )
                Spacer()
                Button {
                    onRate(1)
                } label: {
                    Image(systemName: feedback.rating == 1 ? "hand.thumbsup.fill" : "hand.thumbsup")
                }
                .foregroundStyle(feedback.rating == 1 ? .green : Theme.textMuted)

                Button {
                    onRate(-1)
                } label: {
                    Image(systemName: feedback.rating == -1 ? "hand.thumbsdown.fill" : "hand.thumbsdown")
                }
                .foregroundStyle(feedback.rating == -1 ? .red : Theme.textMuted)
            }
            .font(.caption)
            .foregroundStyle(Theme.textSecondary)
        }
        .padding(16)
        .background(
            LinearGradient(
                colors: [Theme.brand.opacity(0.22), Theme.brand.opacity(0.06)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: 14)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 14).stroke(Theme.brand.opacity(0.3), lineWidth: 1)
        )
    }
}

// MARK: - Tone switcher sheet (regenerate flow)

private struct ToneSwitcherSheet: View {
    let current: FeedbackTone
    let onPick: (FeedbackTone) -> Void

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.background.ignoresSafeArea()
                VStack(alignment: .leading, spacing: Spacing.m) {
                    Text(L.t("Try another tone", tr: "Farklı bir ton dene"))
                        .font(.h3)
                        .foregroundStyle(Theme.textPrimary)
                    Text(L.t(
                        "Regenerate this feedback in a different voice. Won't change your default tone.",
                        tr: "Bu geri bildirimi farklı bir tonda yeniden üret. Varsayılan tonunu değiştirmez."
                    ))
                    .font(.captionR)
                    .foregroundStyle(Theme.textSecondary)
                    .padding(.bottom, Spacing.s)

                    ForEach(FeedbackTone.allCases) { tone in
                        Button {
                            onPick(tone)
                        } label: {
                            HStack(spacing: Spacing.m) {
                                Image(systemName: tone.icon)
                                    .foregroundStyle(tone == current ? Theme.textMuted : Theme.brand)
                                    .frame(width: 24)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(tone.label).font(.bodyStrong).foregroundStyle(Theme.textPrimary)
                                    Text(tone.subtitle).font(.captionR).foregroundStyle(Theme.textSecondary)
                                }
                                Spacer()
                                if tone == current {
                                    Text(L.t("current", tr: "mevcut"))
                                        .font(.caption2)
                                        .foregroundStyle(Theme.textMuted)
                                }
                            }
                            .padding(Spacing.m)
                            .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
                            .overlay(RoundedRectangle(cornerRadius: Radii.m).stroke(Theme.border, lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                    }

                    Spacer()
                }
                .padding(Spacing.l)
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button(L.t("Cancel", tr: "İptal")) { dismiss() }
                }
            }
        }
    }
}

// MARK: - Negative rating reason sheet

private struct RatingReasonSheet: View {
    let feedback: Feedback
    @Binding var reason: String
    let onSubmit: () -> Void
    let onSkip: () -> Void

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.background.ignoresSafeArea()
                VStack(alignment: .leading, spacing: Spacing.m) {
                    Text(L.t("What didn't work?", tr: "Ne işe yaramadı?"))
                        .font(.h3)
                        .foregroundStyle(Theme.textPrimary)
                    Text(L.t(
                        "Optional. Your reason helps us tune the coach — it's never shown to other users.",
                        tr: "İsteğe bağlı. Sebebin koçu ayarlamamıza yardım eder — başka kullanıcılara gösterilmez."
                    ))
                    .font(.captionR)
                    .foregroundStyle(Theme.textSecondary)

                    TextField(
                        L.t(
                            "Too generic / wrong tone / not actionable…",
                            tr: "Çok genel / yanlış ton / eyleme yansımaz…"
                        ),
                        text: $reason,
                        axis: .vertical
                    )
                    .lineLimit(3...6)
                    .padding(Spacing.m)
                    .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
                    .overlay(RoundedRectangle(cornerRadius: Radii.m).stroke(Theme.border, lineWidth: 1))
                    .foregroundStyle(Theme.textPrimary)

                    Spacer()

                    HStack(spacing: Spacing.m) {
                        Button(L.t("Skip", tr: "Geç"), action: onSkip)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, Spacing.m)
                            .foregroundStyle(Theme.textSecondary)
                            .background(Theme.surface, in: Capsule())
                            .overlay(Capsule().stroke(Theme.border, lineWidth: 1))

                        Button(action: onSubmit) {
                            Text(L.t("Submit & rate", tr: "Gönder ve oyla"))
                                .font(.buttonR)
                                .foregroundStyle(.white)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, Spacing.m)
                                .background(Theme.brand, in: Capsule())
                        }
                    }
                }
                .padding(Spacing.l)
            }
        }
    }
}

private struct SourceBadge: View {
    let source: String

    private var tint: Color {
        switch source {
        case "claude": return .purple
        case "groq":   return .orange
        case "openai": return .green
        default:       return .gray
        }
    }

    private var label: String {
        switch source {
        case "claude": return "Claude"
        case "groq":   return "Groq · Llama 3.3"
        case "openai": return "OpenAI"
        case "rule":   return L.t("Rule-based", tr: "Kural tabanlı")
        default:       return source.capitalized
        }
    }

    var body: some View {
        HStack(spacing: 4) {
            Circle().fill(tint).frame(width: 6, height: 6)
            Text(label)
                .font(.caption2.weight(.semibold))
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .background(tint.opacity(0.18), in: Capsule())
        .foregroundStyle(tint)
    }
}

// MARK: - History row

private struct HistoryRow: View {
    let feedback: Feedback
    let habits: [Habit]

    private var habitTitle: String {
        guard let id = feedback.habitId else { return L.t("Overall", tr: "Genel") }
        return habits.first(where: { $0.id == id })?.title ?? L.t("Habit", tr: "Alışkanlık")
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                SourceBadge(source: feedback.source)
                Spacer()
                Text(timeAgo(feedback.generatedAt))
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
            }
            Text(habitTitle)
                .font(.caption.weight(.medium))
                .foregroundStyle(Theme.textSecondary)
            Text(feedback.feedbackText)
                .font(.subheadline)
                .foregroundStyle(Theme.textPrimary)
                .lineLimit(3)
            if feedback.rating != 0 {
                Image(systemName: feedback.rating == 1 ? "hand.thumbsup.fill" : "hand.thumbsdown.fill")
                    .foregroundStyle(feedback.rating == 1 ? .green : .red)
                    .font(.caption2)
            }
        }
        .padding(12)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 10))
        .overlay(RoundedRectangle(cornerRadius: 10).stroke(Theme.border, lineWidth: 1))
    }
}

// MARK: - Tone readout

/// Read-only display of the active coaching tone. The tone itself is
/// configured in Profile → AI Coach; surfacing a control here would split
/// the source of truth, so we just show the chip and point users back.
private struct ToneReadout: View {
    let tone: FeedbackTone
    let autoTone: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: Spacing.s) {
                Image(systemName: tone.icon)
                    .foregroundStyle(Theme.brand)
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 6) {
                        Text(L.t("Tone: \(tone.label)", tr: "Ton: \(tone.label)"))
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Theme.textPrimary)
                        if autoTone {
                            Label(L.t("Auto", tr: "Otomatik"), systemImage: "wand.and.stars")
                                .labelStyle(.titleAndIcon)
                                .font(.caption2.weight(.semibold))
                                .padding(.horizontal, 6).padding(.vertical, 2)
                                .background(Theme.brand.opacity(0.18), in: Capsule())
                                .foregroundStyle(Theme.brand)
                        }
                    }
                    Text(tone.subtitle)
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                }
                Spacer()
            }
            Text(L.t(
                "Change in Profile → AI Coach.",
                tr: "Profil → AI Koç'tan değiştir."
            ))
            .font(.caption2)
            .foregroundStyle(Theme.textMuted)
        }
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.surfaceAlt, in: RoundedRectangle(cornerRadius: 10))
        .overlay(RoundedRectangle(cornerRadius: 10).stroke(Theme.border, lineWidth: 1))
    }
}

// MARK: - Mood banner

private struct MoodBanner: View {
    let average: Double
    let logCount: Int
    let autoTone: Bool
    let rationale: String

    private var moodEmoji: String {
        switch average {
        case ..<3:   return "😞"
        case 3..<5:  return "😕"
        case 5..<7:  return "😐"
        case 7..<9:  return "🙂"
        default:     return "😄"
        }
    }

    private var tint: Color {
        switch average {
        case ..<4:   return .red
        case 4..<6:  return .orange
        case 6..<8:  return .yellow
        default:     return .green
        }
    }

    var body: some View {
        HStack(spacing: 12) {
            Text(moodEmoji)
                .font(.system(size: 36))

            VStack(alignment: .leading, spacing: 2) {
                Text(L.t("Mood last 7 days", tr: "Son 7 gün mood"))
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text(String(format: "%.1f", average))
                        .font(.title3.bold())
                        .foregroundStyle(tint)
                        .monospacedDigit()
                    Text("/10")
                        .font(.caption.monospacedDigit())
                        .foregroundStyle(Theme.textMuted)
                    Text(L.t(
                        "· \(logCount) log\(logCount == 1 ? "" : "s")",
                        tr: "· \(logCount) kayıt"
                    ))
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
                }
                if autoTone && !rationale.isEmpty {
                    Text(rationale)
                        .font(.caption2)
                        .foregroundStyle(Theme.textMuted)
                        .lineLimit(2)
                }
            }

            Spacer()
        }
        .padding(12)
        .background(tint.opacity(0.12), in: RoundedRectangle(cornerRadius: 10))
    }
}

// MARK: - Helpers

private let relativeFormatter: RelativeDateTimeFormatter = {
    let f = RelativeDateTimeFormatter()
    f.unitsStyle = .abbreviated
    return f
}()

private let isoFormatter: ISO8601DateFormatter = {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return f
}()

private let isoFormatterNoFraction: ISO8601DateFormatter = {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime]
    return f
}()

private func timeAgo(_ iso: String) -> String {
    let date = isoFormatter.date(from: iso) ?? isoFormatterNoFraction.date(from: iso)
    guard let date else { return iso }
    return relativeFormatter.localizedString(for: date, relativeTo: Date())
}
