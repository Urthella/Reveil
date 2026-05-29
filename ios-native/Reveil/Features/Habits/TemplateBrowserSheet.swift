import SwiftUI

/// Bottom sheet shown from HabitsListView empty state (Starters tab) and
/// RecoveryView empty state (Recovery tab). Tap → create habit + dismiss.
struct TemplateBrowserSheet: View {
    enum Mode { case starters, recovery, both }
    let mode: Mode
    let onCreate: (CreateHabitRequest) async -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(LocaleStore.self) private var locale
    @State private var creatingId: String? = nil
    @State private var tab: Tab = .starters

    private enum Tab: String, CaseIterable, Identifiable {
        case starters, recovery
        var id: String { rawValue }
    }

    private var tr: Bool { locale.current == "tr" }

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.background.ignoresSafeArea()

                VStack(spacing: 0) {
                    if mode == .both {
                        Picker("", selection: $tab) {
                            Text(L.t("Starters", tr: "Başlangıç")).tag(Tab.starters)
                            Text(L.t("Recovery", tr: "İyileşme")).tag(Tab.recovery)
                        }
                        .pickerStyle(.segmented)
                        .padding(.horizontal, Spacing.l)
                        .padding(.top, Spacing.s)
                    }

                    ScrollView {
                        VStack(alignment: .leading, spacing: Spacing.l) {
                            if showStarters {
                                startersList
                            }
                            if showRecovery {
                                recoveryList
                            }
                        }
                        .padding(Spacing.l)
                    }
                }
            }
            .navigationTitle(navTitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button(L.t("Done", tr: "Tamam")) { dismiss() }
                }
            }
            .onAppear {
                if mode == .recovery { tab = .recovery }
                else if mode == .starters { tab = .starters }
            }
        }
    }

    // MARK: - Tab visibility

    private var showStarters: Bool {
        mode == .starters || (mode == .both && tab == .starters)
    }
    private var showRecovery: Bool {
        mode == .recovery || (mode == .both && tab == .recovery)
    }

    private var navTitle: String {
        switch mode {
        case .starters: return L.t("Templates", tr: "Şablonlar")
        case .recovery: return L.t("Recovery templates", tr: "İyileşme şablonları")
        case .both:     return L.t("Browse templates", tr: "Şablonlara göz at")
        }
    }

    // MARK: - Sections

    @ViewBuilder private var startersList: some View {
        ForEach(HabitTemplate.libraryGroups, id: \.category) { group in
            VStack(alignment: .leading, spacing: Spacing.s) {
                Text(localizedCategory(group.category))
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Theme.textMuted)
                    .textCase(.uppercase)
                VStack(spacing: Spacing.s) {
                    ForEach(group.items) { template in
                        templateCard(
                            id: "starter-\(template.id)",
                            emoji: template.emoji,
                            title: template.title(tr: tr),
                            subtitle: template.subtitle(tr: tr),
                            categoryLabel: nil
                        ) {
                            await pick(template.toCreateRequest(tr: tr))
                        }
                    }
                }
            }
        }
    }

    @ViewBuilder private var recoveryList: some View {
        VStack(alignment: .leading, spacing: Spacing.s) {
            Text(L.t(
                "Sensitive presets. Urges count as freeze days — your streak is protected when you're honest.",
                tr: "Hassas hazır şablonlar. Dürtüler donmuş gün sayılır — dürüst olduğunda seri korunur."
            ))
            .font(.caption2)
            .foregroundStyle(Theme.textMuted)

            VStack(spacing: Spacing.s) {
                ForEach(RecoveryTemplate.allCases) { template in
                    templateCard(
                        id: "recovery-\(template.id)",
                        emoji: template.emoji,
                        title: template.title(tr: tr),
                        subtitle: template.subtitle(tr: tr),
                        categoryLabel: L.t("Recovery", tr: "İyileşme")
                    ) {
                        await pick(template.toCreateRequest(tr: tr))
                    }
                }
            }
        }
    }

    // MARK: - Card

    @ViewBuilder
    private func templateCard(
        id: String,
        emoji: String,
        title: String,
        subtitle: String,
        categoryLabel: String?,
        onTap: @escaping () async -> Void
    ) -> some View {
        Button {
            // Synchronous guard + assignment — see SuggestionsSection for the
            // same race-condition fix. Without it, a double-tap before the
            // Task starts creates the same habit twice.
            guard creatingId == nil else { return }
            creatingId = id
            Haptic.tap(.medium)
            Task {
                await onTap()
                Haptic.success()
                creatingId = nil
                dismiss()
            }
        } label: {
            HStack(spacing: Spacing.m) {
                Text(emoji).font(.system(size: 28))
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 6) {
                        Text(title)
                            .font(.bodyStrong)
                            .foregroundStyle(Theme.textPrimary)
                        if let label = categoryLabel {
                            Text(label)
                                .font(.caption2.weight(.semibold))
                                .padding(.horizontal, 6).padding(.vertical, 2)
                                .background(Theme.brand.opacity(0.18), in: Capsule())
                                .foregroundStyle(Theme.brand)
                        }
                    }
                    Text(subtitle)
                        .font(.captionR)
                        .foregroundStyle(Theme.textSecondary)
                        .lineLimit(2)
                }
                Spacer()
                if creatingId == id {
                    ProgressView()
                } else {
                    Image(systemName: "plus.circle.fill")
                        .foregroundStyle(Theme.brand)
                        .font(.title3)
                }
            }
            .padding(Spacing.m)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
            .overlay(RoundedRectangle(cornerRadius: Radii.m).stroke(Theme.border, lineWidth: 1))
        }
        .buttonStyle(.plain)
        .disabled(creatingId != nil)
    }

    private func pick(_ req: CreateHabitRequest) async {
        await onCreate(req)
    }

    private func localizedCategory(_ raw: String) -> String {
        HabitCategory(rawValue: raw)?.label ?? raw.capitalized
    }
}
