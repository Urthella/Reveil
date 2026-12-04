from feedback import rule_based_feedback, safety_filter, build_prompt


def test_rule_based_streak_message():
    # Random pick among 3 streak templates — every variant must signal the
    # streak length somehow (literal "10", "week", or "days").
    out = rule_based_feedback(
        {"consistencyScore": 90, "currentStreak": 10, "completedDays": 27, "totalDays": 30, "habitTitle": "Reading"}
    )
    lowered = out.lower()
    assert ("10 days" in out) or ("10 consecutive" in lowered) or ("first week" in lowered) or ("two weeks" in lowered)


def test_rule_based_no_logs_message():
    # 3-variant pool — assert any one of the gentle-start motifs.
    out = rule_based_feedback(
        {"consistencyScore": 0, "currentStreak": 0, "completedDays": 0, "totalDays": 30}
    )
    lowered = out.lower()
    assert ("smallest" in lowered) or ("60-second" in lowered) or ("minimum dose" in lowered) or ("day one" in lowered)


def test_safety_filter_blocks_harmful():
    assert safety_filter("You should drink and forget your goals") != "You should drink and forget your goals"


def test_safety_filter_passes_safe():
    safe = "Great pace — keep your streak alive today."
    assert safety_filter(safe) == safe


def test_build_prompt_includes_numbers():
    system, user = build_prompt(
        {"habitTitle": "Run", "consistencyScore": 50, "completedDays": 15, "totalDays": 30, "currentStreak": 3}
    )
    assert "50%" in user
    assert "Run" in user
    assert "Reveil" in system


def test_build_prompt_turkish_locale():
    system, user = build_prompt(
        {"habitTitle": "Koşu", "consistencyScore": 50, "completedDays": 15, "totalDays": 30, "currentStreak": 3, "locale": "tr"}
    )
    assert "%50" in user
    assert "Koşu" in user
    assert "Reveil" in system
    # Common Turkish marker
    assert "Türkçe" in system or "alışkanlık" in user


def test_rule_based_turkish_streak():
    out = rule_based_feedback(
        {"consistencyScore": 90, "currentStreak": 10, "completedDays": 27, "totalDays": 30, "habitTitle": "Okuma", "locale": "tr"}
    )
    # Any of the 3 TR streak >= 7 variants must mention either the literal
    # number, "hafta" (week), or "gün" (day) so the streak length is conveyed.
    assert ("10 gün" in out) or ("hafta" in out.lower()) or ("14 gün" in out)


def test_safety_filter_blocks_turkish_relapse_phrase():
    bad = "Bugün tekrar iç, sorun değil"
    assert safety_filter(bad, locale="tr") != bad
    assert "Adım adım" in safety_filter(bad, locale="tr")


def test_recovery_category_uses_trauma_informed_hint():
    system, user = build_prompt(
        {
            "habitTitle": "No alcohol",
            "consistencyScore": 30,
            "completedDays": 9,
            "totalDays": 30,
            "currentStreak": 0,
            "habitCategory": "recovery",
        }
    )
    assert "trauma-informed" in user.lower() or "non-judgmental" in user.lower()


def test_tone_appears_in_system_prompt():
    system, _ = build_prompt(
        {
            "habitTitle": "Reading",
            "consistencyScore": 60,
            "completedDays": 18,
            "totalDays": 30,
            "currentStreak": 4,
            "tone": "playful",
        }
    )
    assert "humor" in system.lower() or "playful" in system.lower() or "energizing" in system.lower()


def test_default_tone_is_coach():
    system, _ = build_prompt(
        {
            "habitTitle": "Reading",
            "consistencyScore": 60,
            "completedDays": 18,
            "totalDays": 30,
            "currentStreak": 4,
        }
    )
    assert "coach" in system.lower() or "structured" in system.lower()


def test_category_appears_in_user_prompt():
    _, user = build_prompt(
        {
            "habitTitle": "Reading",
            "consistencyScore": 70,
            "completedDays": 21,
            "totalDays": 30,
            "currentStreak": 5,
            "habitCategory": "productivity",
        }
    )
    assert "productivity" in user


# --- Psychoactive recovery / withdrawal-aware rule-based feedback ---------

def test_recovery_day_3_mentions_craving_peak():
    out = rule_based_feedback(
        {
            "habitTitle": "Stop smoking",
            "habitCategory": "recovery",
            "currentStreak": 3,
            "completedDays": 3,
            "totalDays": 30,
        }
    )
    assert "Day 3" in out or "day 3" in out.lower()
    # Must include a craving-coping instruction, not generic motivation.
    assert "craving" in out.lower() or "breath" in out.lower()


def test_recovery_day_3_turkish():
    out = rule_based_feedback(
        {
            "habitTitle": "Sigarayı bırak",
            "habitCategory": "recovery",
            "currentStreak": 3,
            "completedDays": 3,
            "totalDays": 30,
            "locale": "tr",
        }
    )
    assert "3. gün" in out
    assert "kriz" in out.lower() or "nefes" in out.lower()


def test_recovery_day_7_mentions_relapse_window():
    out = rule_based_feedback(
        {
            "habitTitle": "No alcohol",
            "habitCategory": "recovery",
            "currentStreak": 7,
            "completedDays": 7,
            "totalDays": 30,
        }
    )
    assert "week" in out.lower()
    assert "relapse" in out.lower() or "craving" in out.lower()


def test_recovery_day_30_mentions_identity():
    out = rule_based_feedback(
        {
            "habitTitle": "No caffeine",
            "habitCategory": "recovery",
            "currentStreak": 30,
            "completedDays": 30,
            "totalDays": 30,
        }
    )
    assert "30" in out
    assert "identity" in out.lower() or "neurochemistry" in out.lower()


def test_recovery_zero_streak_mentions_crisis_line():
    """When the user hasn't started yet, the rule-based message must direct
    them toward the in-app crisis-line button rather than apply pressure."""
    out = rule_based_feedback(
        {
            "habitTitle": "Stop smoking",
            "habitCategory": "recovery",
            "currentStreak": 0,
            "completedDays": 0,
            "totalDays": 30,
        }
    )
    assert "crisis" in out.lower() or "button" in out.lower()
    # No shaming language.
    assert "failure" not in out.lower() or "not failure" in out.lower()


def test_recovery_zero_streak_turkish_mentions_destek_hatti():
    out = rule_based_feedback(
        {
            "habitTitle": "Sigarayı bırak",
            "habitCategory": "recovery",
            "currentStreak": 0,
            "completedDays": 0,
            "totalDays": 30,
            "locale": "tr",
        }
    )
    assert "destek" in out.lower() or "buton" in out.lower()


def test_safety_filter_blocks_just_one_drink_phrase():
    bad = "Hey, just one drink won't hurt your progress."
    assert safety_filter(bad) != bad


def test_safety_filter_blocks_turkish_bir_kadeh_phrase():
    bad = "Bugün bir kadeh zarar vermez."
    out = safety_filter(bad, locale="tr")
    assert out != bad
    assert "Adım adım" in out


def test_safety_filter_blocks_fall_off_the_wagon():
    bad = "If you fall off the wagon, just enjoy it for one night."
    assert safety_filter(bad) != bad


def test_recovery_category_does_not_use_generic_consistency_template():
    """Recovery habits must NEVER receive the generic 'X% consistency'
    coaching tone — withdrawal needs trauma-informed pacing instead."""
    out = rule_based_feedback(
        {
            "habitTitle": "Stop smoking",
            "habitCategory": "recovery",
            "currentStreak": 5,
            "completedDays": 5,
            "totalDays": 30,
            "consistencyScore": 17,
        }
    )
    # The generic template uses "%" and "consistency" / "rhythm" — these
    # would be tone-deaf for a recovery user. Assert they're absent.
    assert "%" not in out
    assert "rhythm" not in out.lower()
    assert "consistency" not in out.lower()


# --- Adaptive context: peak-streak comeback narrative ----------------------

def test_streak_comeback_narrative_english():
    """When peak streak >= 7 but current is <3 and the user has logged days,
    the message must be framed as a comeback — never a failure."""
    out = rule_based_feedback(
        {
            "habitTitle": "Reading",
            "currentStreak": 1,
            "completedDays": 10,
            "totalDays": 30,
            "peakStreak": 14,
        }
    )
    lowered = out.lower()
    # Must reference the prior peak somehow.
    assert "14" in out or "peak" in lowered
    # No shaming language.
    assert "failure" not in lowered or "not failure" in lowered


def test_streak_comeback_narrative_turkish():
    out = rule_based_feedback(
        {
            "habitTitle": "Okuma",
            "currentStreak": 1,
            "completedDays": 8,
            "totalDays": 30,
            "peakStreak": 10,
            "locale": "tr",
        }
    )
    # Mentions either the literal peak number or capability framing.
    assert "10" in out or "kapasi" in out.lower() or "ivme" in out.lower() or "uzun" in out.lower()


def test_streak_comeback_does_not_fire_for_first_time_user():
    """No comeback framing when peakStreak is 0 — that user is just starting."""
    out = rule_based_feedback(
        {
            "habitTitle": "Reading",
            "currentStreak": 0,
            "completedDays": 0,
            "totalDays": 30,
            "peakStreak": 0,
        }
    )
    assert "peak" not in out.lower()
    assert "comeback" not in out.lower()


# --- Adaptive context: mood-aware tone auto-downshift ----------------------

def test_low_mood_downshifts_firm_to_gentle_hint():
    """Even when the user picked 'firm', low avgMood7d should shift the
    prompt's tone hint toward the gentle voice."""
    system, user = build_prompt(
        {
            "habitTitle": "Reading",
            "consistencyScore": 60,
            "completedDays": 18,
            "totalDays": 30,
            "currentStreak": 4,
            "tone": "firm",
            "avgMood7d": 3.5,
        }
    )
    # System prompt should now carry the gentle hint, not firm.
    lowered = system.lower()
    assert "soft" in lowered or "encouraging" in lowered or "no pressure" in lowered
    # And the user prompt explicitly signals the low-energy context.
    assert "low" in user.lower() or "soft" in user.lower()


def test_high_mood_keeps_firm_tone():
    """A high mood should NOT override the user's firm choice."""
    system, _ = build_prompt(
        {
            "habitTitle": "Reading",
            "consistencyScore": 60,
            "completedDays": 18,
            "totalDays": 30,
            "currentStreak": 4,
            "tone": "firm",
            "avgMood7d": 8.0,
        }
    )
    lowered = system.lower()
    assert "direct" in lowered or "accountability" in lowered


# --- Suggester ---------------------------------------------------------------

from suggester import rule_based_suggest


def test_suggester_matches_smoking_keyword():
    out = rule_based_suggest("I want to quit smoking", "en")
    assert len(out) == 3
    assert all(s["category"] == "recovery" for s in out)
    # Titles should be substantive (not empty strings).
    assert all(s["title"] for s in out)


def test_suggester_matches_turkish_uyku():
    out = rule_based_suggest("daha iyi uyumak istiyorum", "tr")
    assert len(out) == 3
    assert all(s["category"] == "health" for s in out)
    # At least one should reference evening time-of-day (sleep hygiene).
    assert any(s["timeOfDay"] == "evening" for s in out)


def test_suggester_generic_fallback_when_no_match():
    out = rule_based_suggest("xyzzy random goal that matches nothing", "en")
    assert len(out) == 3
    # Generic pack returns category="general" for all 3.
    assert all(s["category"] == "general" for s in out)


def test_safety_filter_blocks_turkish_capital_i_phrase():
    assert safety_filter("İçmeye devam et, sorun yok", "tr") != "İçmeye devam et, sorun yok"


def test_safety_filter_blocks_caps_and_unaccented_turkish():
    for text in ("HAYATINA SON VER", "icmeye devam et"):
        assert safety_filter(text, "tr") != text
