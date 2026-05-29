import ActivityKit
import WidgetKit
import SwiftUI

// MARK: - Local palette
// The widget extension can't import the app's `Theme.swift` without adding
// it to this target too, and we want the bundle self-contained. These few
// literals match `Theme.swift` and are the only colors the activity needs.
private let brand      = Color(red: 0x6C/255, green: 0x63/255, blue: 0xFF/255)
private let surface    = Color(red: 0x1A/255, green: 0x1A/255, blue: 0x22/255)
private let border     = Color(red: 0x2A/255, green: 0x2A/255, blue: 0x36/255)
private let textMuted  = Color(red: 0x7A/255, green: 0x7A/255, blue: 0x8C/255)

// Tiny bilingual helper mirroring the app's `L.t` — we can't reach the
// LocaleStore from inside the extension, but ContentState carries `localeCode`.
private func t(_ tr: Bool, _ en: String, _ trText: String) -> String {
    tr ? trText : en
}

// MARK: - Live Activity widget

struct ReveilLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: ReveilDayAttributes.self) { context in
            LockScreenView(state: context.state)
                .activityBackgroundTint(surface)
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    HStack(spacing: 6) {
                        Text("☀️").font(.title3)
                        Text("Reveil")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.white)
                    }
                }
                DynamicIslandExpandedRegion(.trailing) {
                    HStack(spacing: 4) {
                        Image(systemName: "flame.fill")
                            .foregroundStyle(.orange)
                        Text("\(context.state.streak)")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.white)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 6) {
                        ProgressView(value: context.state.progress)
                            .tint(brand)
                        let tr = context.state.localeCode == "tr"
                        Text(
                            t(tr,
                              "\(context.state.completed) of \(context.state.total) habits today",
                              "Bugün \(context.state.total) alışkanlıktan \(context.state.completed) tamam")
                        )
                            .font(.caption2)
                            .foregroundStyle(textMuted)
                    }
                }
            } compactLeading: {
                Text("☀️")
            } compactTrailing: {
                Text("\(context.state.completed)/\(context.state.total)")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(brand)
            } minimal: {
                ZStack {
                    Circle()
                        .stroke(brand.opacity(0.25), lineWidth: 2)
                    Circle()
                        .trim(from: 0, to: context.state.progress)
                        .stroke(brand, style: StrokeStyle(lineWidth: 2, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                }
            }
            .keylineTint(brand)
            .widgetURL(URL(string: "reveil://today"))
        }
    }
}

// MARK: - Lock screen banner

private struct LockScreenView: View {
    let state: ReveilDayAttributes.ContentState

    private var tr: Bool { state.localeCode == "tr" }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            // Header
            HStack {
                HStack(spacing: 6) {
                    Text("☀️").font(.title3)
                    Text("Reveil")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.white)
                }
                Spacer()
                HStack(spacing: 4) {
                    Image(systemName: "flame.fill").foregroundStyle(.orange)
                    Text(t(tr, "\(state.streak)d", "\(state.streak)g"))
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.white)
                }
            }

            // Title + progress
            HStack(alignment: .firstTextBaseline) {
                Text("\(state.completed)")
                    .font(.system(size: 38, weight: .bold))
                    .foregroundStyle(brand)
                Text(t(tr,
                       "of \(state.total) habits today",
                       "/ \(state.total) bugün"))
                    .font(.subheadline)
                    .foregroundStyle(.white.opacity(0.85))
            }

            ProgressView(value: state.progress)
                .tint(brand)

            // Footer: last habit or "all done!" celebration
            if state.isAllDone {
                Label(
                    t(tr, "Day complete — great work.", "Gün tamam — harikasın."),
                    systemImage: "checkmark.seal.fill"
                )
                .font(.caption.weight(.semibold))
                .foregroundStyle(.green)
            } else if let last = state.lastHabitTitle, !last.isEmpty {
                HStack(spacing: 6) {
                    if let e = state.lastHabitEmoji {
                        Text(e)
                    }
                    Text(t(tr, "Just logged: \(last)", "Az önce: \(last)"))
                        .font(.caption)
                        .foregroundStyle(textMuted)
                    Spacer()
                }
            } else {
                Text(t(tr,
                       "Tap to open Reveil and log your next habit.",
                       "Sıradaki alışkanlığını kaydetmek için Reveil'ı aç."))
                    .font(.caption)
                    .foregroundStyle(textMuted)
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
    }
}

// MARK: - Preview

extension ReveilDayAttributes {
    fileprivate static var preview: ReveilDayAttributes {
        ReveilDayAttributes(startedAt: Date())
    }
}

extension ReveilDayAttributes.ContentState {
    fileprivate static var midDay: Self {
        .init(completed: 2, total: 5, streak: 7,
              lastHabitTitle: "Read 10 pages", lastHabitEmoji: "📖",
              localeCode: "en")
    }
    fileprivate static var allDone: Self {
        .init(completed: 5, total: 5, streak: 12,
              lastHabitTitle: "5 min breathing", lastHabitEmoji: "🧘",
              localeCode: "tr")
    }
}

#Preview("Lock Screen", as: .content, using: ReveilDayAttributes.preview) {
    ReveilLiveActivity()
} contentStates: {
    ReveilDayAttributes.ContentState.midDay
    ReveilDayAttributes.ContentState.allDone
}
