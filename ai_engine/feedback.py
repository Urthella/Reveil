"""Prompt building, rule-based feedback, and safety filtering for the
Reveil AI engine. Kept dependency-free so it can be unit-tested without
the FastAPI runtime."""
from __future__ import annotations

from typing import Dict, Tuple

# Words that strongly suggest harmful encouragement of relapse or self-harm.
# Matched in both English and Turkish for the small set of high-risk phrases.
_BLOCKED_TERMS = (
    "relapse is fine",
    "give up",
    "you should drink",
    "you should smoke",
    "use drugs",
    "self-harm",
    "kill yourself",
    "suicide",
    "you'll never",
    "worthless",
    "içmeye devam",
    "tekrar iç",
    "tekrar kullan",
    "kendine zarar",
    "hayatına son",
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


def safety_filter(text: str, locale: str = "en") -> str:
    if not text or not text.strip():
        return _FALLBACK_SAFE.get(locale, _FALLBACK_SAFE["en"])
    lowered = text.lower()
    for term in _BLOCKED_TERMS:
        if term in lowered:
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


_DAY_NAMES_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
_DAY_NAMES_TR = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"]


def _mood_phrase(mood_avg, trend, sample, locale: str) -> str:
    """Translate the mood snapshot into a short, prompt-ready sentence.
    Returns '' if there's nothing meaningful to say (no data, single sample)."""
    if mood_avg is None or sample is None or sample < 2:
        return ""
    if locale == "tr":
        trend_word = {
            "rising":  "yükseliş eğiliminde",
            "falling": "düşüş eğiliminde",
            "steady":  "dengeli",
        }.get(trend, "")
        suffix = f", {trend_word}" if trend_word else ""
        return f"Son 7 günde mood ortalaması {mood_avg}/10{suffix} ({sample} kayıt)."
    trend_word = {
        "rising":  "trending up",
        "falling": "trending down",
        "steady":  "holding steady",
    }.get(trend, "")
    suffix = f", {trend_word}" if trend_word else ""
    return f"Mood averaged {mood_avg}/10 over the last 7 days{suffix} ({sample} entries)."


def _pattern_phrase(weakest_idx, strongest_idx, locale: str) -> str:
    if weakest_idx is None and strongest_idx is None:
        return ""
    names = _DAY_NAMES_TR if locale == "tr" else _DAY_NAMES_EN
    parts = []
    if weakest_idx is not None:
        if locale == "tr":
            parts.append(f"{names[weakest_idx]} günleri zayıf")
        else:
            parts.append(f"{names[weakest_idx]}s are the weakest day")
    if strongest_idx is not None and strongest_idx != weakest_idx:
        if locale == "tr":
            parts.append(f"{names[strongest_idx]} günleri en güçlü")
        else:
            parts.append(f"{names[strongest_idx]}s the strongest")
    if not parts:
        return ""
    return ("Hafta paterni: " if locale == "tr" else "Week pattern: ") + ", ".join(parts) + "."


def _notes_phrase(notes, locale: str) -> str:
    if not notes:
        return ""
    # Quote them verbatim so the AI can echo a fragment back; keep it short.
    quoted = " | ".join(n[:80].replace('"', "'") for n in notes[:3])
    if locale == "tr":
        return f'Son notlardan: "{quoted}".'
    return f'Recent notes: "{quoted}".'


def _triggers_phrase(triggers, category: str, locale: str) -> str:
    if not triggers or category != "recovery":
        return ""
    joined = ", ".join(triggers[:4])
    if locale == "tr":
        return f"Son dürtü tetikleyicileri: {joined}."
    return f"Recent urge triggers: {joined}."


def _today_overall_phrase(done_titles, pending_titles, locale: str) -> str:
    """Used when the user asks for *overall* feedback (no specific habit).
    Lets the AI say 'you did X and Y, still need Z' instead of 'keep at it'."""
    if not done_titles and not pending_titles:
        return ""
    # Truncate to 4 per side so the prompt doesn't balloon for power users.
    done_short = done_titles[:4]
    pending_short = pending_titles[:4]
    done_more = max(0, len(done_titles) - len(done_short))
    pending_more = max(0, len(pending_titles) - len(pending_short))

    if locale == "tr":
        parts = []
        if done_short:
            extra = f" (+{done_more} daha)" if done_more else ""
            parts.append(f"Bugün tamam: {', '.join(done_short)}{extra}")
        if pending_short:
            extra = f" (+{pending_more} daha)" if pending_more else ""
            parts.append(f"Hâlâ bekleyen: {', '.join(pending_short)}{extra}")
        return " | ".join(parts) + "."

    parts = []
    if done_short:
        extra = f" (+{done_more} more)" if done_more else ""
        parts.append(f"Done today: {', '.join(done_short)}{extra}")
    if pending_short:
        extra = f" (+{pending_more} more)" if pending_more else ""
        parts.append(f"Still pending: {', '.join(pending_short)}{extra}")
    return " | ".join(parts) + "."


def _fitness_phrase(steps, kcal, exercise_min, workouts_week, locale: str) -> str:
    """Convert the HealthKit snapshot into a short ready-to-paste sentence.
    Returns '' if every field is missing or zero — there's nothing useful to
    quote and we don't want to invite the LLM to invent fitness numbers."""
    parts_raw = [
        ("steps",    steps,        1000),    # only mention if >= 1000
        ("kcal",     kcal,         50),      # only if Watch was on
        ("exercise", exercise_min, 5),       # only if 5+ active minutes
        ("workouts", workouts_week, 1),      # only if at least 1 logged
    ]
    has_any = any(v is not None and v >= threshold for _, v, threshold in parts_raw)
    if not has_any:
        return ""

    parts: list[str] = []
    if locale == "tr":
        if steps and steps >= 1000:
            parts.append(f"bugün {steps:,} adım".replace(",", "."))
        if kcal and kcal >= 50:
            parts.append(f"{kcal} aktif kcal")
        if exercise_min and exercise_min >= 5:
            parts.append(f"{exercise_min} dk egzersiz")
        if workouts_week and workouts_week >= 1:
            parts.append(f"son 7 günde {workouts_week} antrenman")
        return "Fitness (Apple Health): " + ", ".join(parts) + "."

    if steps and steps >= 1000:
        parts.append(f"{steps:,} steps today")
    if kcal and kcal >= 50:
        parts.append(f"{kcal} active kcal")
    if exercise_min and exercise_min >= 5:
        parts.append(f"{exercise_min} min exercise")
    if workouts_week and workouts_week >= 1:
        parts.append(f"{workouts_week} workouts in the last 7 days")
    return "Fitness (Apple Health): " + ", ".join(parts) + "."


def _per_habit_today_phrase(done, polarity, locale: str) -> str:
    """Used for per-habit feedback — frames the request differently for
    'do this' (benevolent) vs 'avoid this' (harmful) habits."""
    if done is None or polarity is None:
        return ""
    if polarity == "harmful":
        if locale == "tr":
            return (
                "Bu zararlı alışkanlık bugün henüz temiz; "
                "günün sonuna kadar dayanmak için somut bir taktik öner "
                "(örn. tetikleyici anında ne yapılacak)."
            ) if not done else (
                "Bu zararlı alışkanlıkta bugün temiz kaldı; "
                "seriyi tehlikeye atmadan bu kazanımı nasıl pekiştirebileceğini söyle."
            )
        return (
            "This is a harmful habit and today's run is still in progress — give "
            "one concrete tactic for getting through the rest of the day "
            "(what to do when the urge shows up)."
        ) if not done else (
            "This harmful habit stayed clean today — reinforce why this win "
            "matters and how to lock it in for tomorrow."
        )
    # benevolent
    if not done:
        if locale == "tr":
            return (
                "Bu yararlı alışkanlık bugün henüz yapılmadı — "
                "en küçük versiyonunu ne zaman/nasıl yapabileceğini söyle."
            )
        return (
            "This benevolent habit isn't logged yet today — suggest the "
            "smallest version and when in the day to do it."
        )
    if locale == "tr":
        return "Bu alışkanlık bugün tamamlandı — kısa tebrik ve yarına taşı."
    return "This habit was logged today — short congrats and carry-over to tomorrow."


def build_prompt(stats: Dict) -> Tuple[str, str]:
    locale = (stats.get("locale") or "en").lower()
    habit = stats.get("habitTitle") or ("alışkanlıkları" if locale == "tr" else "their daily habits")
    score = stats.get("consistencyScore", 0)
    streak = stats.get("currentStreak", 0)
    completed = stats.get("completedDays", 0)
    total = stats.get("totalDays", 30)
    category = (stats.get("habitCategory") or "general").lower()
    tone = (stats.get("tone") or "coach").lower()

    # Rich context (may be absent on older backends — all helpers return '' then).
    mood = _mood_phrase(
        stats.get("moodAverage7d"),
        stats.get("moodTrend"),
        stats.get("moodSampleSize"),
        locale,
    )
    pattern = _pattern_phrase(
        stats.get("weakestDayIndex"),
        stats.get("strongestDayIndex"),
        locale,
    )
    notes = _notes_phrase(stats.get("recentNotes") or [], locale)
    triggers = _triggers_phrase(stats.get("recentTriggers") or [], category, locale)
    today_overall = _today_overall_phrase(
        stats.get("todayDoneTitles") or [],
        stats.get("todayPendingTitles") or [],
        locale,
    )
    today_habit = _per_habit_today_phrase(
        stats.get("habitDone"),
        stats.get("habitPolarity"),
        locale,
    )
    fitness = _fitness_phrase(
        stats.get("stepsToday"),
        stats.get("activeEnergyKcal"),
        stats.get("exerciseMinutesToday"),
        stats.get("workoutsThisWeek"),
        locale,
    )

    extras = " ".join(p for p in (today_overall, today_habit, mood, pattern, notes, triggers, fitness) if p)

    if locale == "tr":
        system = (
            "Sen Reveil'sın — davranış bilimi temelli bir alışkanlık koçu. "
            "2-3 kısa cümlede sıcak, somut ve eyleme dönüştürülebilir Türkçe yanıt ver. "
            "Asla nüksetmeyi, kendini suçlamayı veya zararlı davranışı teşvik etme. "
            "Verilen sayıları ve mood/notları kullan — sayı uydurma, ama elindeki "
            "spesifik sinyallere (mood düşüşü, zayıf gün, kullanıcının kendi sözleri) "
            "ATIF YAP; jenerik motivasyon yerine kişiselleş. "
            + _TONE_HINTS_TR.get(tone, "")
        )
        hint = _CATEGORY_HINTS_TR.get(category, "")
        user = (
            f"Kullanıcı '{habit}' üzerinde çalışıyor (kategori: {category}). "
            f"Son {total} günde {completed} gün tamamlanmış (%{score} tutarlılık). "
            f"Mevcut seri: {streak} gün. "
            f"{extras} "
            f"{hint} "
            "Bu somut sinyallere dayanan motive edici bir geri bildirim yaz ve "
            "tek bir somut sonraki adım öner. Sayıyı veya mood'u uydurma."
        ).strip()
        return system, user

    system = (
        "You are Reveil, a behavioral science coach. Respond in 2-3 short "
        "sentences. Be warm, specific, and actionable. Never encourage "
        "relapse, self-blame, or harmful behavior. Use the user's data — "
        "do not invent numbers, but DO reference the specific signals you're "
        "given (mood drop, weak day, the user's own words). Personalize, "
        "don't default to generic motivation. "
        + _TONE_HINTS_EN.get(tone, "")
    )
    hint = _CATEGORY_HINTS_EN.get(category, "")
    user = (
        f"User is working on '{habit}' (category: {category}). "
        f"Last {total} days: {completed} days completed "
        f"({score}% consistency). Current streak: {streak} days. "
        f"{extras} "
        f"{hint} "
        "Write motivational feedback grounded in these specific signals and "
        "suggest one concrete next step. Don't fabricate numbers or mood."
    ).strip()
    return system, user


def rule_based_feedback(stats: Dict) -> str:
    locale = (stats.get("locale") or "en").lower()
    title = stats.get("habitTitle")
    score = stats.get("consistencyScore", 0)
    streak = stats.get("currentStreak", 0)
    completed = stats.get("completedDays", 0)
    total = stats.get("totalDays", 30)

    if locale == "tr":
        subject = f'"{title}" alışkanlığın' if title else "alışkanlıkların"
        if streak >= 14:
            return (
                f"İki hafta üst üste {subject} için — bu artık kimlik. "
                f"Bugünün en küçük taahhüdü seriyi büyütmeye yetiyor."
            )
        if streak >= 7:
            return (
                f"Harika — {subject} için üst üste {streak} gün. "
                f"İstikrar kimliğe dönüşüyor; bugün de seriyi yaşat."
            )
        if score >= 70:
            return (
                f"Güçlü ritim: son {total} günde {subject} için %{score}. "
                f"Gerçek bir ivme yakalıyorsun — yarınki dilimi şimdiden koru."
            )
        if score >= 40:
            return (
                f"Sağlam bir temel: %{score}. Bu hafta üst üste iki gün "
                f"yapmayı hedefle — alışkanlıklar orada yerleşmeye başlar."
            )
        if completed == 0:
            return (
                f"Her başlangıç sayılır. Bugün {subject} için en küçük "
                f"versiyon yeter — bir dakikalık başlangıç mükemmel plana üstündür."
            )
        return (
            f"İlerleme doğrusal değildir. {completed}/{total} gün — "
            f"bugün için tek bir küçük zafer seç, yarını o sürüklesin."
        )

    subject = f'your "{title}" habit' if title else "your habits"
    if streak >= 14:
        return (
            f"Two weeks straight on {subject} — that's identity territory. "
            f"Today's smallest commitment keeps the streak compounding."
        )
    if streak >= 7:
        return (
            f"Outstanding — {streak} days in a row on {subject}. "
            f"Consistency is becoming identity. Keep the streak alive today."
        )
    if score >= 70:
        return (
            f"Strong rhythm: {score}% on {subject} over the last {total} days. "
            f"You're building real momentum — protect tomorrow's slot."
        )
    if score >= 40:
        return (
            f"Decent baseline at {score}% on {subject}. Aim to stack two "
            f"consecutive days this week — that's where habits start to lock in."
        )
    if completed == 0:
        return (
            f"New beginnings count. The smallest doable version of {subject} "
            f"today is enough — a one-minute start beats a perfect plan."
        )
    return (
        f"Progress isn't linear. {completed}/{total} days on {subject} — "
        f"pick one tiny win for today and let it pull tomorrow with it."
    )
