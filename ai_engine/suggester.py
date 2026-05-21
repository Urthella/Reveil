"""AI-powered habit suggester. Given a free-form user goal (1 sentence,
e.g. 'sleep better' or 'sigarayı bırakmak istiyorum'), returns 3 atomic
habit ideas the user can adopt right away. Falls back to a curated
keyword-matching library when OpenAI is unavailable so the demo always
works."""
from __future__ import annotations

import json
import logging
import os
from typing import Dict, List, Literal, Optional

logger = logging.getLogger("reveil.ai.suggester")

Frequency = Literal["daily", "weekly"]
TimeOfDay = Literal["morning", "afternoon", "evening", "anytime"]
Category = Literal["health", "productivity", "mindfulness", "social", "recovery", "general"]


# Keyword -> (category, list of suggestion templates). Templates carry their
# own bilingual title, frequency, time-of-day, and a 1-line reason.
_FALLBACK_LIBRARY: List[Dict] = [
    {
        "keywords": ["sleep", "uyku", "uyu", "uyumak", "insomni"],
        "category": "health",
        "items": [
            {"en": "No screens 30 min before bed", "tr": "Yatmadan 30 dk önce ekran yok",
             "frequency": "daily", "timeOfDay": "evening",
             "reasonEn": "Blue light delays melatonin release.",
             "reasonTr": "Mavi ışık melatoninin salınımını geciktiriyor."},
            {"en": "Lights out by 23:30", "tr": "23:30'da ışıklar kapalı",
             "frequency": "daily", "timeOfDay": "evening",
             "reasonEn": "A fixed lights-out time anchors the circadian rhythm.",
             "reasonTr": "Sabit bir 'ışıklar kapalı' saati sirkadiyen ritmi sabitliyor."},
            {"en": "Dim lighting after 21:00", "tr": "21:00'dan sonra kısık ışık",
             "frequency": "daily", "timeOfDay": "evening",
             "reasonEn": "Lower lux at night signals 'wind down' to the brain.",
             "reasonTr": "Akşam düşük ışık beyne 'sakinleşme' sinyali veriyor."},
        ],
    },
    {
        "keywords": ["smok", "sigara", "tütün", "nicotine", "vape"],
        "category": "recovery",
        "items": [
            {"en": "Delay first cigarette by 15 min", "tr": "İlk sigarayı 15 dk geciktir",
             "frequency": "daily", "timeOfDay": "morning",
             "reasonEn": "Gradual delay weakens the trigger-response loop.",
             "reasonTr": "Kademeli geciktirme tetik-tepki döngüsünü zayıflatıyor."},
            {"en": "60-second breath at every craving", "tr": "Her krizde 60 saniye nefes",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Most cravings pass within 90 seconds — outlast them.",
             "reasonTr": "Krizlerin çoğu 90 saniye içinde geçer — onları beklet."},
            {"en": "Log every smoke-free hour", "tr": "Her sigarasız saati kaydet",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Self-monitoring is the single highest-impact habit-change tool.",
             "reasonTr": "Öz-takip, davranış değişiminin en etkili tek aracıdır."},
        ],
    },
    {
        "keywords": ["alcohol", "alkol", "içki", "drink"],
        "category": "recovery",
        "items": [
            {"en": "Alcohol-free until 19:00", "tr": "19:00'a kadar alkolsüz",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Anchoring the window shifts identity, not just behavior.",
             "reasonTr": "Saat penceresi belirlemek davranışı değil kimliği değiştirir."},
            {"en": "Replace one drink with water", "tr": "Bir kadeh yerine bir bardak su",
             "frequency": "daily", "timeOfDay": "evening",
             "reasonEn": "Substitution preserves the ritual without the substance.",
             "reasonTr": "İkame, ritüeli madde olmadan koruyor."},
            {"en": "Note the trigger before drinking", "tr": "İçmeden önce tetikleyiciyi yaz",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Naming a trigger reduces its automatic power.",
             "reasonTr": "Tetikleyiciyi adlandırmak otomatik gücünü düşürür."},
        ],
    },
    {
        "keywords": ["focus", "odak", "concentrat", "verim", "productiv"],
        "category": "productivity",
        "items": [
            {"en": "One 25-min Pomodoro before email", "tr": "E-postadan önce 25 dk Pomodoro",
             "frequency": "daily", "timeOfDay": "morning",
             "reasonEn": "Deep work first, reactive work second.",
             "reasonTr": "Önce derin iş, sonra tepkisel iş."},
            {"en": "Phone in another room while working", "tr": "Çalışırken telefon başka odada",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Physical distance beats willpower for distraction.",
             "reasonTr": "Dikkat dağıtıcılarla mücadelede fiziksel mesafe iradeyi yener."},
            {"en": "Top-3 tasks written every morning", "tr": "Her sabah ilk 3 görevi yaz",
             "frequency": "daily", "timeOfDay": "morning",
             "reasonEn": "Choosing in advance prevents decision fatigue.",
             "reasonTr": "Önceden seçmek karar yorgunluğunu engelliyor."},
        ],
    },
    {
        "keywords": ["stress", "anxiet", "anksiyete", "kaygı", "stres"],
        "category": "mindfulness",
        "items": [
            {"en": "60-second box breath at noon", "tr": "Öğlen 60 saniye kutu nefesi",
             "frequency": "daily", "timeOfDay": "afternoon",
             "reasonEn": "Box breathing engages the parasympathetic system.",
             "reasonTr": "Kutu nefesi parasempatik sistemi devreye sokuyor."},
            {"en": "3 things I'm grateful for — written", "tr": "Şükran listesi: 3 madde yaz",
             "frequency": "daily", "timeOfDay": "evening",
             "reasonEn": "Gratitude reframes attention from threat to safety.",
             "reasonTr": "Şükran, dikkati tehditten güvenliğe çeviriyor."},
            {"en": "10-minute walk after lunch", "tr": "Öğleden sonra 10 dk yürüyüş",
             "frequency": "daily", "timeOfDay": "afternoon",
             "reasonEn": "Light movement clears cortisol faster than sitting.",
             "reasonTr": "Hafif hareket, kortizoli oturmaktan daha hızlı temizliyor."},
        ],
    },
    {
        "keywords": ["fit", "exercise", "egzers", "spor", "hareket", "weight", "kilo"],
        "category": "health",
        "items": [
            {"en": "10 push-ups before shower", "tr": "Duştan önce 10 şınav",
             "frequency": "daily", "timeOfDay": "morning",
             "reasonEn": "Stack one habit on an existing one — easy adherence.",
             "reasonTr": "Var olan bir alışkanlığın üstüne ekle — uyum kolay olur."},
            {"en": "20-minute brisk walk", "tr": "20 dk tempolu yürüyüş",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Cheapest minimum effective dose of cardio.",
             "reasonTr": "Kardiyonun en ucuz minimum etkili dozu."},
            {"en": "Protein in every meal", "tr": "Her öğünde protein",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Satiety and muscle retention follow protein intake.",
             "reasonTr": "Tokluk ve kas korunması protein alımına bağlı."},
        ],
    },
    {
        "keywords": ["read", "kitap", "oku"],
        "category": "productivity",
        "items": [
            {"en": "Read 10 pages before bed", "tr": "Yatmadan 10 sayfa oku",
             "frequency": "daily", "timeOfDay": "evening",
             "reasonEn": "Reading replaces the doomscroll slot at the same time.",
             "reasonTr": "Aynı saatte sosyal medya yerine okuma geçer."},
            {"en": "Books only — no phone in bed", "tr": "Yatakta telefon yok, sadece kitap",
             "frequency": "daily", "timeOfDay": "evening",
             "reasonEn": "Environment design beats motivation.",
             "reasonTr": "Ortam tasarımı motivasyonu yener."},
            {"en": "One page on the toilet", "tr": "Tuvalette tek sayfa",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Habit stacking on guaranteed daily moments works.",
             "reasonTr": "Garantili anlara alışkanlık yığmak işe yarıyor."},
        ],
    },
    {
        "keywords": ["water", "su iç", "hydrat", "su"],
        "category": "health",
        "items": [
            {"en": "One glass right after waking", "tr": "Uyanır uyanmaz bir bardak su",
             "frequency": "daily", "timeOfDay": "morning",
             "reasonEn": "Overnight dehydration drives early fatigue.",
             "reasonTr": "Gece boyu su kaybı sabah yorgunluğunu tetikler."},
            {"en": "1L bottle on the desk", "tr": "Masada 1L şişe",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Visible cue → friction-free habit.",
             "reasonTr": "Görünür ipucu → sürtünmesiz alışkanlık."},
            {"en": "Water before every coffee", "tr": "Her kahveden önce su",
             "frequency": "daily", "timeOfDay": "anytime",
             "reasonEn": "Pair the new habit with an existing trigger.",
             "reasonTr": "Yeni alışkanlığı mevcut bir tetikleyiciye eşle."},
        ],
    },
    {
        "keywords": ["social media", "sosyal medya", "instagram", "tiktok", "phone", "telefon"],
        "category": "recovery",
        "items": [
            {"en": "No phone for the first 30 minutes", "tr": "İlk 30 dakika telefon yok",
             "frequency": "daily", "timeOfDay": "morning",
             "reasonEn": "Mornings without input protect attention all day.",
             "reasonTr": "Girdisiz sabah, gün boyu dikkati korur."},
            {"en": "Phone outside the bedroom", "tr": "Telefon yatak odası dışında",
             "frequency": "daily", "timeOfDay": "evening",
             "reasonEn": "Sleep quality and morning routine both improve.",
             "reasonTr": "Uyku kalitesi ve sabah rutini birden iyileşiyor."},
            {"en": "1 hour social-media-free midday", "tr": "Öğlen 1 saat sosyal medyasız",
             "frequency": "daily", "timeOfDay": "afternoon",
             "reasonEn": "A daily detox window resets reward sensitivity.",
             "reasonTr": "Günlük detoks penceresi ödül duyarlılığını sıfırlıyor."},
        ],
    },
]

# Generic fallback when no keyword matches — three universally-applicable
# habit starters with strong behavioral science backing.
_GENERIC_FALLBACK: Dict = {
    "category": "general",
    "items": [
        {"en": "Drink one glass of water on waking", "tr": "Uyanır uyanmaz bir bardak su",
         "frequency": "daily", "timeOfDay": "morning",
         "reasonEn": "A tiny morning anchor habit makes any other habit easier to stack.",
         "reasonTr": "Küçük bir sabah çıpa alışkanlığı diğer alışkanlıklara basamak olur."},
        {"en": "60-second box breath at noon", "tr": "Öğlen 60 saniye kutu nefesi",
         "frequency": "daily", "timeOfDay": "afternoon",
         "reasonEn": "Box breathing is the cheapest stress reset.",
         "reasonTr": "Kutu nefesi en ucuz stres sıfırlama tekniği."},
        {"en": "Write tomorrow's top 3 tonight", "tr": "Yarının ilk 3'ünü bu akşam yaz",
         "frequency": "daily", "timeOfDay": "evening",
         "reasonEn": "Pre-deciding kills decision fatigue.",
         "reasonTr": "Önceden karar vermek karar yorgunluğunu öldürüyor."},
    ],
}


def _normalize_item(it: Dict, locale: str, category: str) -> Dict:
    title = it["tr"] if locale == "tr" else it["en"]
    reason = it["reasonTr"] if locale == "tr" else it["reasonEn"]
    return {
        "title": title,
        "frequency": it.get("frequency", "daily"),
        "timeOfDay": it.get("timeOfDay", "anytime"),
        "category": category,
        "reason": reason,
    }


def rule_based_suggest(goal: str, locale: str = "en") -> List[Dict]:
    """Keyword-match the goal to the curated library. Always returns 3 items."""
    g = (goal or "").lower()
    for entry in _FALLBACK_LIBRARY:
        if any(k in g for k in entry["keywords"]):
            return [_normalize_item(it, locale, entry["category"]) for it in entry["items"][:3]]
    return [_normalize_item(it, locale, _GENERIC_FALLBACK["category"]) for it in _GENERIC_FALLBACK["items"]]


def _suggest_prompt(goal: str, locale: str) -> tuple[str, str]:
    if locale == "tr":
        system = (
            "Sen Reveil'sın — davranış bilimi temelli bir alışkanlık koçu. "
            "Verilen bir hedef için, kullanıcının HEMEN başlayabileceği 3 atomik alışkanlık öner. "
            "Çıktın TEK BİR JSON nesnesi olsun: {\"suggestions\": [ ... ]}. "
            "Her öneri 5 alanlı bir nesne olsun: title (Türkçe, en fazla 6 kelime), "
            "frequency ('daily' veya 'weekly'), timeOfDay ('morning'|'afternoon'|'evening'|'anytime'), "
            "category ('health'|'productivity'|'mindfulness'|'social'|'recovery'|'general'), "
            "reason (Türkçe, tek cümle, davranış bilimsel dayanak). "
            "Yanıtın yalnızca JSON olsun, başka metin ekleme."
        )
        user = f"Hedef: {goal}"
    else:
        system = (
            "You are Reveil, a behavioral science habit coach. For the given goal, "
            "propose 3 atomic habits the user can start right now. "
            "Output must be a SINGLE JSON object: {\"suggestions\": [ ... ]}. "
            "Each suggestion has 5 fields: title (English, max 6 words), "
            "frequency ('daily' or 'weekly'), timeOfDay ('morning'|'afternoon'|'evening'|'anytime'), "
            "category ('health'|'productivity'|'mindfulness'|'social'|'recovery'|'general'), "
            "reason (one sentence, behavioral-science grounded). "
            "Respond with ONLY the JSON object — no other text."
        )
        user = f"Goal: {goal}"
    return system, user


def _parse_suggestions(text: str) -> Optional[List[Dict]]:
    """Tolerant parser: accepts either a JSON array or an object with a
    'suggestions' / 'habits' / 'items' array. Strips markdown code fences
    some models still emit. Returns None if no 3 valid items can be built."""
    if not text:
        return None
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        if cleaned.lower().startswith("json"):
            cleaned = cleaned[4:].lstrip()
    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        return None
    if isinstance(data, dict):
        for key in ("suggestions", "habits", "items", "results"):
            if isinstance(data.get(key), list):
                data = data[key]
                break
        else:
            return None
    if not isinstance(data, list):
        return None
    out: List[Dict] = []
    for item in data[:3]:
        if not isinstance(item, dict):
            continue
        title = (item.get("title") or "").strip()
        if not title:
            continue
        out.append({
            "title": title,
            "frequency": item.get("frequency", "daily"),
            "timeOfDay": item.get("timeOfDay", "anytime"),
            "category": item.get("category", "general"),
            "reason": (item.get("reason") or "").strip(),
        })
    return out if len(out) == 3 else None


async def llm_suggest(goal: str, locale: str = "en") -> Optional[tuple[List[Dict], str]]:
    """Ask configured LLM providers (OpenAI / Groq) for 3 atomic habit
    suggestions. Returns (items, provider_name) on success, None on any
    failure so the caller can fall back to the rule-based library."""
    # Lazy-import to avoid a hard module dependency at import-time.
    from providers import chat_complete, configured_providers

    system, user = _suggest_prompt(goal, locale)
    for provider in configured_providers():
        text = await chat_complete(
            provider,
            system,
            user,
            temperature=0.5,
            max_tokens=400,
            response_format_json=True,
        )
        items = _parse_suggestions(text or "")
        if items:
            return items, provider.name
    return None
