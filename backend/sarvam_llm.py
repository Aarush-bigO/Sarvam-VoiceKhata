"""Sarvam LLM Adapter for VoiceKhata.

Uses Sarvam's Chat Completions API as the primary LLM when SARVAM_API_KEY is
configured in `.env`, with automatic optional fallback to Groq (`GROQ_API_KEY`)
and clean `None` return for zero-key deterministic local startup.
"""

from __future__ import annotations

import os
from typing import Any, Optional

import httpx

_DEFAULT_SARVAM_CHAT_URL = "https://api.sarvam.ai/v1/chat/completions"


def is_sarvam_llm_configured() -> bool:
    return bool(os.getenv("SARVAM_API_KEY", "").strip())


def get_llm_status() -> dict[str, Any]:
    if is_sarvam_llm_configured():
        return {"primary": "Sarvam LLM", "configured": True}
    if os.getenv("GROQ_API_KEY", "").strip():
        return {"primary": "Groq LLM (fallback)", "configured": True}
    return {"primary": "Zero-Key Local Mode", "configured": False}


async def sarvam_chat_completion(
    messages: list[dict[str, str]],
    *,
    temperature: float = 0.65,
    max_tokens: int = 220,
    json_mode: bool = False,
    timeout_s: float = 10.0,
) -> Optional[str]:
    """Call Sarvam Chat API first; fall back to Groq if Sarvam key missing/fails."""
    sarvam_key = os.getenv("SARVAM_API_KEY", "").strip()
    if sarvam_key:
        url = os.getenv("SARVAM_CHAT_URL", _DEFAULT_SARVAM_CHAT_URL).strip() or _DEFAULT_SARVAM_CHAT_URL
        model = os.getenv("SARVAM_CHAT_MODEL", "sarvam-m").strip() or "sarvam-m"
        payload: dict[str, Any] = {
            "model": model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}
        try:
            async with httpx.AsyncClient(timeout=timeout_s) as client:
                r = await client.post(
                    url,
                    headers={"api-subscription-key": sarvam_key, "Content-Type": "application/json"},
                    json=payload,
                )
                if r.status_code == 200:
                    content = (r.json()["choices"][0]["message"]["content"] or "").strip()
                    if content:
                        return content
        except Exception:
            pass

    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    if groq_key:
        model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()
        payload = {
            "model": model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}
        try:
            async with httpx.AsyncClient(timeout=timeout_s) as client:
                r = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {groq_key}"},
                    json=payload,
                )
                if r.status_code == 200:
                    content = (r.json()["choices"][0]["message"]["content"] or "").strip()
                    if content:
                        return content
        except Exception:
            pass

    return None
