import SwiftUI

struct OnboardingPager: View {
    let onFinish: () -> Void

    @Environment(LocaleStore.self) private var locale
    @State private var page = 0
    @State private var selectedTone: FeedbackTone = .coach
    @State private var selectedStarter: HabitTemplate? = nil
    @State private var saving = false

    private var totalPages: Int { 5 }
    private var tr: Bool { locale.current == "tr" }

    var body: some View {
        ZStack {
            Theme.background.ignoresSafeArea()

            VStack(spacing: 0) {
                TabView(selection: $page) {
                    introSlide(emoji: "🌱",
                               title: L.t("Build habits that last.",        tr: "Kalıcı alışkanlıklar oluştur."),
                               body:  L.t("Reveil keeps your daily check-ins simple and private.",
                                          tr: "Reveil günlük takibini basit ve özel tutar."))
                        .tag(0)

                    introSlide(emoji: "🤖",
                               title: L.t("Adaptive AI feedback.",          tr: "Sana uyarlanan AI geri bildirim."),
                               body:  L.t("Tailored encouragement that adjusts to your real progress, never generic platitudes.",
                                          tr: "Genel klişeler değil, gerçek ilerlemene göre değişen kişisel mesajlar."))
                        .tag(1)

                    introSlide(emoji: "🔔",
                               title: L.t("Reminders that respect you.",    tr: "Sana saygılı hatırlatmalar."),
                               body:  L.t("Choose when to be nudged. Skip a day without guilt — momentum is what matters.",
                                          tr: "Ne zaman dürtüleceğini sen seç. Bir günü atlamak suç değil — önemli olan ivme."))
                        .tag(2)

                    toneSlide.tag(3)
                    habitSlide.tag(4)
                }
                .tabViewStyle(.page(indexDisplayMode: .never))
                .indexViewStyle(.page(backgroundDisplayMode: .never))

                indicatorDots
                    .padding(.top, Spacing.m)

                bottomBar
                    .padding(.horizontal, Spacing.l)
                    .padding(.vertical, Spacing.m)
            }
        }
    }

    // MARK: - Slides

    @ViewBuilder
    private func introSlide(emoji: String, title: String, body: String) -> some View {
        VStack(spacing: Spacing.l) {
            Spacer()
            Text(emoji).font(.system(size: 96))
            Text(title)
                .font(.h2)
                .foregroundStyle(Theme.textPrimary)
                .multilineTextAlignment(.center)
            Text(body)
                .font(.bodyR)
                .foregroundStyle(Theme.textSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, Spacing.xl)
            Spacer()
            Spacer()
        }
        .padding(.horizontal, Spacing.m)
    }

    private var toneSlide: some View {
        VStack(spacing: Spacing.l) {
            Spacer().frame(height: Spacing.l)
            Text("💬").font(.system(size: 64))
            Text(L.t("How should the AI talk to you?", tr: "AI sana nasıl konuşsun?"))
                .font(.h3)
                .foregroundStyle(Theme.textPrimary)
                .multilineTextAlignment(.center)
            Text(L.t("You can change this per-feedback later with one tap — for now, pick your default tone.",
                     tr: "Bunu daha sonra her geri bildirim için tek dokunuşla değiştirebilirsin — şimdi varsayılan tonunu seç."))
                .font(.captionR)
                .foregroundStyle(Theme.textSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, Spacing.l)

            VStack(spacing: Spacing.s) {
                ForEach(FeedbackTone.allCases) { tone in
                    ToneCard(tone: tone, selected: selectedTone == tone) {
                        selectedTone = tone
                    }
                }
            }
            .padding(.horizontal, Spacing.m)
            Spacer()
        }
    }

    private var habitSlide: some View {
        VStack(spacing: Spacing.l) {
            Spacer().frame(height: Spacing.l)
            Text("🎯").font(.system(size: 64))
            Text(L.t("Pick your first habit.", tr: "İlk alışkanlığını seç."))
                .font(.h3)
                .foregroundStyle(Theme.textPrimary)
            Text(L.t("Tap one to start right now — you can edit or remove it any time.",
                     tr: "Hemen başlamak için bir tane seç — istediğin zaman silebilir veya değiştirebilirsin."))
                .font(.captionR)
                .foregroundStyle(Theme.textSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, Spacing.l)

            VStack(spacing: Spacing.s) {
                ForEach(HabitTemplate.onboardingPicks) { h in
                    StarterRow(habit: h, selected: selectedStarter == h, tr: tr) {
                        selectedStarter = selectedStarter == h ? nil : h
                    }
                }
            }
            .padding(.horizontal, Spacing.m)
            Spacer()
        }
    }

    // MARK: - Chrome

    private var indicatorDots: some View {
        HStack(spacing: 6) {
            ForEach(0..<totalPages, id: \.self) { i in
                Capsule()
                    .fill(i == page ? Theme.brand : Theme.border)
                    .frame(width: i == page ? 22 : 6, height: 6)
                    .animation(.spring(response: 0.3), value: page)
            }
        }
    }

    private var bottomBar: some View {
        HStack {
            Button(L.t("Skip", tr: "Geç")) {
                Task { await finish() }
            }
            .foregroundStyle(Theme.textMuted)
            .font(.buttonR)

            Spacer()

            Button {
                if page < totalPages - 1 {
                    withAnimation { page += 1 }
                } else {
                    Task { await finish() }
                }
            } label: {
                if saving {
                    ProgressView().tint(.white)
                } else {
                    Text(primaryLabel)
                        .font(.buttonR)
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.l)
                        .padding(.vertical, Spacing.m - 2)
                        .background(Theme.brand, in: Capsule())
                }
            }
            .disabled(saving)
        }
    }

    private var primaryLabel: String {
        if page < totalPages - 1 {
            return L.t("Next", tr: "İleri")
        }
        return selectedStarter == nil
            ? L.t("Start", tr: "Başla")
            : L.t("Use this", tr: "Bunu kullan")
    }

    // MARK: - Finish

    private func finish() async {
        saving = true
        defer { saving = false }

        UserDefaults.standard.set(selectedTone.rawValue, forKey: "reveil:preferred-tone")
        UserDefaults.standard.set(true,                  forKey: "reveil:onboarded")

        if let starter = selectedStarter {
            _ = try? await APIClient.shared.post(
                "habits",
                body: starter.toCreateRequest(tr: tr)
            ) as Habit
        }
        onFinish()
    }
}

// MARK: - Sub-views

private struct ToneCard: View {
    let tone: FeedbackTone
    let selected: Bool
    let onTap: () -> Void

    private var emoji: String {
        switch tone {
        case .coach:   return "🎯"
        case .gentle:  return "🌸"
        case .firm:    return "⚡"
        case .playful: return "🎈"
        }
    }
    private var titleEN: String {
        switch tone {
        case .coach: return "Coach"; case .gentle: return "Gentle"
        case .firm:  return "Firm";  case .playful: return "Playful"
        }
    }
    private var titleTR: String {
        switch tone {
        case .coach: return "Koç"; case .gentle: return "Yumuşak"
        case .firm:  return "Net"; case .playful: return "Eğlenceli"
        }
    }
    private var descEN: String {
        switch tone {
        case .coach:   return "Structured, specific, forward-looking."
        case .gentle:  return "Soft and encouraging — no pressure."
        case .firm:    return "Direct and accountability-focused."
        case .playful: return "Light humor and warmth."
        }
    }
    private var descTR: String {
        switch tone {
        case .coach:   return "Yapılandırılmış, somut, ileri bakan."
        case .gentle:  return "Yumuşak ve cesaretlendirici — baskısız."
        case .firm:    return "Doğrudan ve sorumluluk odaklı."
        case .playful: return "Hafif mizah ve sıcaklık."
        }
    }

    var body: some View {
        Button(action: onTap) {
            HStack(spacing: Spacing.m) {
                Text(emoji).font(.system(size: 28))
                VStack(alignment: .leading, spacing: 2) {
                    Text(L.t(titleEN, tr: titleTR))
                        .font(.bodyStrong)
                        .foregroundStyle(Theme.textPrimary)
                    Text(L.t(descEN, tr: descTR))
                        .font(.captionR)
                        .foregroundStyle(Theme.textSecondary)
                }
                Spacer()
                if selected {
                    Image(systemName: "checkmark.circle.fill")
                        .foregroundStyle(Theme.brand)
                }
            }
            .padding(Spacing.m)
            .background(
                RoundedRectangle(cornerRadius: Radii.m)
                    .fill(selected ? Theme.brand.opacity(0.15) : Theme.surface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: Radii.m)
                    .stroke(selected ? Theme.brand : Theme.border, lineWidth: selected ? 2 : 1)
            )
        }
        .buttonStyle(.plain)
    }
}

private struct StarterRow: View {
    let habit: HabitTemplate
    let selected: Bool
    let tr: Bool
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            HStack(spacing: Spacing.m) {
                Text(habit.emoji).font(.system(size: 24))
                Text(habit.title(tr: tr))
                    .font(.bodyR)
                    .foregroundStyle(Theme.textPrimary)
                Spacer()
                Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                    .foregroundStyle(selected ? Theme.brand : Theme.textMuted)
            }
            .padding(Spacing.m)
            .background(
                RoundedRectangle(cornerRadius: Radii.m)
                    .fill(selected ? Theme.brand.opacity(0.15) : Theme.surface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: Radii.m)
                    .stroke(selected ? Theme.brand : Theme.border, lineWidth: selected ? 2 : 1)
            )
        }
        .buttonStyle(.plain)
    }
}
