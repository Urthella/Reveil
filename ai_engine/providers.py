"""LLM provider adapters for the Reveil AI engine.

Three live providers + a deterministic fallback:
- Claude (Anthropic SDK)
- OpenAI (Chat Completions)
- Groq (OpenAI-compatible Chat Completions)
- Rule (deterministic, in feedback.py — used when every provider misses)

OpenAI and Groq share the same wire format (Groq's LPU API is OpenAI-
compatible), so the same SDK works with a different base_url. Claude
uses its own Messages API via the `anthropic` package.

The engine tries providers in the order configured via LLM_PROVIDER_ORDER
(default: "claude,openai,groq") and falls back to rule-based when every
provider either lacks an API key or returns an error.

Environment variables:
- ANTHROPIC_API_KEY     — Claude key
- ANTHROPIC_MODEL       — defaults to "claude-haiku-4-5"
- OPENAI_API_KEY        — OpenAI key
- OPENAI_MODEL          — defaults to "gpt-4o-mini"
- GROQ_API_KEY          — Groq key (free tier at console.groq.com)
- GROQ_MODEL            — defaults to "llama-3.1-8b-instant" — 5× the TPM
                          quota of llama-3.3-70b-versatile and ~3× faster;
                          plenty for 2–3-sentence motivational output.
                          Override to "llama-3.3-70b-versatile" for harder
                          tasks like the habit-suggester / intent parsing.
- GROQ_BASE_URL         — defaults to "https://api.groq.com/openai/v1"
- LLM_PROVIDER_ORDER    — comma-separated, e.g. "groq,claude,openai" to
                          prefer Groq's free tier first.
"""
from __future__ import annotations

import logging
import os
from dataclasses import dataclass
from typing import List, Literal, Optional

logger = logging.getLogger("reveil.ai.providers")

ProviderName = Literal["claude", "openai", "groq"]


@dataclass
class ProviderConfig:
    name: ProviderName
    api_key: Optional[str]
    base_url: Optional[str]
    model: str

    @property
    def configured(self) -> bool:
        return bool(self.api_key)


def _claude_config() -> ProviderConfig:
    return ProviderConfig(
        name="claude",
        api_key=os.getenv("ANTHROPIC_API_KEY"),
        base_url=None,  # Anthropic SDK manages its own host
        model=os.getenv("ANTHROPIC_MODEL", "claude-haiku-4-5"),
    )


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


_ALL_NAMES: tuple[ProviderName, ...] = ("claude", "openai", "groq")


def _provider_order() -> List[ProviderName]:
    raw = os.getenv("LLM_PROVIDER_ORDER", "claude,openai,groq")
    parts = [p.strip().lower() for p in raw.split(",") if p.strip()]
    seen: set[str] = set()
    out: List[ProviderName] = []
    for p in parts:
        if p in _ALL_NAMES and p not in seen:
            seen.add(p)
            out.append(p)  # type: ignore[arg-type]
    if not out:
        out = list(_ALL_NAMES)
    return out


def configured_providers() -> List[ProviderConfig]:
    """Returns provider configs in priority order, omitting unconfigured ones."""
    by_name = {
        "claude": _claude_config(),
        "openai": _openai_config(),
        "groq": _groq_config(),
    }
    return [by_name[name] for name in _provider_order() if by_name[name].configured]


def provider_status() -> dict:
    """Health/status snapshot for the root endpoint."""
    order = _provider_order()
    return {
        "order": order,
        "claude": _claude_config().configured,
        "openai": _openai_config().configured,
        "groq": _groq_config().configured,
        "active": [p.name for p in configured_providers()],
    }


async def _chat_complete_claude(
    cfg: ProviderConfig,
    system: str,
    user: str,
    *,
    temperature: float,
    max_tokens: int,
) -> Optional[str]:
    """Claude uses its own Messages API. Pull text blocks out of the
    structured response. The anthropic package is lazy-imported so the
    rule-based path keeps working when the SDK isn't installed."""
    try:
        from anthropic import AsyncAnthropic
    except ImportError:
        logger.info("anthropic package not installed; skipping Claude provider")
        return None

    try:
        client = AsyncAnthropic(api_key=cfg.api_key)
        response = await client.messages.create(
            model=cfg.model,
            max_tokens=max_tokens,
            temperature=temperature,
            system=system,
            messages=[{"role": "user", "content": user}],
        )
        for block in response.content:
            if getattr(block, "type", None) == "text":
                text = (block.text or "").strip()
                if text:
                    return text
        return None
    except Exception as exc:  # noqa: BLE001
        logger.warning("Provider claude call failed: %s", exc)
        return None


async def _chat_complete_openai_compat(
    cfg: ProviderConfig,
    system: str,
    user: str,
    *,
    temperature: float,
    max_tokens: int,
    response_format_json: bool,
) -> Optional[str]:
    """OpenAI + Groq path. Same SDK, different base_url."""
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
        request_kwargs = dict(
            model=cfg.model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            temperature=temperature,
            max_tokens=max_tokens,
        )
        if response_format_json:
            request_kwargs["response_format"] = {"type": "json_object"}

        response = await client.chat.completions.create(**request_kwargs)
        text = (response.choices[0].message.content or "").strip()
        return text or None
    except Exception as exc:  # noqa: BLE001
        logger.warning("Provider %s call failed: %s", cfg.name, exc)
        return None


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
    text response or None on any failure — never raises. Dispatches to the
    Anthropic SDK for Claude or the OpenAI-compatible SDK for OpenAI/Groq."""
    if cfg.name == "claude":
        # Claude doesn't support OpenAI's response_format={"type":"json_object"};
        # the suggester accepts plain-text JSON via the tolerant parser, so we
        # ignore response_format_json here.
        return await _chat_complete_claude(
            cfg, system, user, temperature=temperature, max_tokens=max_tokens
        )
    return await _chat_complete_openai_compat(
        cfg, system, user,
        temperature=temperature,
        max_tokens=max_tokens,
        response_format_json=response_format_json,
    )
