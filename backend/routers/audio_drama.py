"""Module 2: Desi Radio-Drama Studio.

Turns a daily Khata recap, financial literacy lesson, folk tale, or custom prompt
into an emotion-tagged multi-voice script with ambient soundscape mixing (rain,
bazaar, train, temple_bell, quiet). Produces a downloadable transcript + mixed
ambient-ready WAV audio track (using Sarvam's latest TTS model when configured,
and clean pure-Python procedural ambience fallback with zero external deps).
"""

from __future__ import annotations

import base64
import io
import math
import os
import random
import struct
import wave
from typing import Any, Literal, Optional

import httpx
from fastapi import APIRouter, File, Form, UploadFile
from pydantic import BaseModel, Field

from sarvam_llm import sarvam_chat_completion
from sarvam_tts import get_sarvam_status, synthesize_sarvam_tts

router = APIRouter(prefix="/api/radio-drama", tags=["Desi Radio-Drama Studio"])

AmbienceType = Literal["rain", "bazaar", "train", "temple_bell", "quiet"]

AMBIENCE_PRESETS = [
    {"id": "rain", "label": "Monsoon Rain", "hint": "Soft chai-shop rain bed"},
    {"id": "bazaar", "label": "Morning Bazaar", "hint": "Warm muffled market hum"},
    {"id": "train", "label": "Night Train", "hint": "Gentle rhythmic chug"},
    {"id": "temple_bell", "label": "Subah Ghanti", "hint": "Calm resonant bell chimes"},
    {"id": "quiet", "label": "Studio Quiet", "hint": "Zero background ambience"},
]

STORY_TEMPLATES: dict[str, dict[str, Any]] = {
    "khata_recap": {
        "title": "Aaj Ki Dukaan — Evening Khata Show",
        "ambience": "rain",
        "lines": [
            {"speaker": "Narrator", "emotion": "warm", "text": "Baarish ki halki boondein aur shaam ki garma-garam chai... aaiye sunte hain aaj ke khata ka nichod."},
            {"speaker": "Riya", "emotion": "excited", "text": "Aaj dukaan par bikri zabardast rahi! Cash aur UPI dono ne milkar badhiya momentum diya."},
            {"speaker": "Kabir", "emotion": "calm", "text": "Bilkul, bas teen purane udhaar customers ko kal subah polite WhatsApp reminder bhej dete hain."},
            {"speaker": "Riya", "emotion": "smile", "text": "Done! Aur haan, GST ready entry lock hai — ab shaanti se dukaan band karte hain."},
        ],
    },
    "financial_story": {
        "title": "Chhoti Bachat, Bada Sahara",
        "ambience": "temple_bell",
        "lines": [
            {"speaker": "Narrator", "emotion": "reflective", "text": "Har subah ghanti ki awaaz ke saath Sunita ji apna galla kholti thi — aur ek chhoti si aadat unka bharosa bani."},
            {"speaker": "Meera", "emotion": "encouraging", "text": "Didi, roz ke sirf 200 rupaye alag rakhne se mahine mein 6,000 ka emergency fund ban jata hai."},
            {"speaker": "Kabir", "emotion": "surprised", "text": "Sach mein? Matlab agle tyohaar par stock ke liye mehenga udhaar lene ki zaroorat hi nahi!"},
            {"speaker": "Narrator", "emotion": "warm", "text": "Yahi toh asli munafa hai — hisaab saaf ho, aur neend bhi pakki."},
        ],
    },
    "folk_tale": {
        "title": "Railgaadi Aur Do Vyapari",
        "ambience": "train",
        "lines": [
            {"speaker": "Narrator", "emotion": "dramatic", "text": "Raat ki mail gaadi ki dhadkan ke beech, do vyapari apni bahi-khata khol kar baithe the."},
            {"speaker": "Kabir", "emotion": "curious", "text": "Bhai, itne saalon mein aapka ek bhi paisa doobta kaise nahi?"},
            {"speaker": "Riya", "emotion": "confident", "text": "Simple rule hai — zubaan se pakke, aur entry usi pal awaaz se likh lo. Bhoolna hi asli nuksaan hai."},
            {"speaker": "Narrator", "emotion": "calm", "text": "Gaadi aage badh gayi, par yeh seekh har safar mein saath rahi."},
        ],
    },
}


class DramaScriptReq(BaseModel):
    topic: str = Field(default="", max_length=600)
    template_id: Literal["khata_recap", "financial_story", "folk_tale", "custom"] = "khata_recap"
    ambience: AmbienceType = "rain"
    language: Literal["hi-IN", "en-IN"] = "hi-IN"


class DramaLine(BaseModel):
    speaker: str = Field(..., min_length=1, max_length=32)
    emotion: str = Field(default="warm", max_length=32)
    text: str = Field(..., min_length=1, max_length=500)


class RenderDramaReq(BaseModel):
    title: str = Field(default="VoiceKhata Radio Drama", max_length=120)
    ambience: AmbienceType = "rain"
    lines: list[DramaLine] = Field(..., min_length=1, max_length=12)
    mix_level: float = Field(default=0.18, ge=0.0, le=0.5)


def _generate_ambience_samples(ambience: AmbienceType, n_samples: int, sr: int = 24000) -> list[float]:
    if ambience == "quiet" or n_samples <= 0:
        return [0.0] * n_samples
    rng = random.Random(42)
    out = [0.0] * n_samples
    lp = 0.0
    if ambience == "rain":
        for i in range(n_samples):
            white = rng.uniform(-1.0, 1.0)
            lp = 0.90 * lp + 0.10 * white
            out[i] = lp * 0.55
    elif ambience == "bazaar":
        for i in range(n_samples):
            t = i / sr
            hum = 0.18 * math.sin(2 * math.pi * 110 * t) + 0.12 * math.sin(2 * math.pi * 165 * t)
            white = rng.uniform(-1.0, 1.0)
            lp = 0.96 * lp + 0.04 * white
            out[i] = (hum + lp * 0.7) * 0.45
    elif ambience == "train":
        for i in range(n_samples):
            t = i / sr
            beat = (t * 2.2) % 1.0
            chug = 0.9 if (0.0 <= beat < 0.07 or 0.18 <= beat < 0.25) else 0.15
            lp = 0.92 * lp + 0.08 * rng.uniform(-1.0, 1.0)
            out[i] = lp * chug * 0.65
    elif ambience == "temple_bell":
        bell_interval = int(3.4 * sr)
        for i in range(n_samples):
            pos = i % bell_interval
            t = pos / sr
            env = math.exp(-t * 1.45)
            out[i] = env * (
                0.45 * math.sin(2 * math.pi * 528 * t)
                + 0.22 * math.sin(2 * math.pi * 1056 * t)
                + 0.10 * math.sin(2 * math.pi * 1584 * t)
            )
    return out


def _encode_wav_pcm16(samples: list[float], sr: int = 24000) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        frames = bytearray()
        for s in samples:
            clamped = max(-0.98, min(0.98, s))
            frames.extend(struct.pack("<h", int(clamped * 32767)))
        wf.writeframes(bytes(frames))
    return buf.getvalue()


def _parse_wav_mono_floats(wav_bytes: bytes) -> tuple[list[float], int]:
    with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
        sr = wf.getframerate()
        nch = wf.getnchannels()
        sw = wf.getsampwidth()
        raw = wf.readframes(wf.getnframes())
    if sw != 2:
        return [], sr
    count = len(raw) // 2
    vals = struct.unpack(f"<{count}h", raw)
    if nch == 1:
        return [v / 32768.0 for v in vals], sr
    return [vals[i] / 32768.0 for i in range(0, len(vals), nch)], sr


async def _optional_llm_script(topic: str, ambience: AmbienceType) -> Optional[dict[str, Any]]:
    import json
    prompt = (
        f"Write a short 4-line expressive Hinglish radio-drama script on: '{topic}'. "
        f"Ambience: {ambience}. Return ONLY JSON: "
        f'{{"title":"...","lines":[{{"speaker":"Narrator|Riya|Kabir|Meera","emotion":"warm|excited|calm|dramatic","text":"..."}}]}}'
    )
    raw = await sarvam_chat_completion(
        [{"role": "user", "content": prompt}],
        temperature=0.7,
        max_tokens=450,
        json_mode=True,
        timeout_s=10.0,
    )
    if not raw:
        return None
    try:
        data = json.loads(raw)
        if isinstance(data.get("lines"), list) and data["lines"]:
            return data
    except Exception:
        return None
    return None


@router.get("/presets")
def get_presets():
    return {
        "ambiences": AMBIENCE_PRESETS,
        "templates": [
            {"id": k, "title": v["title"], "ambience": v["ambience"], "line_count": len(v["lines"])}
            for k, v in STORY_TEMPLATES.items()
        ],
        "tts": get_sarvam_status(),
    }


@router.post("/generate-script")
async def generate_script(req: DramaScriptReq):
    topic = req.topic.strip()
    if req.template_id == "custom" and topic:
        llm_data = await _optional_llm_script(topic, req.ambience)
        if llm_data:
            return {
                "title": llm_data.get("title") or topic[:60],
                "ambience": req.ambience,
                "lines": llm_data["lines"][:6],
                "source": "llm",
            }
        return {
            "title": topic[:60],
            "ambience": req.ambience,
            "lines": [
                {"speaker": "Narrator", "emotion": "warm", "text": f"Aaj ki kahani shuru hoti hai ek khaas vichar se — {topic}."},
                {"speaker": "Riya", "emotion": "curious", "text": "Sach batao, isme sabse zaroori baat kya dhyan rakhni chahiye?"},
                {"speaker": "Kabir", "emotion": "confident", "text": "Har chhota kadam roz lo, aur jo bhi hisaab ya vaada ho usko turant note karo."},
                {"speaker": "Narrator", "emotion": "calm", "text": "Aur isi tarah chhoti shuruaat bade badlaav ka rasta banati hai."},
            ],
            "source": "local_template",
        }

    tpl = STORY_TEMPLATES.get(req.template_id, STORY_TEMPLATES["khata_recap"])
    return {
        "title": tpl["title"],
        "ambience": req.ambience or tpl["ambience"],
        "lines": tpl["lines"],
        "source": "preset",
    }


def _split_source_text_to_lines(raw_text: str) -> list[dict[str, str]]:
    """Turn pasted text or extracted PDF content into a 4-line multi-voice script."""
    cleaned = " ".join(raw_text.replace("\r", " ").split())
    if not cleaned:
        return STORY_TEMPLATES["khata_recap"]["lines"]
    # Split into crisp chunks so each speaker delivers a natural sentence
    raw_chunks = [c.strip() for c in cleaned.replace("।", ".").split(".") if len(c.strip()) > 8]
    if not raw_chunks:
        raw_chunks = [cleaned[:220]]
    speakers = [("Narrator", "warm"), ("Riya", "curious"), ("Kabir", "confident"), ("Meera", "reflective")]
    lines: list[dict[str, str]] = []
    for idx, chunk in enumerate(raw_chunks[:6]):
        spk, emo = speakers[idx % len(speakers)]
        lines.append({"speaker": spk, "emotion": emo, "text": chunk[:260]})
    return lines


def _extract_pdf_bytes_text(pdf_bytes: bytes) -> str:
    """Best-effort PDF text extraction (uses pypdf if installed, else clean ASCII/UTF-8 fallback)."""
    try:
        from pypdf import PdfReader  # type: ignore[import-not-found]
        reader = PdfReader(io.BytesIO(pdf_bytes))
        pages = [p.extract_text() or "" for p in reader.pages[:8]]
        text = "\n".join(pages).strip()
        if text:
            return text
    except Exception:
        pass
    # Fallback regex-free printable text extraction for simple uncompressed PDFs
    try:
        return pdf_bytes.decode("utf-8", errors="ignore")[:3000]
    except Exception:
        return ""


@router.post("/from-text")
async def script_from_text_or_pdf(
    source_text: str = Form(default=""),
    ambience: AmbienceType = Form(default="rain"),
    title: str = Form(default="Custom Radio Adaptation"),
    file: Optional[UploadFile] = File(default=None),
):
    """Build an editable multi-voice drama script from pasted text or an uploaded PDF/TXT."""
    extracted = source_text.strip()
    if file is not None:
        raw_bytes = await file.read()
        fname = (file.filename or "").lower()
        if fname.endswith(".pdf"):
            pdf_txt = _extract_pdf_bytes_text(raw_bytes)
            if pdf_txt.strip():
                extracted = f"{extracted}\n{pdf_txt}".strip()
        else:
            txt = raw_bytes.decode("utf-8", errors="ignore").strip()
            if txt:
                extracted = f"{extracted}\n{txt}".strip()

    if not extracted:
        return {
            "title": title,
            "ambience": ambience,
            "lines": STORY_TEMPLATES["khata_recap"]["lines"],
            "source": "empty_fallback",
        }

    llm_data = await _optional_llm_script(extracted[:1800], ambience)
    if llm_data:
        return {
            "title": llm_data.get("title") or title,
            "ambience": ambience,
            "lines": llm_data["lines"][:6],
            "source": "llm_from_source",
        }

    return {
        "title": title or "Custom Radio Adaptation",
        "ambience": ambience,
        "lines": _split_source_text_to_lines(extracted),
        "source": "parsed_source",
    }


@router.post("/render-line")
async def render_single_line(line: DramaLine):
    """Chunk regenerate: synthesize a single script line via Sarvam's latest TTS model."""
    res = await synthesize_sarvam_tts(line.text, persona_id=line.speaker)
    if not res:
        return {
            "speaker": line.speaker,
            "synthesized": False,
            "engine_label": "Add SARVAM_API_KEY in .env for studio voice synthesis",
            "audio_base64": None,
            "mime_type": None,
        }
    wav_bytes, voice_label = res
    return {
        "speaker": line.speaker,
        "synthesized": True,
        "engine_label": f"Sarvam's latest TTS model ({voice_label})",
        "audio_base64": base64.b64encode(wav_bytes).decode("ascii"),
        "mime_type": "audio/wav",
    }


@router.post("/render")
async def render_drama(req: RenderDramaReq):
    """Synthesize multi-voice lines via Sarvam's latest TTS model (when set) + mix ambient bed."""
    sr_out = 24000
    dialogue_samples: list[float] = []
    sarvam_lines = 0
    per_line_meta: list[dict[str, Any]] = []

    for idx, line in enumerate(req.lines):
        res = await synthesize_sarvam_tts(line.text, persona_id=line.speaker)
        line_samples: list[float] = []
        engine_used = "script-only"
        if res:
            wav_bytes, voice_label = res
            try:
                parsed, parsed_sr = _parse_wav_mono_floats(wav_bytes)
                if parsed:
                    sr_out = parsed_sr or sr_out
                    line_samples = parsed
                    sarvam_lines += 1
                    engine_used = voice_label
            except Exception:
                line_samples = []

        if not line_samples:
            # Smooth silence cue (1.2s–2.2s) so ambient bed still renders cleanly for preview/export
            est_sec = max(1.2, min(2.4, len(line.text.split()) * 0.14))
            line_samples = [0.0] * int(est_sec * sr_out)

        if idx > 0:
            dialogue_samples.extend([0.0] * int(0.32 * sr_out))
        dialogue_samples.extend(line_samples)
        per_line_meta.append(
            {
                "speaker": line.speaker,
                "emotion": line.emotion,
                "text": line.text,
                "engine": engine_used,
            }
        )

    # Mix subtle procedural ambient bed underneath
    ambience = _generate_ambience_samples(req.ambience, len(dialogue_samples), sr_out)
    mixed = [
        dialogue_samples[i] + ambience[i] * req.mix_level
        for i in range(len(dialogue_samples))
    ]
    wav_out = _encode_wav_pcm16(mixed, sr_out)
    b64 = base64.b64encode(wav_out).decode("ascii")

    return {
        "title": req.title,
        "ambience": req.ambience,
        "duration_s": round(len(mixed) / sr_out, 2),
        "sarvam_synthesized_lines": sarvam_lines,
        "total_lines": len(req.lines),
        "engine_label": (
            "Sarvam's latest TTS model + Ambient Mixer"
            if sarvam_lines > 0
            else "Ambient Bed Ready (add SARVAM_API_KEY in .env for studio voices)"
        ),
        "lines": per_line_meta,
        "audio_base64": b64,
        "mime_type": "audio/wav",
    }
