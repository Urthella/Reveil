from fastapi.testclient import TestClient

import main


def _fake_llm(title: str):
    async def fake(goal, locale="en"):
        item = {"title": title, "frequency": "weekly", "timeOfDay": "evening",
                "category": "recovery", "reason": "Moderation works."}
        return [item, item, item], "openai"
    return fake


def _suggest(goal="drink less alcohol"):
    return TestClient(main.app).post("/suggest-habits", json={"goal": goal, "locale": "en"}).json()


def test_unsafe_llm_suggestion_is_replaced_by_the_curated_library(monkeypatch):
    monkeypatch.setattr(main, "llm_suggest", _fake_llm("Just one drink on Fridays"))

    body = _suggest()

    assert body["source"] == "rule"
    assert "Just one drink on Fridays" not in [s["title"] for s in body["suggestions"]]


def test_safe_llm_suggestion_passes_through(monkeypatch):
    monkeypatch.setattr(main, "llm_suggest", _fake_llm("Alcohol-free weekdays"))

    body = _suggest()

    assert body["source"] == "openai"
    assert body["suggestions"][0]["title"] == "Alcohol-free weekdays"
