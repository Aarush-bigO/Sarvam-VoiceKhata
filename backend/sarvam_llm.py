"""Sarvam LLM Adapter for VoiceKhata (Token Factory /v2).

Uses Sarvam's Token Factory Chat Completions API (`/v2/chat/completions`) as the
primary LLM when SARVAM_API_KEY is configured in `.env`, with automatic optional
fallback to Groq (`GROQ_API_KEY`) and clean `None` return for zero-key startup.

Verified against Sarvam's Dec 2026 provider repos (`openclaw` / `pi-sarvam-provider`):
- Default endpoint: `https://api.sarvam.ai/v2/chat/completions`
- Voice-agent default model: `sarvam-105b-conversations` (32K window, low-latency)
- `x-session-affinity` header routes multi-turn sessions to the same replica for prompt cache hits
- `supportsDeveloperRole: false` -> rewrites any `developer` role message to `system`
- Never sends `reasoning_effort: "none"` on tool-calling flows (NamasteParent #9)
- Guards HTTP 200 `content: null` when reasoning exhausts `max_tokens` (cookbook #317)
"""

from __future__ import annotations

import os
from typing import Any, Optional

import httpx

_DEFAULT_SARVAM_CHAT_URL = "https://api.sarvam.ai/v2/chat/completions"


def is_sarvam_llm_configured() -> bool:
    return bool(os.getenv("SARVAM_API_KEY", "").strip())


def get_llm_status() -> dict[str, Any]:
    if is_sarvam_llm_configured():
        return {"primary": "Sarvam LLM (/v2)", "configured": True}
    if os.getenv("GROQ_API_KEY", "").strip():
        return {"primary": "Groq LLM (fallback)", "configured": True}
    return {"primary": "Zero-Key Local Mode", "configured": False}


def _normalize_messages_for_sarvam(messages: list[dict[str, str]]) -> list[dict[str, str]]:
    """Rewrite unsupported `developer` role to `system` (`supportsDeveloperRole: false`)."""
    out: list[dict[str, str]] = []
    for m in messages:
        role = m.get("role", "user")
        if role == "developer":
            role = "system"
        out.append({"role": role, "content": m.get("content", "")})
    return out


def _build_sarvam_headers(api_key: str, session_id: Optional[str] = None) -> dict[str, str]:
    headers = {
        "api-subscription-key": api_key,
        "Content-Type": "application/json",
    }
    sid = (session_id or "").strip()
    if sid:
        headers["x-session-affinity"] = sid
    return headers


async def sarvam_chat_completion(
    messages: list[dict[str, str]],
    *,
    session_id: Optional[str] = None,
    temperature: float = 0.65,
    max_tokens: int = 220,
    json_mode: bool = False,
    timeout_s: float = 10.0,
) -> Optional[str]:
    """Call Sarvam Token Factory `/v2` first; fall back to Groq if Sarvam key missing/fails."""
    sarvam_key = os.getenv("SARVAM_API_KEY", "").strip()
    if sarvam_key:
        url = os.getenv("SARVAM_CHAT_URL", _DEFAULT_SARVAM_CHAT_URL).strip() or _DEFAULT_SARVAM_CHAT_URL
        if url.lower().startswith("https://"):
            model = (
                os.getenv("SARVAM_CHAT_MODEL", "sarvam-105b-conversations").strip()
                or "sarvam-105b-conversations"
            )
            payload: dict[str, Any] = {
                "model": model,
                "messages": _normalize_messages_for_sarvam(messages),
                "temperature": temperature,
                "max_tokens": max_tokens,
            }
            if json_mode:
                payload["response_format"] = {"type": "json_object"}
            try:
                async with httpx.AsyncClient(timeout=timeout_s) as client:
                    r = await client.post(
                        url,
                        headers=_build_sarvam_headers(sarvam_key, session_id=session_id),
                        json=payload,
                    )
                    if r.status_code == 200:
                        choices = r.json().get("choices") or []
                        msg = (choices[0].get("message") or {}) if choices else {}
                        content = (msg.get("content") or "").strip()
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
                    choices = r.json().get("choices") or []
                    msg = (choices[0].get("message") or {}) if choices else {}
                    content = (msg.get("content") or "").strip()
                    if content:
                        return content
        except Exception:
            pass

    return None
