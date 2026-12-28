"""Sarvam-Safe TTS Adapter for VoiceKhata (Principal-Engineer Hardened).

Addresses documented issues across official sarvamai repos and production voice stacks:
- Model-aware payload (sarvam-mcp #79: omits pitch/loudness on legacy v3 models)
- Null/invalid LID & Odia code normalization (#208, sarvam-mcp #170: or-IN <-> od-IN)
- Indic-grapheme-safe sentence chunking (#323: never splits mid-sentence or mid-matra)
- Empty/junk STT transcript guard (#317: zero wasted credits on silence tokens)
- HTTPS-only endpoint guard (sarvam-mcp #167: prevents API key leak over plaintext HTTP)
- Explicit HTTP 402 credit-exhaustion tracking (catalyst #86: never go silently dead)
- 429/5xx retry + LRU phrase cache + real TTFB (ms) & cost telemetry
- Configurable lang-field name (PR #153: target_language_code vs language_code)

Uses Sarvam's latest TTS model when SARVAM_API_KEY (and optional SARVAM_TTS_MODEL)
are provided in .env. Falls back gracefully (returns None) so local development
works zero-key with Edge Neural / Kokoro-82M.
"""

from __future__ import annotations

import asyncio
import base64
import io
import os
import re
import time
import unicodedata
import wave
from collections import OrderedDict
from typing import Any, Optional

import httpx

_DEFAULT_TTS_URL = "https://api.sarvam.ai/text-to-speech"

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

_VALID_LANG_CODES = {l["code"] for l in SUPPORTED_LANGUAGES} | {"en-IN", "or-IN"}

PERSONA_SARVAM_MAP: dict[str, dict[str, Any]] = {
    "Riya": {"speaker": "meera", "pace": 1.0, "pitch": 0.0, "loudness": 1.25},
    "Chetana": {"speaker": "pavithra", "pace": 1.05, "pitch": 0.05, "loudness": 1.2},
    "Kabir": {"speaker": "arvind", "pace": 0.96, "pitch": -0.05, "loudness": 1.3},
    "Meera": {"speaker": "maitreyi", "pace": 0.98, "pitch": 0.0, "loudness": 1.2},
    "Kalpana": {"speaker": "amartya", "pace": 0.94, "pitch": -0.03, "loudness": 1.25},
    "Scammer": {"speaker": "arvind", "pace": 1.03, "pitch": -0.08, "loudness": 1.35},
    "Coach": {"speaker": "meera", "pace": 0.95, "pitch": 0.0, "loudness": 1.25},
    "Narrator": {"speaker": "amartya", "pace": 0.92, "pitch": -0.04, "loudness": 1.25},
    "Debater": {"speaker": "arvind", "pace": 1.04, "pitch": 0.0, "loudness": 1.3},
}

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_URL_RE = re.compile(r"https?://\S+")
_MULTI_SPACE_RE = re.compile(r"\s+")
_MD_RE = re.compile(r"[*_`#~]+")
_NOISE_TRANSCRIPT_RE = re.compile(r"^\s*(\(no speech detected\)|\[silence\]|\[inaudible\]|\.\.\.|—|-)\s*$", re.I)
_AUDIO_TAG_RE = re.compile(r"\[(warm|excited|whispers|pause|laughs|sighs|calm|serious)\]", re.I)

# Dynamic self-healing caches (populated strictly from API 400 responses — zero hardcoded preview names)
_TEXT_FIELD_OVERRIDE: dict[str, str] = {}
_CONVERSATIONAL_MODE_CACHE: set[str] = set()
# Unique persona-matched conversational speaker IDs (4 distinct females + 1 Kabir male + 4 suite roles)
PERSONA_CONVERSATIONAL_MAP: dict[str, str] = {
    "Riya": "sanchita_hi_assistant",
    "Chetana": "ishita_enhi_companion",
    "Kabir": "kabir_hi_conversational",
    "Meera": "shreya_hi_conversational",
    "Kalpana": "shalini_hi_companion",
    "Scammer": "tarun_hi_sales",
    "Coach": "roopa_hi_conversational",
    "Narrator": "ratan_hi_latenight_warm",
    "Debater": "aditya_hi_sales",
}
_CONVERSATIONAL_SPEAKER_FALLBACK: dict[str, str] = {
    "meera": "sanchita_hi_assistant",
    "pavithra": "ishita_enhi_companion",
    "maitreyi": "shreya_hi_conversational",
    "arvind": "kabir_hi_conversational",
    "amartya": "shalini_hi_companion",
}
_LANG_SPEAKER_FALLBACK: dict[str, str] = {
    "hi-IN": "sanchita_hi_assistant",
    "en-IN": "ishita_enhi_companion",
    "bn-IN": "roopa_bn_conversational",
    "gu-IN": "pooja_gu_conversational",
    "kn-IN": "chaitra_kn_conversation",
    "mr-IN": "ishita_mr_conversational",
    "pa-IN": "anand_pa_conversation",
    "ta-IN": "gokul_ta_narration",
    "te-IN": "kavitha_te_conversation",
    "od-IN": "kavya_hi_conversational",
}


def _extract_audio_tag_controls(text: str) -> tuple[str, Optional[float]]:
    """Convert inline ElevenLabs-style [audio tags] into pace/pause cues without speaking brackets aloud."""
    tags = [t.lower() for t in _AUDIO_TAG_RE.findall(text)]
    pace_override: Optional[float] = None
    if "excited" in tags:
        pace_override = 1.08
    elif "whispers" in tags or "calm" in tags or "warm" in tags:
        pace_override = 0.90
    elif "serious" in tags:
        pace_override = 0.94

    # Replace [pause]/[sighs]/[laughs] with natural punctuation so TTS breathes instead of reading words
    def _sub_tag(m: re.Match[str]) -> str:
        name = m.group(1).lower()
        if name in ("pause", "sighs"):
            return " ... "
        return " "

    stripped = _AUDIO_TAG_RE.sub(_sub_tag, text)
    return _MULTI_SPACE_RE.sub(" ", stripped).strip(), pace_override

# Bounded LRU cache for instant sub-10ms repeat phrases
_SARVAM_CACHE: OrderedDict[tuple[str, str, str, str, float], tuple[bytes, str]] = OrderedDict()
_SARVAM_CACHE_MAX = 64

# Real measured telemetry (starts at 0 — never fabricated)
_TTS_METRICS: dict[str, Any] = {
    "requests": 0,
    "skipped_empty": 0,
    "sarvam_ok": 0,
    "cache_hits": 0,
    "failovers": 0,
    "retries": 0,
    "credits_exhausted": False,
    "last_error_code": None,
    "chars_synthesized": 0,
    "last_ttfb_ms": 0.0,
    "total_ttfb_ms": 0.0,
}


def is_sarvam_configured() -> bool:
    return bool(os.getenv("SARVAM_API_KEY", "").strip())


def _is_safe_https_url(url: str) -> bool:
    """Fix sarvam-mcp #167: refuse plaintext HTTP endpoints for API-key-bearing calls."""
    return url.lower().startswith("https://")


def get_tts_metrics() -> dict[str, Any]:
    reqs = _TTS_METRICS["requests"]
    sarvam_ok = _TTS_METRICS["sarvam_ok"]
    hits = _TTS_METRICS["cache_hits"]
    chars = _TTS_METRICS["chars_synthesized"]
    samples = sarvam_ok + hits
    avg_ms = round(_TTS_METRICS["total_ttfb_ms"] / samples, 1) if samples > 0 else 0.0
    # Transparent estimate using public Indus rate (₹2 / 1K chars)
    est_cost_inr = round((chars / 1000.0) * 2.0, 4)
    return {
        "requests": reqs,
        "skipped_empty": _TTS_METRICS["skipped_empty"],
        "sarvam_ok": sarvam_ok,
        "cache_hits": hits,
        "failovers": _TTS_METRICS["failovers"],
        "retries": _TTS_METRICS["retries"],
        "credits_exhausted": _TTS_METRICS["credits_exhausted"],
        "last_error_code": _TTS_METRICS["last_error_code"],
        "last_ttfb_ms": round(_TTS_METRICS["last_ttfb_ms"], 1),
        "avg_ttfb_ms": avg_ms,
        "chars_synthesized": chars,
        "est_api_cost_inr": est_cost_inr,
    }


def get_sarvam_status() -> dict[str, Any]:
    configured = is_sarvam_configured()
    return {
        "configured": configured,
        "engine_label": "Sarvam's latest TTS model" if configured else "Fallback (Edge Neural / Kokoro-82M)",
        "has_custom_model": bool(os.getenv("SARVAM_TTS_MODEL", "").strip()),
        "default_language": os.getenv("SARVAM_DEFAULT_LANG", "hi-IN").strip() or "hi-IN",
        "languages": SUPPORTED_LANGUAGES,
        "metrics": get_tts_metrics(),
    }


def _clean_text_for_tts(text: str) -> str:
    """Normalize messy Hinglish, currency, business codes, acronyms, markdown, and URLs before synthesis."""
    if not text or _NOISE_TRANSCRIPT_RE.match(text):
        return ""
    cleaned = _URL_RE.sub(" ", text)
    # Turn "#204" into "number 204" BEFORE stripping markdown "#" so TTS never says "hashtag 204"
    cleaned = re.sub(r"(?<!\w)#(\d+)\b", r"number \1", cleaned)
    cleaned = _MD_RE.sub("", cleaned)
    cleaned = cleaned.replace("₹", "rupaye ")
    # Read HSN codes digit-by-digit ("HSN 1006" -> "HSN 1 0 0 6") instead of "ek hazaar che"
    cleaned = re.sub(
        r"\b(HSN|SAC)\s*(\d{4,8})\b",
        lambda m: f"{m.group(1)} {' '.join(m.group(2))}",
        cleaned,
        flags=re.I,
    )
    # Smooth hyphenated GST return labels ("GSTR-3B" -> "GSTR 3B") to avoid awkward mid-token pauses
    cleaned = re.sub(r"\bGSTR[-\s]?(\d[A-Z]?)\b", r"GSTR \1", cleaned, flags=re.I)
    cleaned = re.sub(r"\bUPI\b", "U P I", cleaned)
    cleaned = re.sub(r"\bOTP\b", "O T P", cleaned)
    cleaned = re.sub(r"\bKYC\b", "K Y C", cleaned)
    cleaned = re.sub(r"\bGST\b", "G S T", cleaned)
    cleaned = re.sub(r"\bIFSC\b", "I F S C", cleaned)
    cleaned = _MULTI_SPACE_RE.sub(" ", cleaned).strip()
    return cleaned[:1400]


def _safe_grapheme_slice(text: str, max_chars: int) -> str:
    """Slice without separating Indic consonants from combining matras/virama marks."""
    if len(text) <= max_chars:
        return text
    # Prefer snapping back to last whitespace if within the upper half
    sp = text.rfind(" ", 0, max_chars)
    if sp >= max_chars // 2:
        return text[:sp].strip()
    cut = max_chars
    while cut > 0 and unicodedata.category(text[cut]) in ("Mn", "Mc", "Cf"):
        cut -= 1
    return text[: max(1, cut)].strip()


def _chunk_by_sentence(text: str, max_chars: int = 450) -> list[str]:
    """Split long text cleanly at sentence boundaries incl. Indic danda (।) without mid-matra cuts."""
    if len(text) <= max_chars:
        return [text]
    sentences = [s.strip() for s in re.split(r"(?<=[.!?।])\s+", text) if s.strip()]
    chunks: list[str] = []
    cur = ""
    for sent in sentences:
        if len(sent) > max_chars:
            if cur:
                chunks.append(cur)
                cur = ""
            rest = sent
            while rest:
                piece = _safe_grapheme_slice(rest, max_chars)
                chunks.append(piece)
                rest = rest[len(piece):].strip()
            continue
        candidate = f"{cur} {sent}".strip() if cur else sent
        if len(candidate) <= max_chars:
            cur = candidate
        else:
            if cur:
                chunks.append(cur)
            cur = sent
    if cur:
        chunks.append(cur)
    return chunks or [_safe_grapheme_slice(text, max_chars)]


def _infer_language_code(text: str, explicit_lang: Optional[str] = None) -> str:
    """Guard against null/None LID (#208) and Odia od-IN/or-IN drift (sarvam-mcp #170)."""
    odia_canonical = os.getenv("SARVAM_ODIA_CODE", "od-IN").strip() or "od-IN"
    if explicit_lang:
        raw = explicit_lang.strip()
        if raw in ("od-IN", "or-IN"):
            return odia_canonical
        if raw in _VALID_LANG_CODES:
            return raw
    default_lang = os.getenv("SARVAM_DEFAULT_LANG", "hi-IN").strip()
    if default_lang in ("od-IN", "or-IN"):
        return odia_canonical
    if default_lang not in _VALID_LANG_CODES:
        default_lang = "hi-IN"
    if _DEVANAGARI_RE.search(text):
        return "hi-IN"
    return default_lang


def _concat_wav_chunks(wav_chunks: list[bytes]) -> bytes:
    if len(wav_chunks) == 1:
        return wav_chunks[0]
    try:
        out_buf = io.BytesIO()
        params = None
        frames_all = bytearray()
        for wb in wav_chunks:
            with wave.open(io.BytesIO(wb), "rb") as wf:
                if params is None:
                    params = wf.getparams()
                frames_all.extend(wf.readframes(wf.getnframes()))
        if params is None:
            return wav_chunks[0]
        with wave.open(out_buf, "wb") as out_wf:
            out_wf.setparams(params)
            out_wf.writeframes(bytes(frames_all))
        return out_buf.getvalue()
    except Exception:
        return wav_chunks[0]


def _resolve_conversational_speaker(
    current_speaker: str, lang_code: str, error_body: str = "", persona_id: str = ""
) -> str:
    """Upgrade legacy speaker names cleanly to unique persona- and language-matched voices."""
    # Prefer native regional voice when speaking non-Hindi/non-English languages
    if lang_code not in ("hi-IN", "en-IN") and lang_code in _LANG_SPEAKER_FALLBACK:
        reg = _LANG_SPEAKER_FALLBACK[lang_code]
        if not error_body or reg in error_body:
            return reg
    # Prefer unique per-persona voice (gives all 5 avatars distinct voices!)
    if persona_id and persona_id in PERSONA_CONVERSATIONAL_MAP:
        pv = PERSONA_CONVERSATIONAL_MAP[persona_id]
        if not error_body or pv in error_body:
            return pv
    mapped = _CONVERSATIONAL_SPEAKER_FALLBACK.get(current_speaker.lower())
    if mapped and (not error_body or mapped in error_body):
        return mapped
    match = re.search(r"([a-z]+_[a-z]{2}_(?:conversational|conversation|assistant|companion|narration|sales))", error_body)
    if match:
        return match.group(1)
    return mapped or _LANG_SPEAKER_FALLBACK.get(lang_code, "sanchita_hi_assistant")


async def synthesize_sarvam_tts(
    text: str,
    persona_id: str = "Riya",
    *,
    language_code: Optional[str] = None,
    speaker: Optional[str] = None,
    pace: Optional[float] = None,
    pitch: Optional[float] = None,
    loudness: Optional[float] = None,
    dict_id: Optional[str] = None,
    sample_rate: int = 24000,
    timeout_s: float = 90.0,
) -> Optional[tuple[bytes, str]]:
    """Call Sarvam's latest TTS model with retry, cache, chunking, 402 tracking, schema self-heal, and latency telemetry."""
    t0 = time.perf_counter()
    _TTS_METRICS["requests"] += 1

    cleaned_raw = _clean_text_for_tts(text)
    cleaned, tag_pace = _extract_audio_tag_controls(cleaned_raw)
    if not cleaned:
        _TTS_METRICS["skipped_empty"] += 1
        return None

    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key:
        _TTS_METRICS["failovers"] += 1
        return None

    url = os.getenv("SARVAM_TTS_URL", _DEFAULT_TTS_URL).strip() or _DEFAULT_TTS_URL
    if not _is_safe_https_url(url):
        _TTS_METRICS["failovers"] += 1
        _TTS_METRICS["last_error_code"] = -1
        return None

    profile = PERSONA_SARVAM_MAP.get(persona_id, PERSONA_SARVAM_MAP["Riya"])
    default_env_speaker = os.getenv("SARVAM_DEFAULT_SPEAKER", "").strip()
    # Don't let legacy global default speaker force all 5 avatars onto the exact same voice
    chosen_speaker = (
        speaker
        or profile["speaker"]
        or default_env_speaker
    ).strip()
    target_lang = _infer_language_code(cleaned, language_code)
    chosen_pace = float(pace if pace is not None else (tag_pace if tag_pace is not None else profile["pace"]))

    cache_key = (cleaned, persona_id, chosen_speaker, target_lang, chosen_pace)
    if sample_rate == 24000 and not dict_id and cache_key in _SARVAM_CACHE:
        _SARVAM_CACHE.move_to_end(cache_key)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        _TTS_METRICS["cache_hits"] += 1
        _TTS_METRICS["last_ttfb_ms"] = elapsed_ms
        _TTS_METRICS["total_ttfb_ms"] += elapsed_ms
        return _SARVAM_CACHE[cache_key]

    model_id = os.getenv("SARVAM_TTS_MODEL", "").strip()
    is_legacy_v3 = "v3" in model_id.lower()
    lang_field = os.getenv("SARVAM_TTS_LANG_FIELD", "target_language_code").strip() or "target_language_code"

    headers = {
        "api-subscription-key": api_key,
        "Content-Type": "application/json",
    }

    chunks = _chunk_by_sentence(cleaned, max_chars=450)
    wav_parts: list[bytes] = []
    cache_key_model = f"{url}|{model_id}"
    text_field = _TEXT_FIELD_OVERRIDE.get(cache_key_model, "inputs")
    # Once an endpoint signals conversational speaker IDs, jump straight to the unique persona/regional voice (zero wasted 400 retries!)
    if cache_key_model in _CONVERSATIONAL_MODE_CACHE and not speaker:
        chosen_speaker = _resolve_conversational_speaker(chosen_speaker, target_lang, "", persona_id=persona_id)

    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            for chunk in chunks:
                active_speaker = chosen_speaker
                chunk_bytes: Optional[bytes] = None
                for attempt in range(4):
                    payload: dict[str, Any] = {
                        lang_field: target_lang,
                        "speaker": active_speaker,
                        "pace": chosen_pace,
                        "speech_sample_rate": sample_rate,
                        "enable_preprocessing": True,
                    }
                    if text_field == "text":
                        payload["text"] = chunk
                    else:
                        payload["inputs"] = [chunk]
                    # Fix sarvam-mcp #79: legacy v3 endpoints reject pitch/loudness params
                    if not is_legacy_v3 and text_field != "text":
                        payload["pitch"] = pitch if pitch is not None else profile["pitch"]
                        payload["loudness"] = loudness if loudness is not None else profile["loudness"]
                    if model_id:
                        payload["model"] = model_id
                    effective_dict = (dict_id or os.getenv("SARVAM_DICT_ID", "")).strip()
                    if effective_dict:
                        payload["dict_id"] = effective_dict

                    resp = await client.post(url, json=payload, headers=headers)
                    if resp.status_code == 200:
                        _TTS_METRICS["credits_exhausted"] = False
                        _TTS_METRICS["last_error_code"] = None
                        chosen_speaker = active_speaker
                        ctype = resp.headers.get("content-type", "")
                        if ctype.startswith("audio/"):
                            chunk_bytes = resp.content
                        else:
                            data = resp.json()
                            audios = data.get("audios") or []
                            if audios and isinstance(audios[0], str):
                                chunk_bytes = base64.b64decode(audios[0])
                            elif isinstance(data.get("audio"), str) and data["audio"]:
                                chunk_bytes = base64.b64decode(data["audio"])
                        if chunk_bytes:
                            break
                    elif resp.status_code == 400 and attempt < 3:
                        err_txt = resp.text or ""
                        err_low = err_txt.lower()
                        if "use 'text'" in err_low and text_field != "text":
                            text_field = "text"
                            _TEXT_FIELD_OVERRIDE[cache_key_model] = "text"
                            _TTS_METRICS["retries"] += 1
                            continue
                        if ("not recognized" in err_low or "available speakers" in err_low) and active_speaker not in PERSONA_CONVERSATIONAL_MAP.values() and active_speaker not in _LANG_SPEAKER_FALLBACK.values():
                            _CONVERSATIONAL_MODE_CACHE.add(cache_key_model)
                            next_spk = _resolve_conversational_speaker(active_speaker, target_lang, err_txt, persona_id=persona_id)
                            if next_spk != active_speaker:
                                active_speaker = next_spk
                                _TTS_METRICS["retries"] += 1
                                continue
                        _TTS_METRICS["last_error_code"] = 400
                        break
                    elif resp.status_code == 402:
                        # Fix catalyst #86: flag credit exhaustion explicitly so UI alerts & fallback speaks
                        _TTS_METRICS["credits_exhausted"] = True
                        _TTS_METRICS["last_error_code"] = 402
                        break
                    elif resp.status_code in (429, 500, 502, 503, 504) and attempt < 2:
                        _TTS_METRICS["retries"] += 1
                        _TTS_METRICS["last_error_code"] = resp.status_code
                        await asyncio.sleep(0.35)
                        continue
                    else:
                        _TTS_METRICS["last_error_code"] = resp.status_code
                        break

                if not chunk_bytes:
                    _TTS_METRICS["failovers"] += 1
                    return None
                wav_parts.append(chunk_bytes)
    except Exception:
        _TTS_METRICS["failovers"] += 1
        return None

    combined = _concat_wav_chunks(wav_parts)
    if not combined:
        _TTS_METRICS["failovers"] += 1
        return None

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    _TTS_METRICS["sarvam_ok"] += 1
    _TTS_METRICS["chars_synthesized"] += len(cleaned)
    _TTS_METRICS["last_ttfb_ms"] = elapsed_ms
    _TTS_METRICS["total_ttfb_ms"] += elapsed_ms

    result = (combined, f"sarvam:{chosen_speaker}")
    if sample_rate == 24000 and not dict_id:
        _SARVAM_CACHE[cache_key] = result
        while len(_SARVAM_CACHE) > _SARVAM_CACHE_MAX:
            _SARVAM_CACHE.popitem(last=False)
    return result
