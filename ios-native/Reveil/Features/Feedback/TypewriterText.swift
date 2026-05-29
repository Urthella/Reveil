import SwiftUI

/// Renders `text` one character at a time, ChatGPT-style. Re-runs the
/// animation whenever `text` changes (via `.task(id:)`), so swapping the
/// current feedback for a regenerated one re-animates cleanly.
///
/// Apply `.font` / `.foregroundStyle` to TypewriterText from the outside —
/// SwiftUI propagates them into the underlying `Text`.
struct TypewriterText: View {
    let text: String
    var charactersPerSecond: Double = 55

    @State private var visible: String = ""

    var body: some View {
        Text(visible)
            .frame(maxWidth: .infinity, alignment: .leading)
            .task(id: text) {
                visible = ""
                guard !text.isEmpty else { return }
                let delayNs = UInt64(1_000_000_000 / charactersPerSecond)
                for char in text {
                    if Task.isCancelled { return }
                    visible.append(char)
                    try? await Task.sleep(nanoseconds: delayNs)
                }
            }
    }
}
