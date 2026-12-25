"""Roz Care — Family & Elder Care Warm Voice Companion Mode.

Inspired by Sarvam's community family-care patterns (warm, slow-paced regional
check-ins for parents and elders). Uses Sarvam's latest TTS model at a gentle
0.88x pace when configured.
"""

from __future__ import annotations

import base64
from typing import Literal, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from sarvam_tts import get_sarvam_status, synthesize_sarvam_tts

router = APIRouter(prefix="/api/roz-care", tags=["Roz Care"])

CARE_PRESETS: dict[str, dict[str, str]] = {
    "medicine": {
        "title": "Subah Dawai Reminder",
        "text": "Namaste {name} ji. Aaram se ek gilas gunguna paani pee lijiye aur apni subah ki dawai samay par le lijiye. Agar koi bhi takleef ho toh parivar ko turant batayein.",
    },
    "evening_check": {
        "title": "Shaam Ka Haal-Chaal",
        "text": "Good evening {name} ji. Aaj ka din kaisa raha? Thoda walk kiya kya aapne? Raat ka khana halka aur garam khayein, aur araam se soyein.",
    },
    "scam_tip": {
        "title": "Daily Safety Tip",
        "text": "{name} ji, ek zaroori baat yaad rakhiye. Koi bhi police, bank ya courier wala phone par OTP, PIN ya Aadhaar nahi maangta. Aise call par turant phone kaat dein.",
    },
    "hydration": {
        "title": "Paani & Chai Break",
        "text": "{name} ji, thoda break le lijiye. Ek gilas saaf paani peena zaroori hai. Aaram se baithein aur lambi saans lein.",
    },
}


class RozCareReq(BaseModel):
    preset_id: Literal["medicine", "evening_check", "scam_tip", "hydration"] = "medicine"
    elder_name: str = Field(default="Mata ji", min_length=1, max_length=40)
    custom_note: Optional[str] = Field(default=None, max_length=300)
    language_code: str = Field(default="hi-IN", max_length=12)
    include_audio: bool = True


@router.get("/presets")
def list_care_presets():
    return {
        "presets": [{"id": k, "title": v["title"]} for k, v in CARE_PRESETS.items()],
        "tts": get_sarvam_status(),
    }


@router.post("/message")
async def generate_care_message(req: RozCareReq):
    name = req.elder_name.strip() or "Mata ji"
    preset = CARE_PRESETS[req.preset_id]
    text = preset["text"].format(name=name)
    if req.custom_note and req.custom_note.strip():
        text = f"{text} {req.custom_note.strip()}"

    audio_b64: Optional[str] = None
    voice_label = "avatar-preview"
    if req.include_audio:
        sarvam_res = await synthesize_sarvam_tts(
            text,
            persona_id="Riya",
            language_code=req.language_code,
            pace=0.88,
            pitch=0.0,
            loudness=1.25,
        )
        if sarvam_res:
            wav_bytes, voice_label = sarvam_res
            audio_b64 = base64.b64encode(wav_bytes).decode("ascii")

    return {
        "preset_id": req.preset_id,
        "title": preset["title"],
        "text": text,
        "pace": 0.88,
        "voice_label": voice_label,
        "engine_label": (
            "Sarvam's latest TTS model (Gentle Care Pace 0.88x)"
            if audio_b64
            else "Ready for Avatar playback (add SARVAM_API_KEY in .env for studio voice)"
        ),
        "audio_base64": audio_b64,
        "mime_type": "audio/wav" if audio_b64 else None,
    }
