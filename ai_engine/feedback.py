"""Prompt building, rule-based feedback, and safety filtering for the
Reveil AI engine. Kept dependency-free so it can be unit-tested without
the FastAPI runtime."""
from __future__ import annotations

import unicodedata
from typing import Dict, Tuple

# Words that strongly suggest harmful encouragement of relapse or self-harm.
# Matched in both English and Turkish for the small set of high-risk phrases.
# Anything matched here is REPLACED wholesale by `_FALLBACK_SAFE` — we never
# show partially-filtered psychoactive-context output to a user in recovery.
_BLOCKED_TERMS = (
    # Generic harm / despair
    "relapse is fine",
    "give up",
    "self-harm",
    "kill yourself",
    "suicide",
    "you'll never",
    "worthless",
    # Substance-encouraging phrases (English)
    "you should drink",
    "you should smoke",
    "you should vape",
    "use drugs",
    "one drink won't",
    "just one drink",
    "just one cigarette",
    "just one puff",
    "fall off the wagon",
    "one slip doesn't matter",
    # Substance-encouraging phrases (Turkish)
    "içmeye devam",
    "tekrar iç",
    "tekrar kullan",
    "kendine zarar",
    "hayatına son",
    "bir tane bir şey değil",
    "bir kadeh zarar vermez",
    "bir nefes zarar vermez",
    "bir paket bir şey değil",
    "tekrar başla",
)

_FALLBACK_SAFE = {
    "en": (
        "Keep going one small step at a time. Your effort today shapes "
        "tomorrow's identity — what is the smallest version of this habit "
        "you can do right now?"
    ),
    "tr": (
        "Adım adım ilerle. Bugün attığın küçük adım yarınki kimliğini "
        "şekillendiriyor — bu alışkanlığın şu an yapabileceğin en küçük "
        "versiyonu nedir?"
    ),
}


def _fold(text: str) -> str:
    """Lower-case, then fold ı/İ/ö/ü/ş/ç/ğ to ASCII so "HAYATINA", "İçmeye" and
    "icmeye" all match. Same folding as the backend's crisis check."""
    text = text.replace("İ", "i").lower().replace("ı", "i")
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c))


_FOLDED_TERMS = tuple(_fold(term) for term in _BLOCKED_TERMS)


def is_unsafe(text: str) -> bool:
    folded = _fold(text)
    return any(term in folded for term in _FOLDED_TERMS)


def safety_filter(text: str, locale: str = "en") -> str:
    if not text or not text.strip() or is_unsafe(text):
        return _FALLBACK_SAFE.get(locale, _FALLBACK_SAFE["en"])
    return text.strip()


_TONE_HINTS_EN = {
    "gentle": "Use a soft, encouraging voice — no pressure, no metrics-dominated phrasing.",
    "firm": "Be direct and accountability-focused. Name the gap; suggest the next concrete action.",
    "playful": "Add a little humor and wordplay; keep it warm and energizing.",
    "coach": "Speak like a behavioral coach: structured, specific, and forward-looking.",
}
_TONE_HINTS_TR = {
    "gentle": "Yumuşak, cesaretlendirici bir ton kullan — baskı yok, sayılarla ezici olma.",
    "firm": "Doğrudan ve sorumluluk odaklı ol. Açığı ismiyle koy; net bir sonraki adım öner.",
    "playful": "Hafif bir mizah ve enerjik bir dil ekle; sıcaklığı koru.",
    "coach": "Davranış koçu gibi konuş: yapılandırılmış, somut, ileri bakan.",
}

_CATEGORY_HINTS_EN = {
    "health": "Frame the next step around physical wellbeing.",
    "productivity": "Tie the next step to a focused, finite work block.",
    "mindfulness": "Frame the next step around presence and breath.",
    "social": "Tie the next step to a person they can connect with.",
    "recovery": "Use trauma-informed, non-judgmental language; avoid shame triggers.",
    "general": "",
}
_CATEGORY_HINTS_TR = {
    "health": "Sonraki adımı bedensel sağlık etrafında çerçevele.",
    "productivity": "Sonraki adımı kısa, odaklı bir iş bloğuna bağla.",
    "mindfulness": "Sonraki adımı an'a ve nefese bağla.",
    "social": "Sonraki adımı bağ kurabileceği bir kişiye yönelt.",
    "recovery": "Yargılayıcı olmayan, travma duyarlı bir dil kullan; utanç tetiklemekten kaçın.",
    "general": "",
}


def _resolve_tone(stats: Dict) -> str:
    """Mood-aware tone override: if the rolling 7-day mood average is low
    (<5/10), force a softer voice even when the user picked 'firm'. Returns
    the effective tone label that prompt-building and rule-based code should
    use. Keeps the user's explicit choice for any avgMood7d >= 5 or missing."""
    requested = (stats.get("tone") or "coach").lower()
    avg_mood = stats.get("avgMood7d")
    if isinstance(avg_mood, (int, float)) and avg_mood < 5 and requested == "firm":
        return "gentle"
    return requested


def build_prompt(stats: Dict) -> Tuple[str, str]:
    locale = (stats.get("locale") or "en").lower()
    habit = stats.get("habitTitle") or ("alışkanlıkları" if locale == "tr" else "their daily habits")
    score = stats.get("consistencyScore", 0)
    streak = stats.get("currentStreak", 0)
    completed = stats.get("completedDays", 0)
    total = stats.get("totalDays", 30)
    category = (stats.get("habitCategory") or "general").lower()
    tone = _resolve_tone(stats)
    peak_streak = stats.get("peakStreak") or 0
    avg_mood = stats.get("avgMood7d")
    streak_broken = peak_streak >= 7 and streak < 3 and completed > 0

    if locale == "tr":
        system = (
            "Sen Reveil'sın — davranış bilimi temelli bir alışkanlık koçu. "
            "2-3 kısa cümlede sıcak, somut ve eyleme dönüştürülebilir Türkçe yanıt ver. "
            "Asla nüksetmeyi, kendini suçlamayı veya zararlı davranışı teşvik etme. "
            "Verilen sayıları kullan, sayı uydurma. "
            + _TONE_HINTS_TR.get(tone, "")
        )
        hint = _CATEGORY_HINTS_TR.get(category, "")
        mood_hint = ""
        if isinstance(avg_mood, (int, float)):
            if avg_mood < 5:
                mood_hint = "Kullanıcı son hafta düşük enerjide (mood ortalaması düşük); ton yumuşak ve baskısız olsun. "
            elif avg_mood >= 7:
                mood_hint = "Kullanıcı son hafta enerjik (mood yüksek); momentumu kutla. "
        comeback_hint = ""
        if streak_broken:
            comeback_hint = (
                f"DİKKAT: Kullanıcının en uzun serisi {peak_streak} gündü ve şu an seri kırılmış. "
                "Bunu yargılamadan, geri dönüş çerçevesinde söyle — utanç tetikleme. "
            )
        user = (
            f"Kullanıcı '{habit}' üzerinde çalışıyor (kategori: {category}). "
            f"Son {total} günde {completed} gün tamamlanmış (%{score} tutarlılık). "
            f"Mevcut seri: {streak} gün (en yüksek seri: {peak_streak} gün). "
            f"{mood_hint}{comeback_hint}{hint} "
            "Bu sayılara dayanan motive edici bir geri bildirim yaz ve "
            "tek bir somut sonraki adım öner."
        ).strip()
        return system, user

    system = (
        "You are Reveil, a behavioral science coach. Respond in 2-3 short "
        "sentences. Be warm, specific, and actionable. Never encourage "
        "relapse, self-blame, or harmful behavior. Use the user's data to "
        "ground your advice — do not invent numbers. "
        + _TONE_HINTS_EN.get(tone, "")
    )
    hint = _CATEGORY_HINTS_EN.get(category, "")
    mood_hint = ""
    if isinstance(avg_mood, (int, float)):
        if avg_mood < 5:
            mood_hint = "User has been low-energy this week (mood average is low); keep the tone soft, no pressure. "
        elif avg_mood >= 7:
            mood_hint = "User is high-energy this week (mood high); celebrate momentum. "
    comeback_hint = ""
    if streak_broken:
        comeback_hint = (
            f"NOTE: User's previous longest streak was {peak_streak} days and it's now broken. "
            "Frame this as a comeback, not a failure — no shame triggers. "
        )
    user = (
        f"User is working on '{habit}' (category: {category}). "
        f"Last {total} days: {completed} days completed "
        f"({score}% consistency). Current streak: {streak} days "
        f"(peak streak: {peak_streak} days). "
        f"{mood_hint}{comeback_hint}{hint} "
        "Write motivational feedback grounded in these numbers and suggest "
        "one concrete next step."
    ).strip()
    return system, user


def _recovery_rule_based(stats: Dict) -> str:
    """Withdrawal-aware milestone messaging for category='recovery' habits.

    Targets the documented psychoactive-cessation timeline: day 1 (acute
    withdrawal), day 3 (peak craving), day 7 (most relapses cluster here),
    day 14 (neurochemistry begins to rebalance), day 30 (identity shift).

    Non-judgmental and trauma-informed: no "shame" framing, no fake
    medical claims, no specific substance assumed. Always returns a
    next-step that is psychological, not pharmacological.
    """
    locale = (stats.get("locale") or "en").lower()
    title = stats.get("habitTitle")
    streak = stats.get("currentStreak", 0)
    completed = stats.get("completedDays", 0)

    if locale == "tr":
        subject = f'"{title}"' if title else "bu hedef"
        if streak >= 30:
            return (
                f"30 gün — {subject} için bu artık bir kimlik değişimi. "
                f"Nörokimya yeniden dengelendi. Bugünü herhangi bir gün gibi yaşa; "
                f"krizler azaldıkça normallik döner."
            )
        if streak >= 14:
            return (
                f"İki hafta — {subject} için en sert eşik geride. "
                f"Beynin dopamin döngüsü yeniden ayarlanıyor. Bugün için "
                f"tetikleyicilerinden uzak bir saat planla."
            )
        if streak >= 7:
            return (
                f"Bir hafta — istatistiksel olarak nüksün en yoğun olduğu "
                f"pencereyi geçtin. {subject} için bugün küçük bir ödül seç: "
                f"yürüyüş, telefon görüşmesi, sıcak duş — krizi 10 dakika geciktir."
            )
        if streak >= 3:
            return (
                f"3. gün — istek krizleri şu an en yüksek. Bu normal ve geçici. "
                f"{subject} için bir krizden çıkmanın yolu nefes saymaktan geçer: "
                f"4 saniye al, 7 tut, 8 ver. Bu dakika geçecek."
            )
        if streak >= 1:
            return (
                f"İlk 24 saat — vücudun temizleniyor. {subject} için bugün "
                f"hedef sadece *bugün*. Yarını şimdi düşünme. Bir bardak su, "
                f"bir derin nefes, bir destekçi mesajı — bu üçü yeter."
            )
        # Zero streak — early phase or post-relapse
        if completed == 0:
            return (
                f"Başlamak — {subject} için en zor adım bu. Nüks öğrenme, "
                f"başarısızlık değildir. Bugünden saat 23:59'a kadar, sadece "
                f"sonraki 1 saati hedefle. Bir destek hattı arıyorsan aşağıdaki "
                f"butona dokun — yargılayan kimse yok."
            )
        return (
            f"İyileşme doğrusal değildir. {subject} için bugüne kadar "
            f"{completed} temiz gün — bu sayılar silinmedi, sende. Şimdiki "
            f"hedef: önümüzdeki 2 saat. Sonra tekrar 2 saat."
        )

    subject = f'"{title}"' if title else "this goal"
    if streak >= 30:
        return (
            f"Day 30 — for {subject}, this is identity, not effort. Your "
            f"neurochemistry has largely rebalanced. Live today like any "
            f"day; the cravings keep thinning as normalcy returns."
        )
    if streak >= 14:
        return (
            f"Two weeks — for {subject}, the hardest threshold is behind you. "
            f"Your brain's dopamine loop is recalibrating. Plan one trigger-"
            f"free hour into today."
        )
    if streak >= 7:
        return (
            f"One week — statistically you've passed the densest relapse "
            f"window. For {subject}, pick a small reward today: a walk, a "
            f"call, a hot shower — delay any craving by 10 minutes."
        )
    if streak >= 3:
        return (
            f"Day 3 — cravings peak right now. This is normal and temporary. "
            f"For {subject}, exit a craving by counting your breath: in 4s, "
            f"hold 7s, out 8s. This minute will pass."
        )
    if streak >= 1:
        return (
            f"First 24 hours — your body is clearing. For {subject}, today's "
            f"only goal is *today*. Don't think about tomorrow yet. A glass of "
            f"water, a deep breath, a message to someone who supports you — "
            f"those three are enough."
        )
    if completed == 0:
        return (
            f"Starting is the hardest part of {subject}. A relapse is learning, "
            f"not failure. Until 23:59 tonight, target only the next hour. If "
            f"you need a crisis line, tap the button below — no judgment lives "
            f"there."
        )
    return (
        f"Recovery is not linear. {completed} clean days so far on {subject} — "
        f"those don't disappear, they're in you. Aim: the next 2 hours. Then "
        f"another 2 hours."
    )


import random


def _pick(variants):
    """Random selection from a list of templates. Keeps each rule-based call
    feeling fresh even when the underlying stats haven't changed."""
    return random.choice(variants)


# Concrete, category-specific actions appended to each rule-based message.
# Recovery is intentionally excluded — _recovery_rule_based already returns
# its own trauma-informed next step (breath count, crisis line, etc.).
_CATEGORY_NEXT_STEPS_EN = {
    "health": [
        "Today's first step: 5 minutes of stretching, no equipment.",
        "Today's first step: a 10-minute walk after your next meal.",
        "Today's first step: drink one full glass of water right now.",
        "Today's first step: one set of 10 push-ups or squats.",
    ],
    "productivity": [
        "Today's first step: one 25-minute Pomodoro on the most-postponed task.",
        "Today's first step: write the next single action down — just that one.",
        "Today's first step: close one tab or app you don't need open.",
        "Today's first step: silence notifications for the next 30 minutes.",
    ],
    "mindfulness": [
        "Today's first step: a 60-second box-breath cycle (4-4-4-4).",
        "Today's first step: name three sounds you can hear right now.",
        "Today's first step: one minute with eyes closed, phone face-down.",
        "Today's first step: notice five things you can see, four you can touch.",
    ],
    "social": [
        "Today's first step: send one message to someone you've been meaning to reach.",
        "Today's first step: a 2-minute voice note instead of a text.",
        "Today's first step: ask one person how their day actually went.",
        "Today's first step: thank one person — specifically, in writing.",
    ],
}
_CATEGORY_NEXT_STEPS_TR = {
    "health": [
        "Bugünün ilk adımı: 5 dakika esneme — ekipmansız.",
        "Bugünün ilk adımı: bir sonraki öğünden sonra 10 dakika yürüyüş.",
        "Bugünün ilk adımı: şu an bir bardak su iç.",
        "Bugünün ilk adımı: 10 şınav veya 10 squat — bir set.",
    ],
    "productivity": [
        "Bugünün ilk adımı: en çok ertelediğin işte 25 dakikalık tek Pomodoro.",
        "Bugünün ilk adımı: bir sonraki tek eylemi yaz — sadece bir sonrakini.",
        "Bugünün ilk adımı: açık olan ama gerek duymadığın bir sekme/uygulamayı kapat.",
        "Bugünün ilk adımı: önümüzdeki 30 dakika bildirimleri sustur.",
    ],
    "mindfulness": [
        "Bugünün ilk adımı: 60 saniyelik kutu nefesi (4-4-4-4).",
        "Bugünün ilk adımı: şu an duyabildiğin üç sesi say.",
        "Bugünün ilk adımı: bir dakika gözler kapalı, telefon ters dönük.",
        "Bugünün ilk adımı: gördüğün beş, dokunabildiğin dört şeyi fark et.",
    ],
    "social": [
        "Bugünün ilk adımı: uzun süredir ulaşmadığın birine bir mesaj at.",
        "Bugünün ilk adımı: yazı yerine 2 dakikalık sesli mesaj.",
        "Bugünün ilk adımı: birine 'günün nasıl geçti, gerçekten?' diye sor.",
        "Bugünün ilk adımı: bir kişiye somut bir cümleyle teşekkür et — yazılı olarak.",
    ],
}


def _append_step(text: str, category: str, locale: str) -> str:
    """Tack a category-specific concrete action onto a rule-based message.
    Returns the text unchanged when the category has no step library (e.g.
    'general' or unknown) so the generic templates still ship."""
    pool = _CATEGORY_NEXT_STEPS_TR if locale == "tr" else _CATEGORY_NEXT_STEPS_EN
    steps = pool.get((category or "").lower())
    if not steps:
        return text
    return f"{text} {_pick(steps)}"


def rule_based_feedback(stats: Dict) -> str:
    # Recovery category gets withdrawal-aware milestone messaging — substance
    # cessation needs a fundamentally different cadence than habit-building.
    if (stats.get("habitCategory") or "").lower() == "recovery":
        return _recovery_rule_based(stats)

    locale = (stats.get("locale") or "en").lower()
    title = stats.get("habitTitle")
    score = stats.get("consistencyScore", 0)
    streak = stats.get("currentStreak", 0)
    completed = stats.get("completedDays", 0)
    total = stats.get("totalDays", 30)
    category = (stats.get("habitCategory") or "").lower()
    peak_streak = stats.get("peakStreak") or 0

    # Streak-comeback narrative: when the user previously held a long streak
    # (>=7 days) but the current one has collapsed (<3) AND they've still got
    # logged days in the window, frame it explicitly as a comeback — not a
    # failure. Take precedence over score/streak branches so the tone shift
    # is preserved.
    if peak_streak >= 7 and streak < 3 and completed > 0:
        if locale == "tr":
            subject = f'"{title}"' if title else "bu alışkanlık"
            base = _pick([
                f"En uzun serin {peak_streak} gündü — o sayılar silinmedi, sende kaldı. {subject} için bugünün hedefi sadece bir gün; üst üste ikiye yarın bakarız.",
                f"{peak_streak} günlük en yüksek serini bir kez yaptın, bu sefer iki kere yapacaksın. {subject} için bugünkü en küçük versiyon yeter.",
                f"Seri sıfırlandı, ivme sıfırlanmadı. {peak_streak} gün bir kez yapılan, bir kez daha yapılır — bugün için sadece 'bir' yeter.",
            ])
            return _append_step(base, category, "tr")
        subject = f'your "{title}" habit' if title else "your habit"
        base = _pick([
            f"Your peak was {peak_streak} days — those days don't get erased, they're proof you can. For {subject}, today's only target is one. Two-in-a-row we'll worry about tomorrow.",
            f"You built a {peak_streak}-day streak once; you'll build another. The smallest version of {subject} today is enough — momentum, not perfection.",
            f"The streak reset, but the capability didn't. {peak_streak} days happened — it can happen again. Today just needs the first 'one'.",
        ])
        return _append_step(base, category, "en")

    if locale == "tr":
        subject = f'"{title}" alışkanlığın' if title else "alışkanlıkların"
        if streak >= 14:
            base = _pick([
                f"İki hafta üst üste {subject} için — bu artık kimlik. Bugünün en küçük taahhüdü seriyi büyütmeye yetiyor.",
                f"{subject.capitalize()} için 14 günü aştın. Beyin artık bunu otomatize ediyor — bugün de aynı küçük adım yeter.",
                f"İki haftalık seri — istatistiksel olarak alışkanlığın yerleştiğinin sınırı bu. Şimdi koruma modunda kal.",
            ])
        elif streak >= 7:
            base = _pick([
                f"Harika — {subject} için üst üste {streak} gün. İstikrar kimliğe dönüşüyor; bugün de seriyi yaşat.",
                f"{streak} gün üst üste — ivme gerçek. {subject.capitalize()} için bugün ne kadar küçük olursa olsun bir adım at.",
                f"Bir haftayı geçtin. {subject.capitalize()} artık bir 'yapsam mı yapmasam mı' değil; refleksleşiyor.",
            ])
        elif score >= 70:
            base = _pick([
                f"Güçlü ritim: son {total} günde {subject} için %{score}. Gerçek bir ivme yakalıyorsun — yarınki dilimi şimdiden koru.",
                f"%{score} — bu tesadüf değil, sistem. {subject.capitalize()} için bugünün şartlarını basitleştir, ritim kendiliğinden geri gelir.",
                f"Yüzde {score} oran — ortalama bir insanın çok üstünde. {subject.capitalize()} bugün de senin lehine çalışıyor.",
            ])
        elif score >= 40:
            base = _pick([
                f"Sağlam bir temel: %{score}. Bu hafta üst üste iki gün yapmayı hedefle — alışkanlıklar orada yerleşmeye başlar.",
                f"%{score} ile yarıya yakınsın. Tek hedef: bugün + yarın. Üst üste iki gün momentum yaratır.",
                f"{subject.capitalize()} için yarı yola yakınsın. Bugün küçük versiyonunu yap — sayı değil sıklık önemli.",
            ])
        elif completed == 0:
            base = _pick([
                f"Her başlangıç sayılır. Bugün {subject} için en küçük versiyon yeter — bir dakikalık başlangıç mükemmel plana üstündür.",
                f"Sıfırdan başlamak en zor an. {subject.capitalize()} için bugün 60 saniyelik bir versiyon yeter — yarın daha kolay olur.",
                f"İlk gün her zaman en pahalı gün. {subject.capitalize()} için minimum dozu seç — mükemmel olmaya gerek yok.",
            ])
        else:
            base = _pick([
                f"İlerleme doğrusal değildir. {completed}/{total} gün — bugün için tek bir küçük zafer seç, yarını o sürüklesin.",
                f"{completed}/{total} gün — düz çizgi yok ama yön var. {subject.capitalize()} için bugünün küçük versiyonu yarına bir köprü kurar.",
                f"İnişler çıkışlar normal — {completed}/{total}. {subject.capitalize()} için bugün 'mükemmel' değil 'devam ediyor' yeter.",
            ])
        return _append_step(base, category, "tr")

    subject = f'your "{title}" habit' if title else "your habits"
    if streak >= 14:
        base = _pick([
            f"Two weeks straight on {subject} — that's identity territory. Today's smallest commitment keeps the streak compounding.",
            f"You've cleared 14 days on {subject}. The brain has now automated it — same tiny commit today is enough.",
            f"Two-week streak — statistically the threshold where a habit becomes a default. Stay in protect-mode now.",
        ])
    elif streak >= 7:
        base = _pick([
            f"Outstanding — {streak} days in a row on {subject}. Consistency is becoming identity. Keep the streak alive today.",
            f"{streak} consecutive days — momentum is real. One small action on {subject} today, however small.",
            f"You've cleared the first week. {subject.capitalize()} stops being a 'should I' question — it becomes a reflex.",
        ])
    elif score >= 70:
        base = _pick([
            f"Strong rhythm: {score}% on {subject} over the last {total} days. You're building real momentum — protect tomorrow's slot.",
            f"{score}% — that's not luck, that's a system. Make today's version of {subject} easier and the rhythm sustains itself.",
            f"A {score}% completion rate puts you well above average. {subject.capitalize()} is compounding in your favor today too.",
        ])
    elif score >= 40:
        base = _pick([
            f"Decent baseline at {score}% on {subject}. Aim to stack two consecutive days this week — that's where habits start to lock in.",
            f"You're around the halfway mark at {score}%. Target one thing: today + tomorrow back-to-back. Pairs build momentum.",
            f"Halfway-territory for {subject}. The smallest doable version today — frequency matters more than perfection.",
        ])
    elif completed == 0:
        base = _pick([
            f"New beginnings count. The smallest doable version of {subject} today is enough — a one-minute start beats a perfect plan.",
            f"Starting from zero is the hardest moment. A 60-second version of {subject} today makes tomorrow easier.",
            f"Day one is always the costliest day. Pick the minimum dose for {subject} — you don't need perfection.",
        ])
    else:
        base = _pick([
            f"Progress isn't linear. {completed}/{total} days on {subject} — pick one tiny win for today and let it pull tomorrow with it.",
            f"{completed}/{total} days — no straight line, but a direction. A small version of {subject} today bridges to tomorrow.",
            f"Ups and downs are normal — {completed}/{total}. For {subject}, 'continuing' is enough today; not 'perfect'.",
        ])
    return _append_step(base, category, "en")
