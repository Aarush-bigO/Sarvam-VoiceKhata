"""Module 4: WhatsApp Voice-Note Webhook Router.

Receives transcribed or simulated WhatsApp `.ogg` voice notes from the Node
Baileys + ffmpeg Opus bridge (`whatsapp_bridge/`), parses Khata entries using
VoiceKhata's existing Hinglish parser, and synthesizes a native voice-note reply
with Sarvam's latest TTS model (when configured).
"""

from __future__ import annotations

import base64
import os
from typing import Any, Literal, Optional

import httpx
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field

from sarvam_tts import get_sarvam_status, synthesize_sarvam_tts
from voice_processor import fallback_parse, generate_voice_response

router = APIRouter(prefix="/api/whatsapp", tags=["WhatsApp Voice Bot"])


class WhatsAppVoiceNoteReq(BaseModel):
    sender: str = Field(default="91XXXXXXXXXX", max_length=32)
    transcript: str = Field(..., min_length=1, max_length=1200)
    language: Literal["hi-IN", "en-IN"] = "hi-IN"
    include_audio: bool = True


@router.get("/status")
def whatsapp_status():
    return {
        "bridge_dir": "whatsapp_bridge/",
        "pipeline": "WhatsApp .ogg (Opus) -> ffmpeg -> STT -> VoiceKhata NLU -> Sarvam's latest TTS model -> Opus voice reply",
        "tts": get_sarvam_status(),
        "ready_for_qr": True,
    }


SMB_KEYTERMS = [
    "udhaar", "vasooli", "GSTR-3B", "HSN", "GSTIN", "IFSC", "UPI", "OTP", "MPIN",
    "digital arrest", "khata", "invoice", "settlement", "payout", "Swiggy", "Zomato",
    "Blinkit", "Razorpay", "medicine", "prescription", "appointment", "retainer",
    "rupaye", "baki", "jama", "order", "restock",
]


async def _transcribe_with_sarvam_or_groq(
    audio_bytes: bytes, filename: str, language: str = "hi-IN"
) -> tuple[Optional[str], str, Optional[float], Optional[str]]:
    """Try Sarvam STT first with domain keyterm prompting (preserves language_probability per LiveKit #5829)."""
    safe_lang = language.strip() if language and language.strip() not in ("None", "null") else "hi-IN"
    sarvam_key = os.getenv("SARVAM_API_KEY", "").strip()
    if sarvam_key:
        stt_url = os.getenv("SARVAM_STT_URL", "https://api.sarvam.ai/speech-to-text").strip()
        if stt_url.lower().startswith("https://"):
            try:
                async with httpx.AsyncClient(timeout=20.0) as client:
                    r = await client.post(
                        stt_url,
                        headers={"api-subscription-key": sarvam_key},
                        data={
                            "language_code": safe_lang,
                            "model": os.getenv("SARVAM_STT_MODEL", "saaras:v4"),
                            "with_diarization": "false",
                            "keyterms": ",".join(SMB_KEYTERMS),
                        },
                        files={"file": (filename, audio_bytes, "audio/ogg")},
                    )
                    if r.status_code == 200:
                        data = r.json()
                        transcript = (data.get("transcript") or "").strip()
                        prob = data.get("language_probability")
                        det_lang = data.get("language_code")
                        if transcript and transcript.lower() not in ("(no speech detected)", "[silence]"):
                            return transcript, "sarvam-stt-keyterms", prob, det_lang
            except Exception:
                pass

    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    if groq_key:
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                r = await client.post(
                    "https://api.groq.com/openai/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {groq_key}"},
                    data={"model": "whisper-large-v3-turbo", "language": "hi" if safe_lang.startswith("hi") else "en"},
                    files={"file": (filename, audio_bytes, "audio/ogg")},
                )
                if r.status_code == 200:
                    transcript = (r.json().get("text") or "").strip()
                    if transcript:
                        return transcript, "groq-whisper", None, safe_lang
        except Exception:
            pass

    return None, "unconfigured", None, None


@router.post("/transcribe")
async def transcribe_voice_note(
    file: UploadFile = File(...),
    language: str = Form(default="hi-IN"),
):
    """Live STT hook for WhatsApp `.ogg`/`.wav`/`.mp3` voice notes."""
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio upload")
    transcript, provider, lang_prob, detected_lang = await _transcribe_with_sarvam_or_groq(
        raw, file.filename or "voice.ogg", language=language
    )
    if not transcript:
        raise HTTPException(
            status_code=503,
            detail="No STT key configured. Set SARVAM_API_KEY or GROQ_API_KEY in .env for live WhatsApp voice transcription.",
        )
    return {
        "transcript": transcript,
        "provider": provider,
        "language": detected_lang or language,
        "language_probability": lang_prob,
    }


@router.post("/voice-note")
async def process_whatsapp_voice_note(req: WhatsAppVoiceNoteReq):
    text = req.transcript.strip()
    # Fix cookbook #317: reject silence/junk tokens before wasting LLM/TTS credits
    if len(text) < 2 or text.lower() in ("(no speech detected)", "[silence]", "[inaudible]"):
        raise HTTPException(status_code=422, detail="Empty or inaudible voice note transcript")
    parsed = fallback_parse(text)
    reply_text = await generate_voice_response(parsed, req.language)

    audio_b64: Optional[str] = None
    voice_label = "text-only"
    if req.include_audio:
        sarvam_res = await synthesize_sarvam_tts(reply_text, persona_id="Riya", language_code=req.language)
        if sarvam_res:
            wav_bytes, voice_label = sarvam_res
            audio_b64 = base64.b64encode(wav_bytes).decode("ascii")

    return {
        "sender": req.sender,
        "transcript": text,
        "parsed_intent": parsed,
        "reply_text": reply_text,
        "reply_voice": voice_label,
        "engine_label": (
            "Sarvam's latest TTS model"
            if audio_b64
            else "Reply text ready (add SARVAM_API_KEY in .env for voice note audio)"
        ),
        "audio_base64": audio_b64,
        "mime_type": "audio/wav" if audio_b64 else None,
        "ffmpeg_opus_cmd": "ffmpeg -i reply.wav -c:a libopus -b:a 32k -vbr on reply.ogg",
    }
