import SwiftUI
import ActivityKit

struct ProfileView: View {
    @Environment(AuthStore.self) private var auth
    @Environment(LocaleStore.self) private var locale

    @State private var laActive: Bool = ReveilActivityController.shared.isActive
    @State private var laAuthorized: Bool = ReveilActivityController.shared.areActivitiesEnabled

    @State private var preferredTone: FeedbackTone = FeedbackTone.preferred
    @State private var autoToneEnabled: Bool = FeedbackTone.autoToneEnabled

    var body: some View {
        NavigationStack {
            Form {
                if case let .signedIn(userId) = auth.state {
                    Section(L.t("Account", tr: "Hesap")) {
                        LabeledContent(L.t("User ID", tr: "Kullanıcı ID"), value: userId)
                        LabeledContent(L.t("Mode", tr: "Mod"), value: L.t("Mock auth (dev)", tr: "Mock kimlik (dev)"))
                    }
                }

                Section {
                    ForEach(FeedbackTone.allCases) { tone in
                        Button {
                            // Atomic: write both tone + auto-flag, emit ONE notification.
                            // Picking a tone manually always disables auto-adapt.
                            preferredTone = tone
                            autoToneEnabled = false
                            FeedbackTone.apply(tone: tone, autoEnabled: false)
                        } label: {
                            HStack(spacing: Spacing.m) {
                                Image(systemName: tone.icon)
                                    .foregroundStyle(Theme.brand)
                                    .frame(width: 24)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(tone.label)
                                        .font(.body.weight(.medium))
                                        .foregroundStyle(Theme.textPrimary)
                                    Text(tone.subtitle)
                                        .font(.caption)
                                        .foregroundStyle(Theme.textSecondary)
                                }
                                Spacer()
                                if preferredTone == tone {
                                    Image(systemName: "checkmark.circle.fill")
                                        .foregroundStyle(Theme.brand)
                                }
                            }
                        }
                        .buttonStyle(.plain)
                    }

                    Toggle(L.t("Adapt tone to my mood", tr: "Tonu moduma göre uyarla"),
                           isOn: $autoToneEnabled)
                        .onChange(of: autoToneEnabled) { _, newValue in
                            FeedbackTone.apply(tone: preferredTone, autoEnabled: newValue)
                        }
                } header: {
                    Text(L.t("AI Coach tone", tr: "AI Koç tonu"))
                } footer: {
                    Text(L.t(
                        "Picked during onboarding. When 'Adapt to mood' is on, the coach gently shifts tone based on the last 7 days of your mood logs.",
                        tr: "Tanıtımda seçildi. 'Moduma uyarla' açıkken koç son 7 günlük mood kayıtlarına göre tonu yumuşakça değiştirir."
                    ))
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
                }

                Section(L.t("Live Activity", tr: "Canlı Aktivite")) {
                    LabeledContent(
                        L.t("Status", tr: "Durum"),
                        value: laActive
                            ? L.t("Running", tr: "Aktif")
                            : (laAuthorized
                                ? L.t("Off", tr: "Kapalı")
                                : L.t("Unavailable", tr: "Devre dışı"))
                    )
                    if !laAuthorized {
                        Text(L.t(
                            "Enable Live Activities for Reveil in Settings → Notifications.",
                            tr: "Reveil için Canlı Aktiviteleri Ayarlar → Bildirimler altından aç."
                        ))
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    }
                    if laActive {
                        Button(role: .destructive) {
                            Task {
                                await ReveilActivityController.shared.endAll()
                                laActive = false
                            }
                        } label: {
                            Label(
                                L.t("Stop Live Activity", tr: "Canlı Aktiviteyi durdur"),
                                systemImage: "stop.circle"
                            )
                        }
                    } else {
                        Button {
                            Task {
                                // Pull the current dashboard so the activity
                                // starts with real "X/Y today" counts instead
                                // of a placeholder 0/0.
                                let resp: DashboardResponse? = try? await APIClient.shared.get("dashboard")
                                await ReveilActivityController.shared.startOrUpdate(
                                    completed: resp?.completedToday ?? 0,
                                    total: resp?.totalHabits ?? 0,
                                    streak: resp?.currentStreak ?? 0,
                                    localeCode: locale.current
                                )
                                laActive = ReveilActivityController.shared.isActive
                            }
                        } label: {
                            Label(
                                L.t("Start Live Activity", tr: "Canlı Aktiviteyi başlat"),
                                systemImage: "play.circle.fill"
                            )
                        }
                        .disabled(!laAuthorized)
                    }
                }

                Section(L.t("Language", tr: "Dil")) {
                    Picker(
                        L.t("App language", tr: "Uygulama dili"),
                        selection: Binding(
                            get: { locale.current },
                            set: { locale.setLocale($0) }
                        )
                    ) {
                        Text("English").tag("en")
                        Text("Türkçe").tag("tr")
                    }
                }

                Section(L.t("About", tr: "Hakkında")) {
                    LabeledContent(L.t("App", tr: "Uygulama"), value: "Reveil iOS (native)")
                    LabeledContent(
                        L.t("Backend", tr: "Sunucu"),
                        value: APIClient.shared.baseURL.absoluteString
                    )
                }

                Section {
                    Button(role: .destructive) {
                        auth.signOut()
                    } label: {
                        Label(
                            L.t("Sign out", tr: "Çıkış yap"),
                            systemImage: "rectangle.portrait.and.arrow.right"
                        )
                    }
                }
            }
            .navigationTitle(L.t("Profile", tr: "Profil"))
            .task {
                while !Task.isCancelled {
                    laActive = ReveilActivityController.shared.isActive
                    laAuthorized = ReveilActivityController.shared.areActivitiesEnabled
                    try? await Task.sleep(for: .seconds(2))
                }
            }
        }
    }
}
