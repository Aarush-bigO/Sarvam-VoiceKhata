"""Bharat Bridge — Translate & Speak customer messages across 10+ Indian languages.

Chains Sarvam Translate (`mayura:v1`) directly into Sarvam's latest TTS model so any
retail shop, pharmacy, cafe, clinic, or B2B team can speak Hindi/English and reply
in a customer's native Indian language with one tap.
"""

from __future__ import annotations

import base64
import os
import time
from typing import Literal, Optional

import httpx
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field

from sarvam_translate import TRANSLATE_LANGUAGES, get_translate_status, translate_text_sarvam
from sarvam_tts import synthesize_sarvam_tts

router = APIRouter(prefix="/api/translate", tags=["Bharat Bridge Translate"])

TRANSLATE_PRESETS = [
    {
        "id": "bill_paid",
        "sector": "Retail",
        "label": "Payment Received",
        "text": "Namaste! Aapka bill ₹1,850 UPI se jama ho gaya hai. Dhanyavaad.",
    },
    {
        "id": "rx_ready",
        "sector": "Medical",
        "label": "Medicine Ready",
        "text": "Aapka dawai order ready hai. Kripya shaam 6 baje tak collect kar lijiye.",
    },
    {
        "id": "cafe_order",
        "sector": "Cafe",
        "label": "Order Ready",
        "text": "Aapka fresh order ready hai, counter par collect kar sakte hain. Enjoy!",
    },
    {
        "id": "clinic_appt",
        "sector": "Clinic",
        "label": "Appointment Reminder",
        "text": "Reminder: Aapki appointment kal subah 11 baje confirm hai. Koi change ho to reply karein.",
    },
    {
        "id": "b2b_invoice",
        "sector": "B2B",
        "label": "GST Invoice Notice",
        "text": "Invoice #204 ₹15,500 due this Friday. GSTIN updated and payment link ready.",
    },
    {
        "id": "soundbox_upi",
        "sector": "Soundbox",
        "label": "UPI Payment Alert",
        "text": "VoiceKhata par ₹1,850 UPI se praapt hue. Dhanyavaad!",
    },
]


class TranslateSpeakReq(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000)
    target_language_code: str = Field(default="ta-IN", max_length=16)
    source_language_code: str = Field(default="auto", max_length=16)
    mode: Literal["formal", "modern-colloquial", "classic-colloquial", "code-mixed"] = "formal"
    preset_id: Optional[str] = Field(default=None, max_length=40)
    speak: bool = True
    sample_rate: Literal[8000, 24000] = 24000
    persona_id: str = Field(default="Riya", max_length=32)


@router.get("/status")
def translate_status():
    return {
        "translate": get_translate_status(),
        "languages": TRANSLATE_LANGUAGES,
        "presets": TRANSLATE_PRESETS,
    }


@router.post("/speak")
async def translate_and_speak(req: TranslateSpeakReq):
    cleaned = req.text.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Text is required.")

    tr = await translate_text_sarvam(
        cleaned,
        req.target_language_code,
        source_language_code=req.source_language_code,
        mode=req.mode,
        preset_id=req.preset_id,
    )

    audio_b64: Optional[str] = None
    voice_label: Optional[str] = None
    if req.speak and tr["translated_text"]:
        tts_res = await synthesize_sarvam_tts(
            tr["translated_text"],
            persona_id=req.persona_id,
            language_code=tr["target_language_code"],
            sample_rate=req.sample_rate,
        )
        if tts_res:
            wav_bytes, voice_label = tts_res
            audio_b64 = base64.b64encode(wav_bytes).decode("ascii")

    return {
        **tr,
        "tts_synthesized": bool(audio_b64),
        "tts_voice": voice_label,
        "audio_base64": audio_b64,
        "mime_type": "audio/wav" if audio_b64 else None,
    }


@router.post("/voice-interpret")
async def voice_interpret(
    file: UploadFile = File(...),
    source_language_code: str = Form(default="auto"),
    target_language_code: str = Form(default="ta-IN"),
    mode: str = Form(default="formal"),
    sample_rate: int = Form(default=24000),
    persona_id: str = Form(default="Riya"),
):
    """Live 2-way voice interpreter: browser WebM/Opus or WAV -> Sarvam STT -> Translate -> TTS."""
    t_total = time.perf_counter()
    raw_audio = await file.read()
    if not raw_audio:
        raise HTTPException(status_code=400, detail="Empty audio recording.")
    if len(raw_audio) > 5_000_000:
        raise HTTPException(status_code=413, detail="Recording exceeds 5 MB limit (keep clips under 30s).")

    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Live voice interpretation requires SARVAM_API_KEY in backend/.env.",
        )

    stt_url = os.getenv("SARVAM_STT_URL", "https://api.sarvam.ai/speech-to-text").strip()
    if not stt_url.lower().startswith("https://"):
        raise HTTPException(status_code=500, detail="Insecure STT URL rejected.")

    filename = file.filename or "recording.webm"
    content_type = file.content_type or "audio/webm"
    stt_data: dict[str, str] = {
        "model": os.getenv("SARVAM_STT_MODEL", "saaras:v4"),
        "mode": "transcribe",
    }
    if source_language_code and source_language_code != "auto":
        stt_data["language_code"] = source_language_code

    t_stt = time.perf_counter()
    transcript = ""
    detected_lang = source_language_code
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            r = await client.post(
                stt_url,
                headers={"api-subscription-key": api_key},
                files={"file": (filename, raw_audio, content_type)},
                data=stt_data,
            )
        if r.status_code != 200:
            raise HTTPException(status_code=502, detail=f"STT failed with HTTP {r.status_code}.")
        payload = r.json()
        transcript = (payload.get("transcript") or "").strip()
        detected_lang = (payload.get("language_code") or source_language_code or "auto").strip()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"STT error: {type(exc).__name__}") from exc
    stt_ms = round((time.perf_counter() - t_stt) * 1000.0, 1)

    if not transcript or transcript.lower() in ("(no speech detected)", "[silence]"):
        raise HTTPException(status_code=422, detail="No clear speech detected — try speaking a little closer to the mic.")

    tr = await translate_text_sarvam(
        transcript,
        target_language_code,
        source_language_code=detected_lang if detected_lang != "auto" else "auto",
        mode=mode,
    )

    t_tts = time.perf_counter()
    sr = 8000 if int(sample_rate) == 8000 else 24000
    audio_b64: Optional[str] = None
    voice_label: Optional[str] = None
    if tr["translated_text"]:
        tts_res = await synthesize_sarvam_tts(
            tr["translated_text"],
            persona_id=persona_id,
            language_code=tr["target_language_code"],
            sample_rate=sr,
        )
        if tts_res:
            wav_bytes, voice_label = tts_res
            audio_b64 = base64.b64encode(wav_bytes).decode("ascii")
    tts_ms = round((time.perf_counter() - t_tts) * 1000.0, 1)

    return {
        "transcript": transcript,
        "source_language_code": detected_lang,
        "translated_text": tr["translated_text"],
        "target_language_code": tr["target_language_code"],
        "stt_ms": stt_ms,
        "translate_ms": tr["latency_ms"],
        "tts_ms": tts_ms,
        "total_ms": round((time.perf_counter() - t_total) * 1000.0, 1),
        "live": tr["live"],
        "engine": tr["engine"],
        "tts_synthesized": bool(audio_b64),
        "tts_voice": voice_label,
        "audio_base64": audio_b64,
        "mime_type": "audio/wav" if audio_b64 else None,
    }
