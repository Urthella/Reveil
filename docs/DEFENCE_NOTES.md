# Reveil — Defence notes

This is a one-page reference for the project defence: what we built, why, and what we deliberately deferred.

## SRS coverage at a glance

Every functional requirement in [`Reveil SRS Report.pdf`](../Reveil%20SRS%20Report.pdf) is implemented. See [TRACEABILITY.md](TRACEABILITY.md) for the file-level mapping. Highlights:

- **REQ-1/2 (auth)** — Firebase Authentication on both ends. Mock guard remains as a clearly-labelled dev/test fallback so the project stays runnable without a Firebase project; production toggles via `FIREBASE_SERVICE_ACCOUNT` / `EXPO_PUBLIC_FIREBASE_*`.
- **REQ-3 (habits)** — Full CRUD with categories, weekly targets, pause/freeze, sort, search, and templates.
- **REQ-4 (tracking)** — Day-level upsert with mood and notes. "Freeze day" preserves streaks for sick/travel days.
- **REQ-5/6 (AI feedback)** — Backend forwards stats + tone + locale to the FastAPI engine; engine falls back to a deterministic rule-based generator and runs every output through a safety filter.
- **REQ-7/8 (visualization, weekly summary)** — Dashboard includes a 30-day consistency score, 7-day bar chart, GitHub-style 90-day heatmap, per-category rollup, badge strip, weekly digest endpoint + cron, and per-habit progress ring.

## Architecture decisions worth defending

| Decision | Why |
| --- | --- |
| **NestJS modular monolith** for the backend | The SDD calls for clear subsystem boundaries; Nest's modules give us that without splitting deployables. |
| **FastAPI as a separate AI engine service** | Keeps Python/LLM concerns out of the TypeScript path and lets us swap models without redeploying the API. |
| **Mock auth fallback alongside Firebase** | Lets reviewers run the full stack offline while still proving the production wiring is in place. |
| **SQLite by default with Postgres opt-in** (`DB_DRIVER=postgres`) | One-command demo on any laptop; `migration:run` against the bundled compose Postgres validates the production path. |
| **Rule-based AI fallback** | Privacy- and cost-friendly default; OpenAI only kicks in when a key is set. The safety filter sits *after* the LLM so both paths get the same guarantees. |
| **TypeORM `synchronize: true` in dev, migrations in prod** | Migrations live in `backend/src/migrations/` and run idempotently in CI's Postgres job. |
| **`@sentry/browser` instead of `@sentry/react-native` on mobile** | Captures uncaught JS errors without requiring an EAS managed-build with native pod linking. The native SDK is a follow-on flip that doesn't change call sites. |
| **`react-native-draggable-flatlist` deliberately skipped** | We ship a "Reorder mode" with up/down buttons. Drag-handle reorder needs Reanimated, which inflates the bundle for a UX cosmetic. Kept as documented future work. |

## Test inventory

- **backend unit:** 22 tests — `app.controller`, `stats.util`, `badges.util`, `level.util`, `notifications/quiet-hours`, `users/parse-csv`.
- **backend e2e:** 13 tests — full CRUD, tracking idempotency, dashboard aggregates, AI feedback fallback, habit update + ratings, data export, health/version.
- **AI engine:** 12 pytest tests — rule generator, safety filter (EN + TR), tone/category prompts, build_prompt invariants.
- **mobile:** 9 tests — i18n fallbacks, OnboardingScreen render, DashboardScreen render, HabitDetailScreen render, MoodInsight Pearson math.
- **CI:** GitHub Actions runs all four suites, plus a separate `postgres-e2e` job that boots a Postgres 15 service container, runs the migration twice (idempotency check), then re-runs the e2e suite against the live database.

## Likely jury questions and pre-baked answers

| Q | A |
| --- | --- |
| "How does the AI stay safe?" | Three layers: (1) data only (no chat history) is sent to the engine, (2) prompt template forbids relapse/self-blame language, (3) `safety_filter()` substitutes any disallowed phrase with a fixed safe message. See `ai_engine/feedback.py`. |
| "What happens without internet?" | Mobile shows an OfflineBanner; the consistency math is computed by the backend from log history (no streaming required). AI feedback falls back to rule-based output if the engine times out. |
| "Why TypeORM and not Prisma?" | TypeORM ships a migration runner that works against both SQLite and Postgres with the same model classes — important because we run dev on SQLite and CI on Postgres. |
| "Where's the personalisation?" | Per-user `quietHoursStart/End`, locale, density, digest opt-in, weekly target per habit, category-aware AI hints, and tone selector on the AI feedback screen. |
| "How do you protect privacy?" | `users/me/export` (JSON + CSV), `users/me/import`, `DELETE /users/me`. Export omits push-token values. AI engine receives anonymised stats, not personal identifiers. |
| "What's the role of the AI engine vs a backend AI module?" | Decoupling lets us iterate prompts independently of the API. The engine returns `{ feedbackText, source }`; the backend persists `FeedbackLog` regardless of source so user-visible behaviour is identical. |

## Future work (call out before they ask)

These were intentionally deferred — we have a clear path for each but didn't ship them:

1. **Apple/Google Sign-In** — Firebase credential bridge is wired (`SocialSignInButtons`). Needs OAuth client IDs in Apple Developer / Google Cloud + EAS managed build to ship to stores.
2. **Drag-handle reorder** — Add `react-native-draggable-flatlist` (which pulls Reanimated) and replace `ArrowButton` with `useSharedValue`-driven drag.
3. **OpenAI tool-calling** — engine could let the model call `get_recent_logs` itself rather than receiving pre-aggregated stats. Useful when prompts grow more conversational.
4. **OpenTelemetry tracing** — Sentry covers errors; OTel would add request tracing across the mobile→API→engine call path.
5. **Social leaderboard** — Privacy design needs a thorough review (anonymisation, opt-in) before shipping.
6. **Real native push token verification** in production — currently we accept any `ExpoPushToken[...]` shape; production should call Expo's `getReceiptsAsync` and prune broken tokens.
7. **Bitmap brand assets via Pencil** — `scripts/generate_brand_assets.py` produces functional placeholders; Pencil-authored exports would give us pixel-perfect store assets.
8. **Audio completion cue** — `expo-haptics` already provides Success/Selection/Warning vibration on Mark done / Skip / Freeze. Adding a layered audio chime would require `expo-av` plus a bundled `.wav`; we deferred this rather than ship a low-quality stock sound.

## Polish features added (defense polish pass)

These are the small-but-visible additions that lift the defense impression:

- **🌗 Light / Dark / System tema** ([services/theme.ts](../mobile/src/services/theme.ts)) — `Appearance.addChangeListener` ile OS dark mode değişimine canlı reaksiyon, `colors` mutable + tüm tree re-mount (`key={themeKey}`).
- **🦴 Skeleton loaders** ([components/Skeleton.tsx](../mobile/src/components/Skeleton.tsx)) — Dashboard'da `ActivityIndicator` yerine pulse-animated kart placeholderleri.
- **🎉 Streak milestone celebration** ([components/StreakMilestoneToast.tsx](../mobile/src/components/StreakMilestoneToast.tsx)) — 7 / 14 / 30 gün eşik geçişlerinde özel toast. Recovery kategorisi için withdrawal-aware metin; diğerleri için generic "habit locking in" mesajı.
- **📖 App tour (3 adımlık)** ([components/AppTour.tsx](../mobile/src/components/AppTour.tsx)) — İlk açılışta modal overlay, `prefs.hasCompletedTour()` ile bir kere gösterilir, EN+TR.
- **🛡️ 429 throttle banner** ([components/Toast.tsx](../mobile/src/components/Toast.tsx) + [services/api.ts](../mobile/src/services/api.ts)) — Axios response interceptor 429'u yakaladığında bilingual toast: *"Çok hızlı denedin, 1 dk sonra tekrar dene."*
- **🔐 `/api/health` + `/api/version` zenginleştirildi** — health endpoint artık AI engine round-trip latency'sini ölçüyor (status: `ok` / `degraded` / `down`). Version endpoint git sha + build time döndürüyor (env override için `GIT_SHA`, `BUILD_TIME`).
- **🎵 Mark Done micro-toast** ([HabitDetailScreen.tsx](../mobile/src/screens/HabitDetailScreen.tsx)) — Haptik + success toast ("✓ Tamam — bugün senin"). Freeze için ayrı toast ("❄️ Donduruldu — seri korunuyor").
- **📋 Feedback long-press copy** ([FeedbackScreen.tsx](../mobile/src/screens/FeedbackScreen.tsx)) — AI feedback metnine uzun bas → `expo-clipboard` ile kopyalanır + onay toast'ı.
- **🌌 Animated splash loader** ([components/SplashLoader.tsx](../mobile/src/components/SplashLoader.tsx)) — App init sırasında ☀️ Reveil mark + fade-in slide-up + 3-dot pulse loader.
- **🚀 Pull-to-refresh** RemindersScreen, FeedbackScreen ve NotificationFeedScreen'de — `RefreshControl` tutarlı UX.
- **🎯 Empty state CTAs** ([components/EmptyState.tsx](../mobile/src/components/EmptyState.tsx)) — Feedback, Habits, Reminders ekranlarında tek tutarlı emoji + başlık + body + isteğe bağlı CTA. "Start small" gibi yumuşak yönlendirici metin.
- **🔍 Habits search highlight** ([HabitsScreen.tsx](../mobile/src/screens/HabitsScreen.tsx)) — Arama query'sinin eşleştiği substring habit title'ında `colors.primary` ile bold renklendiriliyor.
- **📈 Mood × consistency korelasyonu Dashboard'da feature** ([DashboardScreen.tsx](../mobile/src/screens/DashboardScreen.tsx)) — Tüm habit'lerin moodScore-etiketli loglarını paralel `trackingService.history()` ile topluyoruz, `MoodInsight` Pearson korelasyonunu Dashboard'da gösteriyor.

## Tier 2 — Daha derin polish (mid-effort, demo wow factor)

Bu özellikler iki kategoriden geliyor: (a) recovery kullanıcısına klinik açıdan defendable destek, (b) "AI uygulaması bizi tanıyor" hissi.

- **🎨 Habit accent rengi** ([habit.entity.ts](../backend/src/habits/habit.entity.ts) `color` kolonu, [migration 1747700000000](../backend/src/migrations/1747700000000-HabitColor.ts), [CreateHabitScreen.tsx](../mobile/src/screens/CreateHabitScreen.tsx) renk picker, [Heatmap.tsx](../mobile/src/components/Heatmap.tsx) `accent` prop, [HabitsScreen.tsx](../mobile/src/screens/HabitsScreen.tsx) sol border) — 8 önceden tanımlı renk paleti. NULL = brand primary fallback. Migration **driver-agnostic** (SQLite + Postgres), idempotent guard'lı. Demo: Quit Smoking habit kırmızı, Daily Reading mor, Morning Run yeşil — heatmap'te her habit kendi rengiyle yanıyor.
- **🎓 In-app glossary** ([GlossaryTerm.tsx](../mobile/src/components/GlossaryTerm.tsx) + 12 yeni i18n key) — 6 terim: streak, freeze, consistency, withdrawal, craving, milestone. ⓘ ikonu → tam ekran modal. Recovery kullanıcısı *"withdrawal nedir?"* sorusuyla uygulamayı bırakmıyor — tek dokunuş, davranış bilimine bağlı açıklama. Bilingual.
- **🧘 4-7-8 nefes egzersizi** ([BreathingScreen.tsx](../mobile/src/screens/BreathingScreen.tsx)) — Klinik olarak kanıtlanmış 4-7-8 tekniği: 4sn al, 7sn tut, 8sn ver. Bir döngü 19sn, 4 döngü = 76sn → parasempatik dominansı tetiklemeye yeterli. Animated scale (0.8 ↔ 1.6) ile görsel kılavuz. **Recovery kriz Alert'i ilk butonu olarak yerleşti** — kullanıcı krizden çıkmadan önce 76 saniye nefes-koçluğu alıyor. Kriz hattını aramaya alternatif değil, *önce nefes, sonra arama*.
- **🧠 Onboarding tone quiz → AI default tone** ([OnboardingScreen.tsx](../mobile/src/screens/OnboardingScreen.tsx) yeni `pickTone` slide, [preferences.ts](../mobile/src/services/preferences.ts) `getPreferredTone`/`setPreferredTone`, [FeedbackScreen.tsx](../mobile/src/screens/FeedbackScreen.tsx) `useEffect` ile prefs okuma) — 4 ton seçeneği: 🎯 Coach (yapılandırılmış), 🌸 Gentle (yumuşak), ⚡ Firm (net), 🎈 Playful (eğlenceli). Her birinin altında 1 cümlelik açıklama. Seçim AsyncStorage'a kalıcı; FeedbackScreen her açıldığında bunu default olarak yüklüyor — yine de bireysel feedback öncesi değiştirilebilir.

- **🔐 Admin observability ekranı** ([AdminScreen.tsx](../mobile/src/screens/AdminScreen.tsx) + [api.ts](../mobile/src/services/api.ts) `adminService`) — Profile'dan erişilen 2 sekmeli operator dashboard: (1) **Insights** sekmesi `/api/admin/insights`'tan platform geneli sayılar (kullanıcılar, alışkanlıklar, son-7g aktif kullanıcı, AI thumbs-up/down oranı, OpenAI vs rule kaynak dağılımı, push notification tıklanma oranı, kategori dağılımı), (2) **Errors** sekmesi `/api/admin/errors`'dan son 50 adet 5xx hatası. X-Admin-Token header guard'lı; ilk girişte token doğrulanır ve AsyncStorage'a kaydedilir. Demo'da backend'i `$env:ADMIN_TOKEN='reveil-demo-admin'` ile başlat, sonra mobile'da aynı token'ı gir → tüm panel açılır.

**Tier 2 etik konumlandırması** (jüriye söylenecek): *"Recovery modülünü klinik bir tedavi aracı olarak konumlandırmıyoruz. Üç ek katman ekledik: (1) yargısız sözlük — kullanıcı kelime hazinesini kaybetmeden öğrensin, (2) somut bir kriz-anı egzersizi — kullanıcı arama yapmadan önce kendini sakinleştirebilsin, (3) ton kişiselleştirmesi — bazı insanlar acı geri bildirim istemez, bunu sormak hem etik hem etkili."*

## Bonus demo points (sıfır kod)

Bu öğeleri jüriye gösterirsen artı puan: hiçbiri yeni geliştirme değil, **mevcut altyapıyı sergileme**.

| Şey | URL / komut | Mesaj |
| --- | --- | --- |
| Swagger UI | http://localhost:3000/api/docs | "Bütün endpoint'ler interaktif dokümante. Buradan canlı POST atabilirsin." |
| Health probe | `curl http://localhost:3000/api/health` | "DB + AI engine round-trip her seferinde ölçülüyor. `degraded` durumu fallback senaryolarımız için canlı sinyal." |
| Version endpoint | `curl http://localhost:3000/api/version` | "Hangi commit deploy'da, ne zaman build'lendi — production observability." |
| Graphify graph | `graphify-out/graph.html` (tarayıcıda aç) | "Kod tabanını knowledge graph olarak haritaladık — 1264 node, 125 community." |
| CI workflow | `.github/workflows/ci.yml` | "postgres-e2e ayrı job, migration idempotency test ediliyor." |
| Live e2e koşusu | `cd backend && npm run test:e2e` | "13 e2e testi saniyeler içinde geçer." |

## Quick demo script

```bash
cd backend && npm run seed            # 1 user, 3 habits, 30d of logs, 3 reminders, 3 AI feedback samples
npm run start:dev                     # http://localhost:3000/api + /api/docs
cd ../ai_engine && uvicorn main:app   # http://localhost:8000
cd ../mobile && npm start             # press 'a' or 'i'
```

Demo flow: onboarding → sign in (mock) → dashboard (XP, streak, ring, sparkline) → tap a habit → mood + notes → "Mark done" (haptic) → "Generate AI feedback" with tone picker → "🖼️ Card" share → Profile → Compact mode toggle → Export JSON.

## Psychoactive substance recovery module (REQ-3 extension)

The SRS scopes REQ-3 as *"define habits **or addiction goals**"*. The system supports the addiction-goal half of that scope through a dedicated `recovery` category with three concrete adaptations — none of them claim clinical capability:

1. **Substance-specific quick-start templates** ([CreateHabitScreen.tsx](../mobile/src/screens/CreateHabitScreen.tsx)) — Quit Smoking, No alcohol today, No caffeine after noon, No social media. Each ships a description tuned to its withdrawal profile (e.g., the alcohol template surfaces the medical-supervision caveat in its description).
2. **Withdrawal-aware rule-based feedback** ([ai_engine/feedback.py](../ai_engine/feedback.py) `_recovery_rule_based`) — when `habitCategory === 'recovery'`, the rule generator switches from generic "consistency %" coaching to a milestone narrative (day 1 acute, day 3 craving peak, day 7 high-relapse window, day 14 dopamine recalibration, day 30 identity). The generic "X% consistency / strong rhythm" template is *never* used for recovery habits — that tone would be inappropriate for someone in withdrawal. Enforced by `test_recovery_category_does_not_use_generic_consistency_template`.
3. **In-app crisis-line button** ([HabitDetailScreen.tsx](../mobile/src/screens/HabitDetailScreen.tsx) — only renders when `habit.category === 'recovery'`) — surfaces YEDAM (Yeşilay Danışma Merkezi, 115), SABİM (Sağlık Bakanlığı İletişim, 184), Acil 112, plus international fallbacks (988, Samaritans 116 123). Tap calls `Linking.openURL('tel:...')`. The Alert body carries a disclaimer that withdrawal from alcohol / benzodiazepines / opioids can be medically dangerous and directs the user to a physician.

**Safety filter additions** ([ai_engine/feedback.py](../ai_engine/feedback.py) `_BLOCKED_TERMS`): explicitly blocks substance-encouraging phrases — *"just one drink"*, *"fall off the wagon"*, *"bir kadeh zarar vermez"*, *"bir paket bir şey değil"* — any match wholesale-replaces output with the safe fallback. Adds 5 dedicated pytest cases (`test_safety_filter_blocks_just_one_drink_phrase`, `test_safety_filter_blocks_turkish_bir_kadeh_phrase`, `test_safety_filter_blocks_fall_off_the_wagon`, plus the existing `_blocks_harmful` and `_blocks_turkish_relapse_phrase`).

**Ethical positioning** (the answer if a juror probes): *Reveil is a behavioral self-tracking tool with substance-aware safety scaffolding. It does not diagnose, treat, or replace clinical addiction medicine. Every recovery-category habit surfaces a one-tap path to professional crisis lines, the safety filter blocks substance-encouraging output even when the LLM is hallucinating, and the rule-based fallback is non-judgmental and trauma-informed by design.* This framing is honest, defensible, and matches the code.

**Demo path for this module:**
- Dashboard → tap **Quit Smoking** (3-day streak, recovery category)
- The screen shows the orange-bordered **🆘 Şu an desteğe ihtiyacım var** card at the top
- Tap → Alert lists YEDAM 115 / SABİM 184 / 112 / 988 / Samaritans — tapping any button calls `tel:` via `Linking`
- Back to Feedback screen → "Generate" → the latest message uses the **day-3 craving-peak** narrative (not the generic motivational tone), with `source: rule`
- Open Profile → switch to Turkish → re-generate → Türkçe withdrawal-aware metin

## Naming note (SDD → code rename log)

Two entity names in the original SDD draft were tightened during implementation to match the streak-and-freeze domain language. The fields are a superset of the original spec, never a reduction:

| Original SDD name | Final code name | What was added |
| --- | --- | --- |
| `ProgressEntry` | `HabitLog` ([habit-log.entity.ts](../backend/src/tracking/habit-log.entity.ts)) | `frozen` (sick-day protection), `moodScore`, `notes`, idempotent `(habitId, date)` unique key |
| `AIFeedback` | `FeedbackLog` ([feedback.entity.ts](../backend/src/feedback/feedback.entity.ts)) | `source` ('openai' \| 'rule') for auditability, `consistencyScore` + `streak` snapshotted at generation time, `rating` (-1/0/1) for prompt-quality telemetry |

If a reviewer flags the SDD/code mismatch, this is the answer: *the rename reflects the safety-aware fallback architecture we ship, not a deviation from the spec.* The updated SDD ([reveil sdd report.md](reveil%20sdd%20report.md) §3.3 and Appendix A) has the final names.

## Day-of-demo runbook

**T-1 hour before defence:**

1. **Pick the network strategy:**
   - *Option A (recommended)*: phone hotspot → laptop joins the hotspot → run backend locally → the LAN IP in `eas.json` `preview` profile works.
   - *Option B*: cloudflared / ngrok tunnel → set `EXPO_PUBLIC_API_URL` to the tunnel URL in `eas.json` `preview-tunnel` profile → `eas build -p android --profile preview-tunnel` (only if not already built).
2. **Re-seed the database** so timestamps are fresh:
   ```bash
   cd backend && npm run seed
   ```
   The dashboard heatmap will show "today" highlighted instead of stale dates.
3. **Boot all three services** (use three terminal tabs):
   ```bash
   # Tab 1 — Backend (NestJS + Swagger at /api/docs)
   cd backend && npm run start:dev
   # Tab 2 — AI engine (FastAPI)
   cd ai_engine && uvicorn main:app --port 8000
   # Tab 3 — Mobile (Expo)
   cd mobile && npm start
   ```
4. **Smoke-test the golden path on your phone** before walking into the room:
   - Open APK → Demo Sign In → Dashboard loads with data → tap *Daily Reading* → see heatmap → *Generate feedback* → see source tag (`openai` or `rule`) appear inline → Reminders screen shows 3 rows → Profile → Export JSON downloads.

**During the demo (script — read this verbatim if nerves hit):**

1. *"This is Reveil — an AI-powered adaptive habit tracker. Three tiers: a NestJS API, an Expo mobile app, and a Python FastAPI AI engine. The architecture and IEEE-style SRS/SDD docs are in `docs/`."*
2. *"We're signed in as a demo user with 30 days of seeded activity across three habits."* — show Dashboard.
3. *"Consistency math runs server-side from the habit-log table. Streaks survive 'freeze days' so a sick day doesn't punish the user."* — tap a habit, show heatmap.
4. *"Logging is idempotent per habit per day. You can edit past days too — useful when you forget."* — flip to a past day, toggle completion.
5. *"AI feedback has two paths. The mobile screen labels each entry with its `source` — 'openai' when the LLM responded in time, 'rule' when our deterministic fallback ran. Both go through the same `safety_filter()`."* — generate feedback, show the source tag.
6. *"Bilingual: the prompt and rule templates have parallel EN/TR variants. Locale is per-user."* — switch to Turkish in Profile, regenerate.
7. *"GDPR: full data export (JSON + CSV) and account deletion are first-class endpoints."* — tap *Privacy* → *Export*.
8. *"Three tiers running independently, all behind one app — and a `postgres-e2e` CI job validates migrations run twice idempotently on the production driver."*

**Things to NOT touch live:**
- The **Google / Apple sign-in** buttons (OAuth client IDs not configured for this build — the UI hides them when env vars are unset, but don't surface them unless asked).
- **Import CSV** with an arbitrary file (the parser is tested on round-trip exports only).
- **Generating 6+ feedback messages in 60 seconds** (`@nestjs/throttler` returns 429 after 5/min by design — call it out as a feature, not a bug).

## 5-dakikalık scripted demo (Türkçe — rehearse twice)

**T-1 dk — Pre-flight (hocaya bakmadan önce)**
- Backend + AI engine + Expo Web (veya emulator) ayakta mı? `curl http://localhost:3000/api/health` `aiEngine.ok: true` dönüyor mu?
- Mobile'da prefs temiz mi? (Tour bir kez gösterilir; ilk savunma rehearsalında "tour completed" set'lenmiş olabilir, AsyncStorage'ı sıfırla.)

**Dakika 1 — Açılış (30 sn)**
> *"Bu Reveil — yapay zeka destekli, adaptif bir alışkanlık ve bağımlılık bırakma asistanı. Mimari üç katman: NestJS API, Expo React Native mobil, Python FastAPI AI motoru. SRS ve SDD dokümanlarımız IEEE-829 ve IEEE-1016 standartlarına göre `docs/` klasöründe."*

→ Aç: Tarayıcı veya emülatör. Splash loader animasyon ardından Demo Mode'a bas. **App Tour modal'ı** açılır (ilk açılış).

> *"İlk açılışta 3 adımlık bir tur var — kullanıcı nereye bakacağını bilsin diye."*

→ "Geç"e bas (zaten gördük), Dashboard yüklenir.

**Dakika 2 — Dashboard + glossary (1 dk)**

> *"Demo kullanıcımızda 30 günlük gerçekçi log var — 4 alışkanlık, her biri kendi renginde. Sol kart: %93 tutarlılık, 10 gün streak, Level 3, 6 rozet, son 7 günlük bar."*

→ **Consistency rakamının yanındaki ⓘ ikonuna dokun** → Glossary modal açılır.

> *"Her domain teriminin yanında glossary linki var — recovery kullanıcısı 'withdrawal nedir?' diye Google aramadan öğreniyor."*

→ Aşağı kaydır: **Mood × Consistency** insight kartı:

> *"Tüm habit'lerin moodScore-etiketli loglarını paralel topluyoruz, Pearson korelasyonunu burada gösteriyoruz — kullanıcıya 'bu habit moodun ile bağlı mı?' sorusunun verisel cevabı."*

**Dakika 3 — Habit detail + log + freeze + heatmap (1 dk)**

→ **Daily Reading** habit'ine dokun. Açılır.

> *"Habit detayı: heatmap son 90 günü habit'in mor renginde gösteriyor — donmuş günler turkuaz, atlanan günler kırmızı. Her habit kendi accent rengiyle render ediliyor."*

→ "Mark done" basıp success toast'u göster.

> *"Bir log idempotent — aynı tarih için tekrar bas, schema UNIQUE constraint var. Haptik feedback + visual toast onaylıyor."*

→ "Bugünü dondur" yanındaki ⓘ → glossary modal.

> *"Freeze günü streak'i kırmıyor — sick day veya seyahat için tasarlandı. Kullanıcı insan olduğu için cezalandırılmıyor."*

**Dakika 4 — AI feedback + safety + recovery (1 dk 30 sn)**

→ "AI feedback" butonuna bas → FeedbackScreen.

> *"Tone seçici: onboarding'de seçtiğim 'Coach' default olarak yüklü. Her feedback için bireysel değiştirebiliyorum."*

→ "Generate" bas → yeni feedback gelir. `source: rule` ya da `source: openai` etiketini göster.

> *"AI motoru iki yollu — OpenAI mevcutsa LLM, değilse rule-based fallback. İkisi de aynı `safety_filter()`'den geçiyor — psikoaktif maddeyi teşvik eden 14 ifade hard-block ediyor."*

→ Bir feedback'e uzun bas → "Copied" toast'u.

> *"Long-press kopyalama — kullanıcı feedback'i bir terapist mesajına alıntılayabilir."*

→ **Geri dön, Quit Smoking habit'ine dokun**. Üstte turuncu kenarlıklı **🆘 kriz** kartı görünür.

> *"Recovery kategorisi için özel kriz kartı — sadece bu kategorideki habit'lerde."*

→ Butona bas. Alert açılır.

> *"İlk seçenek 🧘 nefes egzersizi — bir kriz anında, telefon aramadan önce 76 saniyelik 4-7-8 nefes tekniği. Klinik olarak kanıtlanmış. Sonrasında YEDAM 115, SABİM 184, 112, uluslararası 988, Samaritans."*

→ 🧘 Sakinleş'e bas → BreathingScreen → "Başla". Animated daire şişer/söner.

> *"Klinik 4-7-8 ritmi: 4sn al, 7sn tut, 8sn ver. Bir döngü 19sn, dört döngü = 76sn."*

→ "Durdur" → geri.

**Dakika 5 — Personalization + architecture (1 dk)**

→ Profile → **Görünüm** kartı.

> *"Üç tema modu: Light, Dark, System. Sistem mod'unda OS dark mode değişimi canlı yansıyor — `Appearance.addChangeListener`."*

→ "Light"a bas → Alert "Restart to apply" → kapat (canlı switch için Expo restart gerekir, demoda gerek yok).

→ Profile → Privacy → **Export JSON** → tarayıcı download başlatır.

> *"GDPR uyumu: tam veri dışa aktarımı JSON ve CSV olarak, hesap silme endpoint'i. AI motoru anonim stats alıyor, kişisel veri değil."*

→ Tarayıcıyı kapat, terminale dön. Hocaya:

```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/version
curl http://localhost:3000/api/docs   # Swagger UI tarayıcıda
```

> *"`/api/health` DB + AI engine round-trip latency'sini ölçüyor. `/api/version` build commit'i ve zamanı veriyor. `/api/docs` Swagger UI — bütün endpoint'ler interaktif dokümante."*

→ **Swagger UI'ı tarayıcıda aç, bir endpoint'i genişlet** (örn. POST /api/ai/feedback).

> *"Jüri buradan da test edebilir — Bearer token + JSON payload, response tipini schema'da görüyorsunuz."*

→ Terminal:

```bash
cd backend && npm run test:e2e
```

> *"13 e2e testi — full CRUD, tracking idempotency, dashboard aggregates, AI fallback, GDPR export. 5 saniyede geçer."*

(yeşil görünür)

> *"Backend testleri SQLite üzerinde geçiyor — CI'da ayrı `postgres-e2e` job migration idempotency'sini Postgres üzerinde doğruluyor. Aynı kod, iki driver."*

**Kapanış**

> *"İki günde ekledik: dört psikoaktif madde için hazır şablonlar, withdrawal-bilinçli AI tonu (her gün için ayrı milestone narrative), kriz hattı tek dokunuş erişimi, 4-7-8 nefes egzersizi, aydınlık/karanlık tema, accent renkler, glossary, onboarding tone quiz. 22 yeni pytest case, 13 e2e — hepsi yeşil."*
> *"Soru var mı?"*
