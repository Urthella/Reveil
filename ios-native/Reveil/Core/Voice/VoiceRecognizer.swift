import Foundation
import AVFoundation
import Speech

@MainActor
@Observable
final class VoiceRecognizer {

    enum State: Equatable {
        case idle
        case authorizing
        case denied(reason: String)
        case ready
        case recording
        case error(String)
    }

    var state: State = .idle
    var transcript: String = ""

    /// True when running in the iOS Simulator. Drives the default for
    /// `useMockMode` since Speech often fails in the simulator (error 300).
    let isSimulatorEnv: Bool

    /// Live toggle. When true, the recognizer streams a canned transcript
    /// instead of using SFSpeechRecognizer. Defaults to `isSimulatorEnv` so
    /// the demo works out of the box, but user can flip it from the UI
    /// (e.g. force real Speech on device, or force mock on device for a
    /// predictable jury demo).
    var useMockMode: Bool

    /// Locale used for speech recognition. Default = device locale; if not supported,
    /// falls back to en-US.
    let locale: Locale

    private let audioEngine = AVAudioEngine()
    private let recognizer: SFSpeechRecognizer?
    private var recognitionRequest: SFSpeechAudioBufferRecognitionRequest?
    private var recognitionTask: SFSpeechRecognitionTask?
    private var mockTask: Task<Void, Never>?

    private let mockSamples: [String] = [
        "I felt really tired today, my motivation was low and stress was high.",
        "Today was actually great, I'm feeling pretty good about my progress.",
        "Stressed out from work, hard to focus on anything meaningful.",
        "Pretty steady day, nothing too good or too bad — just doing the work.",
        "Feeling super energetic this morning, ready to take on the day."
    ]

    init() {
        #if targetEnvironment(simulator)
        self.isSimulatorEnv = true
        self.useMockMode = true
        #else
        self.isSimulatorEnv = false
        self.useMockMode = false
        #endif

        // Prefer device locale only if its speech model is actually available + on-device capable.
        // Otherwise fall back to en-US, which is always supported.
        let preferred = Locale.current
        if let rec = SFSpeechRecognizer(locale: preferred),
           rec.isAvailable, rec.supportsOnDeviceRecognition {
            self.recognizer = rec
            self.locale = preferred
        } else {
            let fallback = Locale(identifier: "en-US")
            self.recognizer = SFSpeechRecognizer(locale: fallback)
            self.locale = fallback
        }
    }

    // MARK: - Authorization

    func requestAuthorization() async {
        state = .authorizing

        if useMockMode {
            // Skip real permission dance — mock doesn't need mic/speech access.
            state = .ready
            return
        }

        let speechStatus = await withCheckedContinuation { (cont: CheckedContinuation<SFSpeechRecognizerAuthorizationStatus, Never>) in
            SFSpeechRecognizer.requestAuthorization { status in
                cont.resume(returning: status)
            }
        }
        guard speechStatus == .authorized else {
            state = .denied(reason: "Speech recognition permission not granted.")
            return
        }

        let micGranted = await withCheckedContinuation { (cont: CheckedContinuation<Bool, Never>) in
            AVAudioApplication.requestRecordPermission { granted in
                cont.resume(returning: granted)
            }
        }
        guard micGranted else {
            state = .denied(reason: "Microphone permission not granted.")
            return
        }

        state = .ready
    }

    // MARK: - Recording

    func start() {
        if useMockMode {
            startMockRecording()
            return
        }

        guard let recognizer, recognizer.isAvailable else {
            state = .error("Speech recognizer is unavailable for this locale.")
            return
        }

        transcript = ""
        recognitionTask?.cancel()
        recognitionTask = nil

        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.record, mode: .measurement, options: .duckOthers)
            try session.setActive(true, options: .notifyOthersOnDeactivation)

            let request = SFSpeechAudioBufferRecognitionRequest()
            request.shouldReportPartialResults = true
            // Force on-device — works offline + no Apple server dependency,
            // which is what fails in the simulator and triggers error 300.
            request.requiresOnDeviceRecognition = recognizer.supportsOnDeviceRecognition
            if #available(iOS 16, *) {
                request.addsPunctuation = true
            }
            recognitionRequest = request

            let inputNode = audioEngine.inputNode
            let format = inputNode.outputFormat(forBus: 0)
            inputNode.removeTap(onBus: 0)
            inputNode.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
                self?.recognitionRequest?.append(buffer)
            }

            audioEngine.prepare()
            try audioEngine.start()

            recognitionTask = recognizer.recognitionTask(with: request) { [weak self] result, error in
                Task { @MainActor in
                    guard let self else { return }
                    if let error {
                        let ns = error as NSError
                        // Cancellation when we call stop() is normal — ignore it.
                        let isUserCancel = ns.domain == "kAFAssistantErrorDomain" && (ns.code == 203 || ns.code == 216 || ns.code == 1110)
                        if !isUserCancel {
                            self.state = .error("Speech error \(ns.code): \(ns.localizedDescription)")
                        }
                        self.cleanupAudio()
                        return
                    }
                    if let result {
                        self.transcript = result.bestTranscription.formattedString
                        if result.isFinal {
                            self.stop()
                        }
                    }
                }
            }

            state = .recording
        } catch {
            state = .error("Failed to start recording: \(error.localizedDescription)")
            cleanupAudio()
        }
    }

    func stop() {
        mockTask?.cancel()
        mockTask = nil
        cleanupAudio()
        if case .recording = state { state = .ready }
    }

    private func cleanupAudio() {
        if audioEngine.isRunning {
            audioEngine.stop()
            audioEngine.inputNode.removeTap(onBus: 0)
        }
        recognitionRequest?.endAudio()
        recognitionRequest = nil
        recognitionTask?.cancel()
        recognitionTask = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    // MARK: - Simulator demo mode

    private func startMockRecording() {
        transcript = ""
        state = .recording
        let script = mockSamples.randomElement() ?? mockSamples[0]

        mockTask = Task { @MainActor [weak self] in
            guard let self else { return }
            // Stream the transcript word-by-word so it looks like real STT.
            let words = script.split(separator: " ")
            for word in words {
                try? await Task.sleep(nanoseconds: 220_000_000)  // ~220 ms per word
                if Task.isCancelled { return }
                guard case .recording = self.state else { return }
                self.transcript += (self.transcript.isEmpty ? "" : " ") + word
            }
            // Finish naturally
            if case .recording = self.state {
                self.state = .ready
            }
        }
    }
}
