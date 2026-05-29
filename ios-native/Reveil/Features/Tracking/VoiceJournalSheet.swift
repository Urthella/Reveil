import SwiftUI

/// Voice → transcript → sentiment → mood inference.
/// On accept, calls `onAccept(transcript, mood)` so the parent (LogSheet) can fill its fields.
struct VoiceJournalSheet: View {
    let onAccept: (String, Int) -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(LocaleStore.self) private var locale
    @State private var recognizer = VoiceRecognizer()

    private var canRecord: Bool {
        switch recognizer.state {
        case .ready, .recording: return true
        default: return false
        }
    }

    private var isRecording: Bool {
        if case .recording = recognizer.state { return true }
        return false
    }

    private var sentimentScore: Double? {
        guard !recognizer.transcript.isEmpty else { return nil }
        return SentimentAnalyzer.score(for: recognizer.transcript)
    }

    private var inferredMood: Int? {
        guard !recognizer.transcript.isEmpty else { return nil }
        return SentimentAnalyzer.moodScore(for: recognizer.transcript)
    }

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.background.ignoresSafeArea()

                VStack(spacing: 16) {
                    modePicker
                    statusHeader

                    Spacer()
                    micButton
                    Spacer()

                    transcriptSection

                    if !isRecording, let mood = inferredMood, let score = sentimentScore {
                        sentimentResult(mood: mood, score: score)

                        Button {
                            onAccept(recognizer.transcript, mood)
                            dismiss()
                        } label: {
                            Label(
                                L.t("Use this entry", tr: "Bu girişi kullan"),
                                systemImage: "checkmark.circle.fill"
                            )
                            .frame(maxWidth: .infinity)
                            .bold()
                        }
                        .buttonStyle(.borderedProminent)
                        .controlSize(.large)
                        .padding(.horizontal)
                    }
                }
                .padding()
            }
            .navigationTitle(L.t("Voice journal", tr: "Sesli günlük"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button(L.t("Cancel", tr: "İptal")) {
                        recognizer.stop()
                        dismiss()
                    }
                }
            }
            .task {
                if case .idle = recognizer.state {
                    await recognizer.requestAuthorization()
                }
            }
        }
    }

    // MARK: - Pieces

    @ViewBuilder private var modePicker: some View {
        VStack(spacing: 4) {
            Picker(L.t("Mode", tr: "Mod"), selection: Binding(
                get: { recognizer.useMockMode },
                set: { newValue in
                    if case .recording = recognizer.state {
                        recognizer.stop()
                    }
                    recognizer.useMockMode = newValue
                    recognizer.transcript = ""
                }
            )) {
                Text(L.t("Real Speech", tr: "Gerçek ses")).tag(false)
                Text(L.t("Demo mode",   tr: "Demo modu")).tag(true)
            }
            .pickerStyle(.segmented)
            .disabled(recognizer.state == .recording)

            Text(recognizer.useMockMode
                 ? L.t(
                    "Streams a canned transcript — useful for predictable demos or when Simulator's Speech daemon fails.",
                    tr: "Hazır bir metin yayınlar — tahmin edilebilir demolar veya simülatör Speech daemon'u arızalandığında uygundur."
                 )
                 : L.t(
                    "Uses on-device Apple Speech. May fail in Simulator (error 300); works on real iPhone.",
                    tr: "Cihazda Apple Speech kullanır. Simülatörde başarısız olabilir (error 300); gerçek iPhone'da çalışır."
                 ))
                .font(.caption2)
                .foregroundStyle(Theme.textMuted)
                .multilineTextAlignment(.center)
                .padding(.horizontal)
        }
    }

    @ViewBuilder private var statusHeader: some View {
        switch recognizer.state {
        case .idle, .authorizing:
            Label(L.t("Requesting permission…", tr: "İzin isteniyor…"), systemImage: "lock.fill")
                .foregroundStyle(Theme.textSecondary)
        case .denied(let reason):
            Label(reason, systemImage: "exclamationmark.triangle.fill")
                .foregroundStyle(.orange)
                .font(.caption)
                .multilineTextAlignment(.center)
        case .ready:
            Label(L.t("Tap mic to start", tr: "Başlamak için mikrofona dokun"), systemImage: "info.circle")
                .foregroundStyle(Theme.textMuted)
                .font(.caption)
        case .recording:
            Label(L.t("Recording — tap to stop", tr: "Kayıt — durdurmak için dokun"), systemImage: "waveform")
                .foregroundStyle(.red)
                .font(.caption)
        case .error(let msg):
            VStack(spacing: 6) {
                Label(msg, systemImage: "exclamationmark.triangle.fill")
                    .foregroundStyle(.red)
                    .font(.caption)
                    .multilineTextAlignment(.center)
                Button(L.t("Try again", tr: "Tekrar dene")) {
                    recognizer.start()
                }
                .font(.caption.bold())
            }
        }
    }

    @ViewBuilder private var micButton: some View {
        Button {
            if isRecording {
                recognizer.stop()
            } else {
                recognizer.start()
            }
        } label: {
            ZStack {
                Circle()
                    .fill(isRecording ? Color.red.opacity(0.25) : Theme.brand.opacity(0.20))
                    .frame(width: 140, height: 140)
                if isRecording {
                    Circle()
                        .stroke(Color.red, lineWidth: 3)
                        .frame(width: 140, height: 140)
                        .scaleEffect(1.15)
                        .opacity(0.6)
                        .animation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true),
                                   value: isRecording)
                }
                Image(systemName: isRecording ? "stop.fill" : "mic.fill")
                    .font(.system(size: 48, weight: .semibold))
                    .foregroundStyle(isRecording ? Color.red : Theme.brand)
            }
        }
        .buttonStyle(.plain)
        .disabled(!canRecord)
    }

    @ViewBuilder private var transcriptSection: some View {
        if !recognizer.transcript.isEmpty {
            ScrollView {
                Text(recognizer.transcript)
                    .font(.body)
                    .foregroundStyle(Theme.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(12)
            }
            .frame(maxHeight: 140)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: 10))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(Theme.border, lineWidth: 1))
            .padding(.horizontal)
        } else if case .recording = recognizer.state {
            Text(L.t("Listening…", tr: "Dinliyor…"))
                .font(.caption)
                .foregroundStyle(Theme.textMuted)
        }
    }

    @ViewBuilder private func sentimentResult(mood: Int, score: Double) -> some View {
        VStack(spacing: 6) {
            HStack(spacing: 12) {
                VStack {
                    Text(emoji(for: mood))
                        .font(.system(size: 36))
                    Text(L.t("mood \(mood)/10", tr: "mood \(mood)/10"))
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(Theme.textMuted)
                }
                Divider().frame(height: 50)
                VStack(alignment: .leading, spacing: 2) {
                    Text(SentimentAnalyzer.label(for: score))
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Theme.textPrimary)
                    Text(String(
                        format: L.t(
                            "score %.2f · NaturalLanguage on-device",
                            tr: "skor %.2f · NaturalLanguage cihazda"
                        ),
                        score
                    ))
                    .font(.caption2)
                    .foregroundStyle(Theme.textMuted)
                }
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.border, lineWidth: 1))
        .padding(.horizontal)
    }

    private func emoji(for mood: Int) -> String {
        switch mood {
        case ...2:  return "😞"
        case 3...4: return "😕"
        case 5...6: return "😐"
        case 7...8: return "🙂"
        default:    return "😄"
        }
    }
}
