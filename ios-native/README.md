<p align="center">
  <img src="docs/screenshots/icon.png" width="88" alt="Reveil app icon">
</p>

<h1 align="center">Reveil for iOS</h1>

<p align="center"><em>The AI habit coach that lives on your Lock Screen.</em></p>

<p align="center">
  <img src="https://img.shields.io/badge/Swift-5-F05138?logo=swift&logoColor=white" alt="Swift 5">
  <img src="https://img.shields.io/badge/iOS-26.5%2B-000000?logo=apple&logoColor=white" alt="iOS 26.5+">
  <img src="https://img.shields.io/badge/UI-SwiftUI-0A84FF?logo=swift&logoColor=white" alt="SwiftUI">
  <img src="https://img.shields.io/badge/HealthKit-integrated-FF2D55?logo=apple&logoColor=white" alt="HealthKit">
  <img src="https://img.shields.io/badge/Live%20Activities-Dynamic%20Island-5E5CE6?logo=apple&logoColor=white" alt="Live Activities">
  <img src="https://img.shields.io/badge/status-graduation%20project-8E8E93" alt="Status">
</p>

<p align="center">
  <img src="docs/screenshots/home.png" width="240" alt="Home">
  &nbsp;
  <img src="docs/screenshots/dashboard.png" width="240" alt="Dashboard">
  &nbsp;
  <img src="docs/screenshots/coach.png" width="240" alt="AI Coach">
</p>

## Overview

**Reveil** helps people build healthy habits and recover from unhealthy ones, pairing behavioral-science-informed tracking with adaptive, AI-generated coaching. This folder is the **native SwiftUI client** — a from-scratch, second client that talks to the *same* NestJS backend as the project's Expo app, **with zero backend changes**.

That is the whole point: an API-first backend made it possible to build a fully independent iOS client that reaches platform depth a cross-platform app structurally can't — Live Activities on the Lock Screen, HealthKit background delivery, an App Group–backed home-screen widget, and on-device Natural Language sentiment. Adaptive habit formation and recovery, rebuilt in pure SwiftUI and woven into iOS.

## Native by design

The native integrations are the reason this client exists. Everything below is real, wired-up code.

| Framework | What it powers | Key types |
| --- | --- | --- |
| **HealthKit** | Steps, sleep, weight/height plus Move/Exercise-ring energy and workouts feed the Dashboard health section, personalize the daily hydration target, and enrich the AI's context. Uses background delivery + health-records access. | `HealthStore` |
| **ActivityKit** | A Live Activity + Dynamic Island showing today's habit progress and streak on the Lock Screen. One activity per day, idempotent updates, auto-retires yesterday's. | `ReveilActivityController`, `ReveilDayAttributes` |
| **WidgetKit** | A home-screen **Today** widget with streak and per-habit rings, refreshed from an App Group snapshot the app writes after each Dashboard fetch. | `ReveilWidgets`, `SharedStore` |
| **Speech** | Hands-free **voice journaling** — live dictation straight into the daily log sheet. | `VoiceRecognizer`, `VoiceJournalSheet` |
| **Natural Language** | **On-device** sentiment scoring of journal entries — the text never leaves the phone. | `SentimentAnalyzer` |
| **Swift Charts** | Native mood-trend, weekly-bar and activity-flow charts on the Dashboard. | `MoodTrendChart`, `WeeklyBarChart`, `ActivityFlowChart` |
| **App Groups** | Zero-copy data bridge (`group.app.reveil.shared`) shared by the app, the widget and the Live Activity. | `SharedStore`, `DataBus` |

> AI coaching is generated **server-side** through the backend's provider chain (Claude → OpenAI → rule-based fallback); sentiment analysis runs **on-device** via Natural Language. The app is a lean REST client — `APIClient` (async/await, `Bearer` token + `x-user-id`) is the only networking surface.

## Screens

<table align="center">
  <tr>
    <td align="center"><img src="docs/screenshots/recovery.png" width="230" alt="Recovery"><br><b>Recovery</b><br><sub>Days-clean streaks + urge check-ins</sub></td>
    <td align="center"><img src="docs/screenshots/templates.png" width="230" alt="Templates"><br><b>Templates</b><br><sub>8 quick-start habits</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/create.png" width="230" alt="New habit"><br><b>New habit</b><br><sub>Category, frequency, weekly target</sub></td>
    <td align="center"><img src="docs/screenshots/profile.png" width="230" alt="Profile"><br><b>Profile</b><br><sub>Coach tone, mood-adaptive AI</sub></td>
  </tr>
</table>

## Features

- **Habits** — 8 quick-start templates, categories, weekly targets (1–7×/week), search, and a rich detail view.
- **Tracking** — a daily log sheet with mood (1–10) and notes; **voice journaling** via Speech with on-device Natural Language sentiment.
- **Recovery** — a dedicated trigger-journal flow and "days clean" streaks for addiction-recovery habits.
- **Streaks** — streak chips, history dots, and milestone celebration toasts (with confetti + haptics).
- **Dashboard** — Swift Charts (mood trend, weekly bar, activity flow), stat cards, an Apple Health section, and AI suggestions.
- **AI Coach** — personalized feedback with a typewriter reveal and a mood-adaptive tone selector (coach / gentle / firm / playful).
- **Onboarding** — an animated splash, an onboarding pager, and an in-app tour.
- **Details that matter** — bundled Lora + Raleway fonts, shimmer skeletons, XP/level toasts, TR/EN localization, and a considered dark theme.

## Architecture

The app is **MVVM SwiftUI** — one `View` + `ViewModel` per feature, a shared observable store layer (`AuthStore`, `LocaleStore`, `HealthStore`), and a single `APIClient` for the network. The interesting bit is the side channel: the app writes a `WidgetSnapshot` into an **App Group**, which both the WidgetKit extension and the ActivityKit Live Activity read — so the widget never has to make a network call.

```mermaid
flowchart LR
    subgraph App["Reveil app (SwiftUI)"]
        V["Feature Views"] --> VM["ViewModels"]
        VM --> API["APIClient"]
        HK["HealthKit → HealthStore"] --> VM
        VM --> SS["SharedStore<br/>(App Group)"]
    end
    API -->|"REST + JWT / x-user-id"| BE["NestJS backend"]
    BE --> AI["AI engine<br/>(Claude → OpenAI → rule)"]
    SS --> W["WidgetKit<br/>Today widget"]
    SS --> LA["ActivityKit<br/>Live Activity"]
```

### Project structure

```
ios-native/
├── Reveil/
│   ├── App/            # @main entry, RootView, MainTabView (5 tabs)
│   ├── Core/
│   │   ├── API/        # APIClient (async/await, JWT + x-user-id), APIError
│   │   ├── Activity/   # Live Activity controller + Dynamic Island attributes
│   │   ├── Auth/       # Mock auth store (Firebase-ready)
│   │   ├── Health/     # HealthStore — HealthKit reads (steps, sleep, rings…)
│   │   ├── Localization/ # LocaleStore (TR / EN)
│   │   ├── Models/     # Habit, HabitLog, Dashboard, Feedback (Codable)
│   │   ├── Shared/     # App Group snapshot bridge (SharedStore, DataBus)
│   │   ├── UX/         # Confetti, haptics, shimmer, XP toast, pressable scale
│   │   └── Voice/      # Speech dictation + on-device NL sentiment
│   ├── Design/         # Theme tokens (colors, fonts, spacing)
│   ├── Features/       # One folder per surface (View + ViewModel)
│   ├── Fonts/          # Bundled Lora + Raleway
│   └── Assets.xcassets/
└── ReveilWidgets/      # WidgetKit extension: Today widget + Live Activity UI
```

The backend and AI engine are shared with the rest of the project — see the [root README](../README.md) for setup.

## Getting started

**Prerequisites**
- macOS with **Xcode 26** (iOS 26.5 SDK).
- The Reveil **NestJS backend** running locally at `http://localhost:3000/api` — see the [root README](../README.md).
- A free Apple Developer account is enough (HealthKit and App Groups both provision for free); a **physical iPhone** for the full experience.

**Run it**
1. Start the backend from the repo root (see the [root README](../README.md)).
2. Open `ios-native/Reveil.xcodeproj`.
3. In **Signing & Capabilities**, select your team for **both** targets — `Reveil` and `ReveilWidgetsExtension` — and change the bundle-ID prefix to one you own.
4. Update the App Group: replace `group.app.reveil.shared` in both targets' entitlements **and** in `Core/Shared/SharedStore.swift` (App Groups are bound to your team).
5. **Networking** — the Simulator reaches `localhost:3000` as-is; for a real device set the LAN IP in `Core/API/APIClient.swift` to your Mac (`http://<your-mac-lan-ip>:3000/api`) and grant the **Local Network** prompt on first launch.
6. Build & run. On first launch: finish onboarding, grant HealthKit read access, then long-press the Home Screen to add the **Reveil Today** widget and mark a habit to see the Live Activity.

| Capability | Simulator | Device |
| --- | --- | --- |
| Live Activity / Dynamic Island | ✅ (iPhone Pro sims) | ✅ |
| HealthKit | ✅ (no real data) | ✅ real data |
| Home-screen widget | ✅ | ✅ |
| Voice journal (Speech) | ⚠️ limited mic | ✅ recommended |

> **Demo tip:** launch the app from the Home Screen rather than under Xcode's debugger — LLDB attachment costs real frame time, and animations/haptics read noticeably smoother detached.

## Localization & theming

Fully localized in **English and Turkish** through `LocaleStore` + the `L.t(_:tr:)` helper, switchable in-app. The UI ships a considered **dark theme** (`Theme.swift` design tokens, bundled Lora + Raleway type).

## Known limitations & roadmap

- Points at a **local dev backend** — there's no hosted environment yet.
- **Mock auth** for the MVP: sign-in sets an `x-user-id` the backend trusts; the Firebase iOS SDK path is stubbed in `AuthStore`.
- Some HealthKit metrics (Move/Exercise rings) read zero on iPhone-only accounts without an Apple Watch — the UI degrades gracefully.
- **Next:** real Firebase sign-in, push-updated Live Activities, and an offline cache.

## Related projects

| Component | Stack | Path |
| --- | --- | --- |
| Client (Expo) | React Native, TypeScript | [`../mobile/`](../mobile/) |
| Backend | NestJS, TypeORM | [`../backend/`](../backend/) |
| AI engine | FastAPI | [`../ai_engine/`](../ai_engine/) |

## Academic context

Built as the native iOS client for **Reveil**, a COMP4901 graduation project (Konya Food and Agriculture University).

- Halil Utku DEMİRTAŞ (222010020054)
- Furkan Can KARAFİL (222010020013)

Supervisor: Prof. Dr. Meltem Huri BATURAY KHAN.
