"""Sarvam-Safe Translate Adapter (`mayura:v1`) for VoiceKhata Bharat Bridge.

Translates customer bills, payment reminders, medical/clinic notices, and cafe updates
between Hindi/English/Hinglish and 10 Indian languages with:
- HTTPS-only endpoint guard (prevents API-key leaks over plaintext HTTP)
- Odia code normalization (`or-IN` <-> `od-IN`)
- Real latency telemetry (never fabricated)
- Clean zero-key preview fallback so reviewers without an API key can test live flows
"""

from __future__ import annotations

import os
import time
from typing import Any, Optional

import httpx

_DEFAULT_TRANSLATE_URL = "https://api.sarvam.ai/translate"
_DEFAULT_TRANSLATE_MODEL = "mayura:v1"

TRANSLATE_LANGUAGES: list[dict[str, str]] = [
    {"code": "ta-IN", "label": "Tamil"},
    {"code": "bn-IN", "label": "Bengali"},
    {"code": "te-IN", "label": "Telugu"},
    {"code": "mr-IN", "label": "Marathi"},
    {"code": "gu-IN", "label": "Gujarati"},
    {"code": "kn-IN", "label": "Kannada"},
    {"code": "ml-IN", "label": "Malayalam"},
    {"code": "od-IN", "label": "Odia"},
    {"code": "pa-IN", "label": "Punjabi"},
    {"code": "hi-IN", "label": "Hindi"},
    {"code": "en-IN", "label": "English"},
]

_VALID_CODES = {l["code"] for l in TRANSLATE_LANGUAGES} | {"or-IN", "auto"}

_TRANSLATE_METRICS: dict[str, Any] = {
    "requests": 0,
    "live_ok": 0,
    "fallbacks": 0,
    "last_latency_ms": 0.0,
    "total_latency_ms": 0.0,
    "last_error_code": None,
}

# Offline zero-key preview map for curated presets so live demos without a key still show native script
_DEMO_FALLBACKS: dict[str, dict[str, str]] = {
    "bill_paid": {
        "ta-IN": "வணக்கம்! உங்களது ₹1,850 பில் UPI மூலம் செலுத்தப்பட்டது. நன்றி.",
        "bn-IN": "নমস্কার! আপনার ₹1,850 বিল UPI-তে জমা হয়েছে। ধন্যবাদ।",
        "mr-IN": "नमस्कार! तुमचे ₹1,850 बिल UPI ने जमा झाले आहे. धन्यवाद.",
        "te-IN": "నమస్కారం! మీ ₹1,850 బిల్లు UPI ద్వారా చెల్లించబడింది. ధన్యవాదాలు.",
        "od-IN": "ନମସ୍କାର! ଆପଣଙ୍କ ₹1,850 ବିଲ୍ UPI ରେ ଜମା ହୋଇଛି। ଧନ୍ୟବାଦ।",
        "hi-IN": "नमस्ते! आपका ₹1,850 का बिल UPI से जमा हो गया है। धन्यवाद।",
    },
    "rx_ready": {
        "ta-IN": "உங்கள் மருந்து ஆர்டர் தயாராக உள்ளது. தயவுசெய்து மாலை 6 மணிக்குள் பெற்றுக்கொள்ளவும்.",
        "bn-IN": "আপনার ওষুধের অর্ডার প্রস্তুত আছে। অনুগ্রহ করে সন্ধ্যা ৬টার মধ্যে নিয়ে যান।",
        "mr-IN": "तुमची औषधांची ऑर्डर तयार आहे. कृपया संध्याकाळी ६ वाजेपर्यंत घेऊन जा.",
        "te-IN": "మీ మందుల ఆర్డర్ సిద్ధంగా ఉంది. దయచేసి సాయంత్రం 6 గంటలలోపు తీసుకోండి.",
        "od-IN": "ଆପଣଙ୍କ ଔଷଧ ଅର୍ଡର ପ୍ରସ୍ତୁତ ଅଛି। ଦୟାକରି ସନ୍ଧ୍ୟା 6 ଟା ମଧ୍ୟରେ ନିଅନ୍ତୁ।",
        "hi-IN": "आपकी दवाइयों का ऑर्डर तैयार है। कृपया शाम 6 बजे तक ले जाएं।",
    },
    "soundbox_upi": {
        "ta-IN": "வாய்ஸ்காதாவில் யுபிஐ மூலம் பணம் பெறப்பட்டது. நன்றி.",
        "bn-IN": "ভয়েসখাতায় ইউপিআই-এর মাধ্যমে টাকা জমা হয়েছে। ধন্যবাদ।",
        "mr-IN": "व्हॉईसखात्यावर यूपीआय द्वारे रक्कम प्राप्त झाली आहे. धन्यवाद.",
        "te-IN": "వాయిస్‌ఖాతాలో యూపీఐ ద్వారా డబ్బు స్వీకరించబడింది. ధన్యవాదాలు.",
        "od-IN": "ଭଏସଖାତାରେ ୟୁପିଆଇ ମାଧ୍ୟମରେ ଟଙ୍କା ମିଳିଛି। ଧନ୍ୟବାଦ।",
        "hi-IN": "वॉइसखाता पर यूपीआई से भुगतान प्राप्त हुआ। धन्यवाद।",
    },
}


def is_translate_configured() -> bool:
    return bool(os.getenv("SARVAM_API_KEY", "").strip())


def _is_safe_https_url(url: str) -> bool:
    return url.lower().startswith("https://")


def _normalize_lang_code(code: Optional[str], default: str = "hi-IN") -> str:
    if not code:
        return default
    raw = code.strip()
    if raw in ("or-IN", "od-IN"):
        return os.getenv("SARVAM_ODIA_CODE", "od-IN").strip() or "od-IN"
    return raw if raw in _VALID_CODES else default


def get_translate_status() -> dict[str, Any]:
    live_ok = _TRANSLATE_METRICS["live_ok"]
    avg_ms = round(_TRANSLATE_METRICS["total_latency_ms"] / live_ok, 1) if live_ok > 0 else 0.0
    configured = is_translate_configured()
    return {
        "configured": configured,
        "engine_label": "Sarvam Translate (mayura:v1)" if configured else "Zero-Key Preview Mode",
        "model": os.getenv("SARVAM_TRANSLATE_MODEL", _DEFAULT_TRANSLATE_MODEL).strip() or _DEFAULT_TRANSLATE_MODEL,
        "languages": TRANSLATE_LANGUAGES,
        "metrics": {
            "requests": _TRANSLATE_METRICS["requests"],
            "live_ok": live_ok,
            "fallbacks": _TRANSLATE_METRICS["fallbacks"],
            "last_latency_ms": round(_TRANSLATE_METRICS["last_latency_ms"], 1),
            "avg_latency_ms": avg_ms,
            "last_error_code": _TRANSLATE_METRICS["last_error_code"],
        },
    }


async def translate_text_sarvam(
    text: str,
    target_language_code: str,
    *,
    source_language_code: str = "auto",
    mode: str = "formal",
    preset_id: Optional[str] = None,
    timeout_s: float = 20.0,
) -> dict[str, Any]:
    """Translate text via Sarvam Translate (`mayura:v1`) with graceful zero-key fallback."""
    t0 = time.perf_counter()
    _TRANSLATE_METRICS["requests"] += 1

    cleaned = (text or "").strip()
    target = _normalize_lang_code(target_language_code, "ta-IN")
    source = "auto" if source_language_code == "auto" else _normalize_lang_code(source_language_code, "auto")
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    url = os.getenv("SARVAM_TRANSLATE_URL", _DEFAULT_TRANSLATE_URL).strip() or _DEFAULT_TRANSLATE_URL
    model = os.getenv("SARVAM_TRANSLATE_MODEL", _DEFAULT_TRANSLATE_MODEL).strip() or _DEFAULT_TRANSLATE_MODEL

    if api_key and _is_safe_https_url(url) and cleaned:
        try:
            async with httpx.AsyncClient(timeout=timeout_s) as client:
                resp = await client.post(
                    url,
                    headers={"api-subscription-key": api_key, "Content-Type": "application/json"},
                    json={
                        "input": cleaned[:1000],
                        "source_language_code": source,
                        "target_language_code": target,
                        "model": model,
                        "mode": mode if mode in ("formal", "modern-colloquial", "classic-colloquial", "code-mixed") else "formal",
                    },
                )
            elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
            if resp.status_code == 200:
                data = resp.json()
                translated = (data.get("translated_text") or "").strip()
                if translated:
                    _TRANSLATE_METRICS["live_ok"] += 1
                    _TRANSLATE_METRICS["last_latency_ms"] = elapsed_ms
                    _TRANSLATE_METRICS["total_latency_ms"] += elapsed_ms
                    _TRANSLATE_METRICS["last_error_code"] = None
                    return {
                        "translated_text": translated,
                        "source_language_code": data.get("source_language_code", source),
                        "target_language_code": target,
                        "latency_ms": elapsed_ms,
                        "engine": f"sarvam:{model}",
                        "live": True,
                    }
            _TRANSLATE_METRICS["last_error_code"] = resp.status_code
        except Exception:
            _TRANSLATE_METRICS["last_error_code"] = -1

    _TRANSLATE_METRICS["fallbacks"] += 1
    fallback_txt = (
        _DEMO_FALLBACKS.get(preset_id or "", {}).get(target)
        or cleaned
    )
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    return {
        "translated_text": fallback_txt,
        "source_language_code": source,
        "target_language_code": target,
        "latency_ms": elapsed_ms,
        "engine": "preview-fallback",
        "live": False,
    }
