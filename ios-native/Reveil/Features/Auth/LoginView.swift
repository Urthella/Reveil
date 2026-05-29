import SwiftUI

struct LoginView: View {
    @Environment(AuthStore.self) private var auth
    @Environment(LocaleStore.self) private var locale

    @State private var isSignUp = false
    @State private var email = ""
    @State private var password = ""
    @State private var loading = false
    @State private var error: String?
    @State private var showForgot = false

    private var tr: Bool { locale.current == "tr" }

    var body: some View {
        ZStack {
            Theme.background.ignoresSafeArea()

            ScrollView {
                VStack(spacing: Spacing.l) {
                    Spacer().frame(height: Spacing.xxl)

                    brandHeader

                    formCard
                        .padding(.horizontal, Spacing.l)

                    primaryButton
                        .padding(.horizontal, Spacing.l)

                    toggleRow

                    orDivider
                        .padding(.horizontal, Spacing.l)

                    demoGuestButton
                        .padding(.horizontal, Spacing.l)

                    if let error {
                        Text(error)
                            .font(.captionR)
                            .foregroundStyle(Theme.error)
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, Spacing.l)
                    }

                    Spacer().frame(height: Spacing.xxl)
                }
            }
        }
        .alert(
            L.t("Reset password", tr: "Şifreyi sıfırla"),
            isPresented: $showForgot
        ) {
            Button(L.t("OK", tr: "Tamam"), role: .cancel) {}
        } message: {
            Text(L.t(
                "This demo build doesn't have email reset yet. Use 'Continue as demo guest' or create a new account.",
                tr: "Bu demo sürümünde e-posta sıfırlama yok. 'Misafir olarak devam et' tıkla veya yeni hesap oluştur."
            ))
        }
    }

    // MARK: - Sections

    private var brandHeader: some View {
        VStack(spacing: Spacing.s) {
            Text("☀️").font(.system(size: 72))
            Text("Reveil")
                .font(.h1)
                .foregroundStyle(Theme.textPrimary)
            Text(L.t("Wake up to your habits", tr: "Alışkanlıklarına uyan"))
                .font(.captionR)
                .foregroundStyle(Theme.textMuted)
        }
    }

    private var formCard: some View {
        VStack(spacing: Spacing.m) {
            // Email
            VStack(alignment: .leading, spacing: Spacing.xs) {
                Text(L.t("Email", tr: "E-posta"))
                    .font(.captionR)
                    .foregroundStyle(Theme.textSecondary)
                TextField(
                    L.t("you@reveil.app", tr: "siz@reveil.app"),
                    text: $email
                )
                .textFieldStyle(.plain)
                .padding(Spacing.m)
                .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
                .overlay(
                    RoundedRectangle(cornerRadius: Radii.m)
                        .stroke(Theme.border, lineWidth: 1)
                )
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .foregroundStyle(Theme.textPrimary)
            }

            // Password
            VStack(alignment: .leading, spacing: Spacing.xs) {
                Text(L.t("Password", tr: "Şifre"))
                    .font(.captionR)
                    .foregroundStyle(Theme.textSecondary)
                SecureField("••••••••", text: $password)
                    .textFieldStyle(.plain)
                    .padding(Spacing.m)
                    .background(Theme.surface, in: RoundedRectangle(cornerRadius: Radii.m))
                    .overlay(
                        RoundedRectangle(cornerRadius: Radii.m)
                            .stroke(Theme.border, lineWidth: 1)
                    )
                    .foregroundStyle(Theme.textPrimary)
            }

            if !isSignUp {
                HStack {
                    Spacer()
                    Button(L.t("Forgot password?", tr: "Şifreni mi unuttun?")) {
                        showForgot = true
                    }
                    .font(.captionR)
                    .foregroundStyle(Theme.brand)
                }
            }
        }
    }

    private var primaryButton: some View {
        Button {
            Task { await primary() }
        } label: {
            Group {
                if loading {
                    ProgressView().tint(.white)
                } else {
                    Text(isSignUp
                         ? L.t("Create account", tr: "Hesap oluştur")
                         : L.t("Sign in", tr: "Giriş yap"))
                        .font(.buttonR)
                        .foregroundStyle(.white)
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, Spacing.m)
            .background(
                (canSubmit ? Theme.brand : Theme.brandDim.opacity(0.4)),
                in: Capsule()
            )
        }
        .disabled(!canSubmit || loading)
    }

    private var toggleRow: some View {
        HStack(spacing: 4) {
            Text(isSignUp
                 ? L.t("Already have an account?", tr: "Zaten hesabın var mı?")
                 : L.t("New to Reveil?", tr: "Reveil'da yeni misin?"))
                .font(.captionR)
                .foregroundStyle(Theme.textMuted)
            Button(isSignUp
                   ? L.t("Sign in", tr: "Giriş yap")
                   : L.t("Create one", tr: "Hesap oluştur")) {
                withAnimation(.easeInOut(duration: 0.2)) {
                    isSignUp.toggle()
                    error = nil
                }
            }
            .font(.captionR)
            .foregroundStyle(Theme.brand)
        }
    }

    private var orDivider: some View {
        HStack(spacing: Spacing.m) {
            Rectangle().fill(Theme.border).frame(height: 1)
            Text(L.t("or", tr: "veya"))
                .font(.captionR)
                .foregroundStyle(Theme.textMuted)
            Rectangle().fill(Theme.border).frame(height: 1)
        }
    }

    private var demoGuestButton: some View {
        Button {
            Task { await demoSignIn() }
        } label: {
            HStack(spacing: Spacing.s) {
                Image(systemName: "person.fill")
                Text(L.t("Continue as demo guest", tr: "Misafir olarak devam et"))
                    .font(.buttonR)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, Spacing.m)
            .foregroundStyle(Theme.textPrimary)
            .background(Theme.surface, in: Capsule())
            .overlay(Capsule().stroke(Theme.border, lineWidth: 1))
        }
        .disabled(loading)
    }

    // MARK: - Logic

    private var canSubmit: Bool {
        !email.trimmingCharacters(in: .whitespaces).isEmpty &&
        password.count >= 4
    }

    /// Mock-auth: derive a stable userId from the email so the same email always
    /// signs into the same backend account. Real Firebase swap later just replaces
    /// this helper with the Firebase ID token flow.
    private func userIdFromEmail(_ raw: String) -> String {
        raw.trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
            .replacingOccurrences(of: "@", with: "-at-")
            .replacingOccurrences(of: ".", with: "-")
    }

    private func primary() async {
        loading = true
        defer { loading = false }
        error = nil
        do {
            try await auth.signIn(userId: userIdFromEmail(email))
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func demoSignIn() async {
        loading = true
        defer { loading = false }
        error = nil
        do {
            try await auth.signIn(userId: "demo-user")
        } catch {
            self.error = error.localizedDescription
        }
    }
}
