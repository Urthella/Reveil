# Android sesli kayıt + AI coach — TODO listesi

iOS tarafında zaten ses tanıma + sesli günlük log + AI coach var; aynı kapasiteyi
React Native (Android) tarafına da kazandırmak için sıralı görev planı. Toplam
tahmini süre: **6–8 saat**. Her phase bağımsız test edilebilir.

> Mevcut durum: `expo-av` zaten kurulu, `expo-speech` (TTS — okuma) FeedbackScreen'de
> aktif. Eksik olan tek şey **STT (speech-to-text) + intent çıkarımı**.

---

## Phase A — Ses kaydı altyapısı (1–1.5 saat)

- [ ] **A1.** `expo-av` `Audio.Recording` API'sini saran bir `useVoiceRecorder()` hook'u yaz
      (`mobile/src/hooks/useVoiceRecorder.ts`). Start/stop/getUri arayüzü; AAC-LC 16kHz mono.
- [ ] **A2.** `VoiceMicButton` bileşeni — basılı tut & bırak (push-to-talk). Basılıyken
      kırmızı pulse animasyonu + saniye sayacı. Bırakınca otomatik `stop()`.
- [ ] **A3.** Android `RECORD_AUDIO` izni: `app.json` → `expo.android.permissions`
      listesine ekle. İlk açılışta `Audio.requestPermissionsAsync()` çağır,
      reddedildiyse açıklayıcı modal göster.
- [ ] **A4.** Basit ses dalgası animasyonu (`metering` polling ile amplitude →
      `Animated.View` bar grafiği). Görsel feedback önemli.

## Phase B — Backend transcription endpoint'i (45 dk)

- [ ] **B1.** AI engine: `POST /transcribe` endpoint'i. Multipart upload, `.m4a` /
      `.opus` dosyası kabul eder. `fastapi.UploadFile`.
- [ ] **B2.** **Groq Whisper** entegrasyonu — `whisper-large-v3` modeli Groq'un
      ücretsiz tier'ında, gerçek zamanın ~200 katı hızda. Kullanım:
      ```python
      client = OpenAI(api_key=GROQ_API_KEY, base_url="https://api.groq.com/openai/v1")
      resp = client.audio.transcriptions.create(
          model="whisper-large-v3",
          file=(filename, audio_bytes),
          language="tr",  # veya auto-detect
      )
      ```
- [ ] **B3.** Fallback: Groq başarısızsa OpenAI Whisper. Hiçbiri yoksa 503
      döndür — sessiz fail'leme.
- [ ] **B4.** Backend proxy: `POST /ai/transcribe` (NestJS) — multipart akışı
      AI engine'e forward eder. `@Throttle({ ai: { limit: 20, ttl: 60_000 } })`.
- [ ] **B5.** Mobile: `transcribeService.transcribe(uri: string): Promise<{text, language}>`.

## Phase C — Intent çıkarımı (45 dk)

- [ ] **C1.** AI engine: `POST /parse-log` endpoint'i. Input: `{ transcript, habits: [...], locale }`.
      Output: `{ habitId, completed, moodScore?, notes? }` ya da `null` (eşleşme yok).
- [ ] **C2.** Few-shot prompt + system message:
      ```
      Sen Reveil'sın. Kullanıcının sesli kaydının metnini al ve hangi
      alışkanlığa karşılık geldiğini, tamamlandı mı / atlandı mı, mood (0-10),
      not olarak ne söylediğini JSON formatında çıkar.
      Eşleşen alışkanlık yoksa habitId: null.
      ```
- [ ] **C3.** Örnek girişler (TR + EN):
      - "Bugün 30 dakika koştum, harika hissediyorum" → koşu, completed=true, mood=9
      - "Sigarayı bugün de tutmaya çalıştım" → recovery habit, completed=true
      - "Bugün hiçbir şey yapamadım" → completed=false, mood=3
- [ ] **C4.** Groq llama-3.3-70b'yi kullan — JSON mode (`response_format`).
- [ ] **C5.** Rule-based fallback: basit keyword matching → en yakın habit title eşleşmesi.

## Phase D — VoiceLogScreen ekranı (1.5 saat)

- [ ] **D1.** Yeni ekran: `mobile/src/screens/VoiceLogScreen.tsx`. Tek sayfa:
      - Üstte: "Bugün ne yaptın?" başlığı + mood ikonu
      - Ortada: büyük `VoiceMicButton` (push-to-talk)
      - Altta: canlı transcript önizleme (kayıt sonrası)
- [ ] **D2.** Akış: kayıt biter → `transcribeService` çağır → transcript göster
      → `parseService.parseLog(transcript, habits)` → çıkan log'u kart olarak göster.
- [ ] **D3.** Onay kartı: `{habitTitle} • {mood emoji} • {notes}` + 2 buton: ✓ Kaydet / ✕ İptal.
- [ ] **D4.** Onay sonrası `trackingService.logCompletion(...)` çağır, success toast,
      ekranı kapat.
- [ ] **D5.** Bottom tab'a 5. sekme olarak eklemek yerine **floating action button (FAB)**
      olarak dashboard'a koy — daha az kalabalık. Veya HabitsScreen'in header'ında mic ikonu.

## Phase E — Sesli AI Coach (45 dk)

- [ ] **E1.** FeedbackScreen'e mic butonu: "AI'ya sor" 🎙️. Push-to-talk.
- [ ] **E2.** Akış: kayıt → transcribe → kullanıcı sorusunu prompt'a ekle
      (mevcut feedback prompt sonuna `Soru: {transcript}`).
- [ ] **E3.** AI cevabı geldiğinde **otomatik TTS başlat** — mevcut `Speech.speak()`
      zaten var. Kullanıcı el değdirmeden konuşma akışı: konuş → dinle → tekrar konuş.
- [ ] **E4.** Bitirme: kullanıcı "tamam" / "sağ ol" derse Speech.stop() ve modal kapanır.

## Phase F — İzinler + onboarding (30 dk)

- [ ] **F1.** `app.json`'a mikrofon izni: `"permissions": ["RECORD_AUDIO"]` + iOS
      `NSMicrophoneUsageDescription` ("Reveil günlüklerini sesli kaydetmen için").
- [ ] **F2.** Onboarding'e yeni slayt (opsiyonel): "🎤 Konuş, biz logsuna geçirelim".
- [ ] **F3.** İlk mic basışta rationale modal: "Mikrofon izni istiyoruz — kayıt
      sadece anlık olarak Groq'a gönderilir, dosya saklanmaz." → "İzin ver" / "Reddet".

## Phase G — Test + acceptance kriterleri

- [ ] **G1.** Manuel: "Bugün koştum 30 dakika" → Koşu habit'i otomatik tamamlandı olarak işaretleniyor.
- [ ] **G2.** Manuel: "Bugün berbat hissediyorum" → mood 2-3 olarak loglanıyor, breathing önerisi geliyor.
- [ ] **G3.** Manuel: "Bugün sigarayı tutmadım" → recovery habit'i kaydediliyor + crisis line görünür mü?
- [ ] **G4.** TR + EN otomatik dil algılaması (Whisper'ın `language: null` ile auto).
- [ ] **G5.** Offline davranış: kayıt yapılabilir ama transcribe başarısız olur → "tekrar dene" + manual fallback.
- [ ] **G6.** **EAS development build** ile test (Expo Go bazı native audio özelliklerini desteklemiyor).

## Riskler / bilinmezler

- **Whisper Türkçe doğruluğu**: günlük konuşmada özel isimler ("Reveil", "Koç" gibi)
  yanlış yazılabilir. Önlem: post-processing fuzzy match habit titles'a.
- **Latency**: Whisper ~1–2 sn + intent ~500ms = toplam 2–3 sn. Loading skeleton göster.
- **Arka plan gürültüsü**: özellikle dışarıda kayıt → Whisper bazı kısımları atlar.
  `expo-av` recording quality `HIGH` kullan.
- **Gizlilik**: ses dosyası AI engine'e gidiyor → Privacy Policy'ye not düş.
  Kayıt blob'unu sadece transcript çıkarıldıktan sonra **hemen** sil
  (geçici klasör temizliği).
- **Quota**: Groq Whisper 10k istek/gün — kullanıcı başına 50/gün soft cap koy.

## Önerilen sıralama (zaman kısıtlıysa)

1. **A + B** önce → "konuş & transcript çıksın" yeterli ilk demo.
2. **C** ekle → intent çıkarımı ile log otomasyonu, demo değeri yüksek.
3. **D** ekle → tam UX.
4. **E** son — AI coach loop, en parlak ama opsiyonel.

## Sunum hikâyesi

> "Android tarafına da iOS'tekiyle paralel sesli kayıt deneyimi getirdik.
> Konuştuğun cümleyi Groq Whisper saniyenin altında metne çeviriyor, sonra
> aynı Groq instance'ı Llama-3.3-70b ile intent'i çıkarıp hangi habit'i
> logladığını anlıyor. Üçüncü adım: çıkan AI feedback'i otomatik sesli
> okuyor — kullanıcı ellerini telefondan ayırmadan günlüğünü kapatıyor."
