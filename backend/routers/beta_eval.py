"""Beta Eval Lab — Scientific Stress-Test Harness for Sarvam's latest TTS model.

Tests the exact failure modes highlighted in Sarvam speech research & Josh Talks benchmarks:
- 8 kHz Telephony vs 24 kHz Studio clarity comparison
- Currency & Indian numeral normalization (₹1,25,400 / साढ़े बारह हज़ार)
- Acronyms & BFSI terms (UPI, OTP, KYC, GSTR-3B, HSN)
- Mixed-script code-switching (Hinglish, Tanglish, Banglish, Marathi)
- Messy text (URLs, markdown, punctuation) & Entity Preservation
- Fine-grained human error tagging (missing_word, mispronunciation, extra_content, robotic_prosody)
- One-click Markdown Beta Feedback Report export for the Sarvam Speech team
"""

from __future__ import annotations

import base64
import time
from datetime import datetime, timezone
from typing import Any, Literal, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from sarvam_tts import _clean_text_for_tts, get_sarvam_status, synthesize_sarvam_tts

router = APIRouter(prefix="/api/beta-eval", tags=["Beta Eval Lab"])

ErrorTag = Literal["clean_pass", "mispronunciation", "missing_word", "extra_content", "robotic_prosody"]

EVAL_CASES: list[dict[str, Any]] = [
    {
        "id": "inr_lakhs",
        "category": "Indian Numerals & Currency",
        "lang": "hi-IN",
        "persona": "Riya",
        "text": "Sharma ji ka ₹1,25,400 ka udhaar baaki hai; aaj ₹15,500 UPI se jama hua.",
        "entities": ["Sharma", "1,25,400", "15,500", "UPI"],
    },
    {
        "id": "acronyms_scam",
        "category": "BFSI Acronyms & Urgency",
        "lang": "hi-IN",
        "persona": "Coach",
        "text": "Rukiye! Police ya bank kabhi OTP, KYC ya UPI PIN phone par nahi maangta. Turant 1930 par call karein.",
        "entities": ["OTP", "KYC", "UPI", "1930"],
    },
    {
        "id": "gst_hsn",
        "category": "GST / HSN Mixed Script",
        "lang": "hi-IN",
        "persona": "Meera",
        "text": "Invoice #204 mein HSN 1006 basmati chawal par 5% GST laga hai — GSTR-3B ke liye ready.",
        "entities": ["204", "1006", "5%", "GSTR-3B"],
    },
    {
        "id": "messy_text",
        "category": "Messy Markdown & URLs",
        "lang": "hi-IN",
        "persona": "Riya",
        "text": "**Alert:** Verma Store ka bill ₹4,850 check karein at https://example.com/bill #urgent",
        "entities": ["Verma", "4,850"],
    },
    {
        "id": "tamil_codemix",
        "category": "Tanglish Code-Switching",
        "lang": "ta-IN",
        "persona": "Chetana",
        "text": "Vanakkam! Indha month balance ₹8,200 pending irukku, UPI link send pannren.",
        "entities": ["8,200", "UPI"],
    },
    {
        "id": "bengali_codemix",
        "category": "Banglish Code-Switching",
        "lang": "bn-IN",
        "persona": "Riya",
        "text": "Nomoshkar! Aajker bikri ₹12,600 hoyeche, ar ₹2,100 cash galla te jama ache.",
        "entities": ["12,600", "2,100"],
    },
    {
        "id": "marathi_elder",
        "category": "Marathi Warm Elder Care",
        "lang": "mr-IN",
        "persona": "Riya",
        "text": "Namaskar Baba ji, sakalchi aushadh velovar ghya aani ek glass garma-garam pani pya.",
        "entities": ["Baba"],
    },
    {
        "id": "telugu_trade",
        "category": "Telugu Merchant Notice",
        "lang": "te-IN",
        "persona": "Kabir",
        "text": "Namaskaram! Mee order 25kg rice dispatch ayyindi, total ₹3,400 UPI tho pay cheyandi.",
        "entities": ["25kg", "3,400", "UPI"],
    },
    {
        "id": "alphanum_gstin_ifsc",
        "category": "Alphanumeric GSTIN & IFSC (Cartesia Parity)",
        "lang": "hi-IN",
        "persona": "Meera",
        "text": "NEFT ke liye IFSC SBIN0001234 aur GSTIN 27AABCU9603R1ZM note kar lijiye.",
        "entities": ["IFSC", "SBIN0001234", "GSTIN", "27AABCU9603R1ZM"],
    },
    {
        "id": "odia_code_check",
        "category": "Odia Code Normalization (od-IN / or-IN)",
        "lang": "od-IN",
        "persona": "Riya",
        "text": "Namaskar! Apanka bill ₹1,850 UPI re jama hoichhi, confirmation code PNR 6421-893041.",
        "entities": ["1,850", "UPI", "6421-893041"],
    },
    {
        "id": "insane_repetition",
        "category": "Insane Repetition (tts-general-benchmark)",
        "lang": "hi-IN",
        "persona": "Riya",
        "text": "Haan haan haan, bilkul sahi sahi, teen teen baar check kar liya — ₹500 ₹500 ₹500 jama nahi hua.",
        "entities": ["500"],
    },
    {
        "id": "indianisms",
        "category": "Indianisms (tts-general-benchmark)",
        "lang": "en-IN",
        "persona": "Chetana",
        "text": "Kindly do the needful and revert back today; we preponed the dispatch to 5 PM, out of station tomorrow.",
        "entities": ["5 PM"],
    },
    {
        "id": "emergency_alert",
        "category": "Emergency Alert (tts-general-benchmark)",
        "lang": "hi-IN",
        "persona": "Coach",
        "text": "Savdhan! Aapke account mein suspicious login detect hua hai. Kisi ko OTP na batayein aur turant 1930 dial karein.",
        "entities": ["OTP", "1930"],
    },
]


class RunCaseReq(BaseModel):
    case_id: str = Field(..., min_length=1, max_length=40)
    sample_rate: Literal[8000, 24000] = 8000
    pace: float = Field(default=1.0, ge=0.7, le=1.3)
    use_normalizer: bool = True
    dict_id: Optional[str] = Field(default=None, max_length=64)
    custom_text: Optional[str] = Field(default=None, max_length=600)


class RatedCase(BaseModel):
    case_id: str
    category: str
    lang: str
    sample_rate: int
    ttfb_ms: Optional[float] = None
    tag: ErrorTag = "clean_pass"
    note: str = ""
    entity_score_pct: Optional[float] = None


class ExportReportReq(BaseModel):
    tester_handle: str = Field(default="@Aarush", max_length=60)
    ratings: list[RatedCase] = Field(default_factory=list)


def _check_entities(source_text: str, entities: list[str]) -> tuple[list[str], list[str], float]:
    normalized = source_text.lower()
    collapsed = normalized.replace(",", "").replace(" ", "")
    preserved: list[str] = []
    missing: list[str] = []
    for ent in entities:
        low = ent.lower()
        key = low.replace(",", "").replace(" ", "")
        # Recognize spaced acronyms produced for TTS prosody (e.g., "UPI" -> "U P I")
        if low in normalized or key in collapsed:
            preserved.append(ent)
        else:
            missing.append(ent)
    score = round((len(preserved) / len(entities)) * 100.0, 1) if entities else 100.0
    return preserved, missing, score


@router.get("/cases")
def list_eval_cases():
    return {
        "cases": EVAL_CASES,
        "tts": get_sarvam_status(),
        "error_tags": ["clean_pass", "mispronunciation", "missing_word", "extra_content", "robotic_prosody"],
    }


@router.post("/run-case")
async def run_eval_case(req: RunCaseReq):
    case = next((c for c in EVAL_CASES if c["id"] == req.case_id), EVAL_CASES[0])
    raw_text = (req.custom_text or case["text"]).strip()
    prepared = _clean_text_for_tts(raw_text) if req.use_normalizer else raw_text
    preserved, missing, entity_pct = _check_entities(prepared, case.get("entities", []))

    t0 = time.perf_counter()
    res = await synthesize_sarvam_tts(
        prepared,
        persona_id=case["persona"],
        language_code=case["lang"],
        pace=req.pace,
        sample_rate=req.sample_rate,
        dict_id=req.dict_id,
    )
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)

    audio_b64: Optional[str] = None
    voice_label = "fallback-needed"
    if res:
        wav_bytes, voice_label = res
        audio_b64 = base64.b64encode(wav_bytes).decode("ascii")

    return {
        "case_id": case["id"],
        "category": case["category"],
        "lang": case["lang"],
        "sample_rate": req.sample_rate,
        "raw_text": raw_text,
        "prepared_text": prepared,
        "normalizer_applied": raw_text != prepared,
        "entities_preserved": preserved,
        "entities_missing": missing,
        "entity_score_pct": entity_pct,
        "ttfb_ms": elapsed_ms,
        "synthesized": bool(audio_b64),
        "voice_label": voice_label,
        "engine_label": (
            f"Sarvam's latest TTS model ({req.sample_rate // 1000} kHz)"
            if audio_b64
            else "No SARVAM_API_KEY configured — add key in backend/.env for real audio"
        ),
        "audio_base64": audio_b64,
        "mime_type": "audio/wav" if audio_b64 else None,
    }


@router.post("/export-report")
def export_markdown_report(req: ExportReportReq):
    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    total = len(req.ratings)
    clean = sum(1 for r in req.ratings if r.tag == "clean_pass")
    ttfb_vals = [r.ttfb_ms for r in req.ratings if isinstance(r.ttfb_ms, (int, float)) and r.ttfb_ms > 0]
    avg_ttfb = round(sum(ttfb_vals) / len(ttfb_vals), 1) if ttfb_vals else 0.0

    tag_counts: dict[str, int] = {}
    for r in req.ratings:
        tag_counts[r.tag] = tag_counts.get(r.tag, 0) + 1

    lines = [
        "# Beta Tester Report — Sarvam's latest TTS model",
        f"- **Tester:** {req.tester_handle}",
        f"- **Generated:** {ts}",
        f"- **Cases Evaluated:** {total} | **Clean Pass:** {clean}/{total if total else 0} | **Avg TTFB:** {avg_ttfb} ms",
        "",
        "## Error Tag Summary",
    ]
    if tag_counts:
        for k, v in sorted(tag_counts.items()):
            lines.append(f"- `{k}`: {v}")
    else:
        lines.append("- No cases rated yet.")

    lines.extend(
        [
            "",
            "## Per-Case Observations",
            "| Case | Category | Lang | Rate | TTFB (ms) | Entity % | Tag | Note |",
            "|---|---|---|---|---|---|---|---|",
        ]
    )
    for r in req.ratings:
        lines.append(
            f"| `{r.case_id}` | {r.category} | `{r.lang}` | {r.sample_rate // 1000} kHz | "
            f"{r.ttfb_ms if r.ttfb_ms is not None else '—'} | "
            f"{r.entity_score_pct if r.entity_score_pct is not None else '—'}% | "
            f"`{r.tag}` | {r.note.replace('|', '/')} |"
        )

    lines.extend(
        [
            "",
            "> Note: Submitted under Sarvam AI Year-End Hackathon `Beta Testers` track. "
            "Internal preview model name intentionally omitted.",
        ]
    )
    return {"filename": "sarvam-beta-eval-report.md", "markdown": "\n".join(lines)}
