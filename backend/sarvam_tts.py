"""Sarvam TTS Adapter for VoiceKhata.

Uses Sarvam's latest TTS model when SARVAM_API_KEY (and optional SARVAM_TTS_MODEL)
are provided in .env. Falls back gracefully (returns None) so local development
works zero-key with Edge Neural / Kokoro-82M.

Note: Never hardcode internal preview model IDs or preview docs URLs here.
Configure them strictly through environment variables in .env (gitignored).
"""

from __future__ import annotations

import base64
import os
import re
from typing import Any, Optional

import httpx

_DEFAULT_TTS_URL = "https://api.sarvam.ai/text-to-speech"

# Persona -> default Sarvam speaker voice & prosody tuning
PERSONA_SARVAM_MAP: dict[str, dict[str, Any]] = {
    "Riya": {"speaker": "meera", "pace": 1.0, "pitch": 0.0, "loudness": 1.25},
    "Chetana": {"speaker": "pavithra", "pace": 1.05, "pitch": 0.05, "loudness": 1.2},
    "Kabir": {"speaker": "arvind", "pace": 0.96, "pitch": -0.05, "loudness": 1.3},
    "Meera": {"speaker": "maitreyi", "pace": 0.98, "pitch": 0.0, "loudness": 1.2},
    "Kalpana": {"speaker": "amartya", "pace": 0.94, "pitch": -0.03, "loudness": 1.25},
    # Drama / Arena / Scam Shield extra voices
    "Scammer": {"speaker": "arvind", "pace": 1.12, "pitch": -0.08, "loudness": 1.35},
    "Coach": {"speaker": "meera", "pace": 0.95, "pitch": 0.0, "loudness": 1.25},
    "Narrator": {"speaker": "amartya", "pace": 0.92, "pitch": -0.04, "loudness": 1.25},
    "Debater": {"speaker": "arvind", "pace": 1.04, "pitch": 0.0, "loudness": 1.3},
}

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")


def is_sarvam_configured() -> bool:
    """Return True if SARVAM_API_KEY is set in the environment."""
    return bool(os.getenv("SARVAM_API_KEY", "").strip())


SUPPORTED_LANGUAGES: list[dict[str, str]] = [
    {"code": "hi-IN", "label": "Hindi"},
    {"code": "bn-IN", "label": "Bengali"},
    {"code": "ta-IN", "label": "Tamil"},
    {"code": "te-IN", "label": "Telugu"},
    {"code": "mr-IN", "label": "Marathi"},
    {"code": "gu-IN", "label": "Gujarati"},
    {"code": "kn-IN", "label": "Kannada"},
    {"code": "ml-IN", "label": "Malayalam"},
    {"code": "od-IN", "label": "Odia"},
    {"code": "pa-IN", "label": "Punjabi"},
]

_URL_RE = re.compile(r"https?://\S+")
_MULTI_SPACE_RE = re.compile(r"\s+")
_MD_RE = re.compile(r"[*_`#~]+")


def _clean_text_for_tts(text: str) -> str:
    """Guard against messy text, markdown, URLs, and clipped extra-long strings."""
    cleaned = _URL_RE.sub(" ", text)
    cleaned = _MD_RE.sub("", cleaned)
    cleaned = cleaned.replace("₹", "rupaye ")
    cleaned = _MULTI_SPACE_RE.sub(" ", cleaned).strip()
    return cleaned[:900]


def get_sarvam_status() -> dict[str, Any]:
    """Safe public status metadata (never exposes keys or internal model IDs)."""
    configured = is_sarvam_configured()
    return {
        "configured": configured,
        "engine_label": "Sarvam's latest TTS model" if configured else "Fallback (Edge Neural / Kokoro-82M)",
        "has_custom_model": bool(os.getenv("SARVAM_TTS_MODEL", "").strip()),
        "default_language": os.getenv("SARVAM_DEFAULT_LANG", "hi-IN").strip() or "hi-IN",
        "languages": SUPPORTED_LANGUAGES,
    }


def _infer_language_code(text: str, explicit_lang: Optional[str] = None) -> str:
    if explicit_lang:
        return explicit_lang
    default_lang = os.getenv("SARVAM_DEFAULT_LANG", "hi-IN").strip() or "hi-IN"
    if _DEVANAGARI_RE.search(text):
        return "hi-IN"
    return default_lang


async def synthesize_sarvam_tts(
    text: str,
    persona_id: str = "Riya",
    *,
    language_code: Optional[str] = None,
    speaker: Optional[str] = None,
    pace: Optional[float] = None,
    pitch: Optional[float] = None,
    loudness: Optional[float] = None,
    sample_rate: int = 24000,
    timeout_s: float = 12.0,
) -> Optional[tuple[bytes, str]]:
    """Call Sarvam's latest TTS model and return (wav_bytes, voice_label), or None on fallback.

    Accepts audio returned as base64 in JSON (`audios: [...]`) or raw audio bytes.
    """
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key:
        return None

    cleaned = _clean_text_for_tts(text)
    if not cleaned:
        return None

    url = os.getenv("SARVAM_TTS_URL", _DEFAULT_TTS_URL).strip() or _DEFAULT_TTS_URL
    model_id = os.getenv("SARVAM_TTS_MODEL", "").strip()
    profile = PERSONA_SARVAM_MAP.get(persona_id, PERSONA_SARVAM_MAP["Riya"])

    chosen_speaker = (speaker or os.getenv("SARVAM_DEFAULT_SPEAKER", "") or profile["speaker"]).strip()
    target_lang = _infer_language_code(cleaned, language_code)

    payload: dict[str, Any] = {
        "inputs": [cleaned],
        "target_language_code": target_lang,
        "speaker": chosen_speaker,
        "pace": pace if pace is not None else profile["pace"],
        "pitch": pitch if pitch is not None else profile["pitch"],
        "loudness": loudness if loudness is not None else profile["loudness"],
        "speech_sample_rate": sample_rate,
        "enable_preprocessing": True,
    }
    if model_id:
        payload["model"] = model_id

    headers = {
        "api-subscription-key": api_key,
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            resp = await client.post(url, json=payload, headers=headers)
            if resp.status_code != 200:
                return None

            content_type = resp.headers.get("content-type", "")
            if content_type.startswith("audio/"):
                raw = resp.content
                return (raw, f"sarvam:{chosen_speaker}") if raw else None

            data = resp.json()
            audios = data.get("audios") or []
            if audios and isinstance(audios[0], str):
                raw = base64.b64decode(audios[0])
                return (raw, f"sarvam:{chosen_speaker}") if raw else None

            audio_b64 = data.get("audio")
            if isinstance(audio_b64, str) and audio_b64:
                raw = base64.b64decode(audio_b64)
                return (raw, f"sarvam:{chosen_speaker}") if raw else None
    except Exception:
        return None

    return None
