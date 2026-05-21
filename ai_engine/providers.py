"""LLM provider adapters for the Reveil AI engine.

Each provider exposes the same OpenAI-compatible Chat Completions surface
(Groq's LPU API and OpenAI's API share the same wire format, so the same
SDK works with a different `base_url`). The engine tries providers in
the order configured via `LLM_PROVIDER_ORDER` (default: "openai,groq")
and falls back to the deterministic rule-based generator when every
provider either lacks an API key or returns an error.

Environment variables:
- OPENAI_API_KEY        — OpenAI key
- OPENAI_MODEL          — defaults to "gpt-4o-mini"
- GROQ_API_KEY          — Groq key (free tier at console.groq.com)
- GROQ_MODEL            — defaults to "llama-3.1-8b-instant" — 5× the TPM
                          quota of llama-3.3-70b-versatile and ~3× faster;
                          plenty for 2–3-sentence motivational output.
                          Override to "llama-3.3-70b-versatile" for harder
                          tasks like the habit-suggester / intent parsing.
- GROQ_BASE_URL         — defaults to "https://api.groq.com/openai/v1"
- LLM_PROVIDER_ORDER    — comma-separated, e.g. "groq,openai" to prefer Groq
"""
from __future__ import annotations

import logging
import os
from dataclasses import dataclass
from typing import List, Literal, Optional

logger = logging.getLogger("reveil.ai.providers")

ProviderName = Literal["openai", "groq"]


@dataclass
class ProviderConfig:
    name: ProviderName
    api_key: Optional[str]
    base_url: Optional[str]
    model: str

    @property
    def configured(self) -> bool:
        return bool(self.api_key)


def _openai_config() -> ProviderConfig:
    return ProviderConfig(
        name="openai",
        api_key=os.getenv("OPENAI_API_KEY"),
        base_url=None,  # default OpenAI host
        model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
    )


def _groq_config() -> ProviderConfig:
    return ProviderConfig(
        name="groq",
        api_key=os.getenv("GROQ_API_KEY"),
        base_url=os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1"),
        model=os.getenv("GROQ_MODEL", "llama-3.1-8b-instant"),
    )


def _provider_order() -> List[ProviderName]:
    raw = os.getenv("LLM_PROVIDER_ORDER", "openai,groq")
    parts = [p.strip().lower() for p in raw.split(",") if p.strip()]
    seen: set[str] = set()
    out: List[ProviderName] = []
    for p in parts:
        if p in ("openai", "groq") and p not in seen:
            seen.add(p)
            out.append(p)  # type: ignore[arg-type]
    if not out:
        out = ["openai", "groq"]
    return out


def configured_providers() -> List[ProviderConfig]:
    """Returns provider configs in priority order, omitting unconfigured ones."""
    by_name = {"openai": _openai_config(), "groq": _groq_config()}
    return [by_name[name] for name in _provider_order() if by_name[name].configured]


def provider_status() -> dict:
    """Health/status snapshot for the root endpoint."""
    order = _provider_order()
    return {
        "order": order,
        "openai": _openai_config().configured,
        "groq": _groq_config().configured,
        "active": [p.name for p in configured_providers()],
    }


async def chat_complete(
    cfg: ProviderConfig,
    system: str,
    user: str,
    *,
    temperature: float = 0.7,
    max_tokens: int = 180,
    response_format_json: bool = False,
) -> Optional[str]:
    """Run a single Chat Completion against the given provider. Returns the
    text response or None on any failure — never raises. Lazy-imports the
    OpenAI SDK so the rule-based path keeps working when the package is
    unavailable in the runtime environment."""
    try:
        from openai import AsyncOpenAI
    except ImportError:
        logger.info("openai package not installed; skipping LLM provider %s", cfg.name)
        return None

    client_kwargs = {"api_key": cfg.api_key}
    if cfg.base_url:
        client_kwargs["base_url"] = cfg.base_url

    try:
        client = AsyncOpenAI(**client_kwargs)
        messages = [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ]
        request_kwargs = dict(
            model=cfg.model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        # Both OpenAI and Groq support response_format={"type": "json_object"}
        # for the suggester. Tolerate model rejection silently — we'll parse
        # the raw response anyway.
        if response_format_json:
            request_kwargs["response_format"] = {"type": "json_object"}

        response = await client.chat.completions.create(**request_kwargs)
        text = (response.choices[0].message.content or "").strip()
        return text or None
    except Exception as exc:  # noqa: BLE001
        logger.warning("Provider %s call failed: %s", cfg.name, exc)
        return None
