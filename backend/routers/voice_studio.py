"""Voice Studio — Open Creative Playground for Sarvam's latest TTS model.

Provides all 9 distinct cast voices (5 3D avatars + 4 dramatic suite roles),
10 Indian languages, inline [Audio Tags] prosody cues, speed control (0.75x–1.30x),
8 kHz phone vs 24 kHz studio toggle, WAV duration parsing, and 1-click download.

Note: Never exposes internal preview model names or URLs.
"""

from __future__ import annotations

import base64
import io
import time
import wave
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from sarvam_tts import (
    SUPPORTED_LANGUAGES,
    _clean_text_for_tts,
    _extract_audio_tag_controls,
    get_sarvam_status,
    synthesize_sarvam_tts,
)

router = APIRouter(prefix="/api/voice-studio", tags=["Voice Studio"])

STUDIO_CAST: list[dict[str, str]] = [
    {
        "id": "Riya",
        "name": "Riya",
        "voice_name": "Sanchita",
        "gender": "Female",
        "lang": "hi-IN",
        "vibe": "Warm Hinglish AI assistant",
        "sample": "[warm] Namaste! Main Riya hoon. [pause] Ask me anything, kisi bhi bhasha mein.",
    },
    {
        "id": "Chetana",
        "name": "Chetana",
        "voice_name": "Ishita",
        "gender": "Female",
        "lang": "en-IN",
        "vibe": "Bright bilingual EN-HI companion",
        "sample": "[excited] Hey there! Your order is confirmed and ready to go. [pause] Need anything else?",
    },
    {
        "id": "Kabir",
        "name": "Kabir",
        "voice_name": "Kabir",
        "gender": "Male",
        "lang": "hi-IN",
        "vibe": "Confident natural Hindi male",
        "sample": "Namaste ji, main Kabir bol raha hoon. [pause] Aaj ka summary bilkul ready hai.",
    },
    {
        "id": "Meera",
        "name": "Meera",
        "voice_name": "Shreya",
        "gender": "Female",
        "lang": "hi-IN",
        "vibe": "Composed executive voice",
        "sample": "[calm] Invoice number 204 mein HSN 1006 par 5% GST laga hai — GSTR-3B ke liye ready.",
    },
    {
        "id": "Kalpana",
        "name": "Kalpana",
        "voice_name": "Shalini",
        "gender": "Female",
        "lang": "hi-IN",
        "vibe": "Calm mentor & elder care",
        "sample": "[warm] Dheere se saans lijiye aur ek glass gunguna paani pi lijiye. [pause] Sab theek hoga.",
    },
    {
        "id": "Narrator",
        "name": "Narrator",
        "voice_name": "Ratan",
        "gender": "Male",
        "lang": "hi-IN",
        "vibe": "Velvety late-night radio host",
        "sample": "[whispers] Baarish ki halki boondein... [pause] aur shaam ki garma-garam chai.",
    },
    {
        "id": "Coach",
        "name": "Coach",
        "voice_name": "Roopa",
        "gender": "Female",
        "lang": "hi-IN",
        "vibe": "Authoritative safety & coaching",
        "sample": "[serious] Rukiye! Bank ya police kabhi phone par OTP ya UPI PIN nahi maangta.",
    },
    {
        "id": "Scammer",
        "name": "Scammer",
        "voice_name": "Tarun",
        "gender": "Male",
        "lang": "hi-IN",
        "vibe": "Urgent high-energy sales/alert",
        "sample": "[excited] Jaldi verify karein! [pause] Is drill mein dekhiye aap scam pakad paate hain ya nahi.",
    },
    {
        "id": "Debater",
        "name": "Debater",
        "voice_name": "Aditya",
        "gender": "Male",
        "lang": "hi-IN",
        "vibe": "Sharp negotiation sparring",
        "sample": "Rate kam nahi hoga — [pause] pehle quality, speed aur real numbers compare kijiye.",
    },
]

_VALID_CAST_IDS = {c["id"] for c in STUDIO_CAST}


def _wav_duration_s(wav_bytes: bytes) -> float:
    try:
        with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
            frames = wf.getnframes()
            rate = wf.getframerate()
            return round(frames / float(rate), 2) if rate > 0 else 0.0
    except Exception:
        return 0.0


class StudioSynthReq(BaseModel):
    text: str = Field(..., min_length=1, max_length=1200)
    persona_id: str = Field(default="Riya", max_length=32)
    language_code: str = Field(default="hi-IN", max_length=16)
    pace: Optional[float] = Field(default=None, ge=0.75, le=1.30)
    sample_rate: Literal[8000, 24000] = 24000
    dict_id: Optional[str] = Field(default=None, max_length=64)


@router.get("/cast")
def list_studio_cast():
    return {
        "cast": STUDIO_CAST,
        "languages": SUPPORTED_LANGUAGES + [{"code": "en-IN", "label": "English (India)"}],
        "audio_tags": ["[warm]", "[excited]", "[whispers]", "[pause]", "[laughs]", "[sighs]", "[calm]", "[serious]"],
        "tts": get_sarvam_status(),
    }


@router.post("/synthesize")
async def synthesize_studio_clip(req: StudioSynthReq):
    raw_text = req.text.strip()
    if not raw_text:
        raise HTTPException(status_code=400, detail="Text is required.")
    persona_id = req.persona_id if req.persona_id in _VALID_CAST_IDS else "Riya"
    cleaned_raw = _clean_text_for_tts(raw_text)
    prepared, tag_pace = _extract_audio_tag_controls(cleaned_raw)
    if not prepared:
        raise HTTPException(status_code=422, detail="No speakable text found after cleaning.")

    effective_pace = req.pace if req.pace is not None else tag_pace
    t0 = time.perf_counter()
    res = await synthesize_sarvam_tts(
        raw_text,
        persona_id=persona_id,
        language_code=req.language_code,
        pace=effective_pace,
        sample_rate=req.sample_rate,
        dict_id=req.dict_id,
    )
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)

    if not res:
        return {
            "synthesized": False,
            "persona_id": persona_id,
            "language_code": req.language_code,
            "sample_rate": req.sample_rate,
            "prepared_text": prepared,
            "chars": len(prepared),
            "ttfb_ms": elapsed_ms,
            "duration_s": 0.0,
            "voice_label": None,
            "engine_label": "Fallback (Add SARVAM_API_KEY in backend/.env for studio WAV)",
            "audio_base64": None,
            "mime_type": None,
        }

    wav_bytes, voice_label = res
    return {
        "synthesized": True,
        "persona_id": persona_id,
        "language_code": req.language_code,
        "sample_rate": req.sample_rate,
        "prepared_text": prepared,
        "chars": len(prepared),
        "ttfb_ms": elapsed_ms,
        "duration_s": _wav_duration_s(wav_bytes),
        "voice_label": voice_label,
        "engine_label": f"Sarvam's latest TTS model ({req.sample_rate // 1000} kHz)",
        "audio_base64": base64.b64encode(wav_bytes).decode("ascii"),
        "mime_type": "audio/wav",
    }
