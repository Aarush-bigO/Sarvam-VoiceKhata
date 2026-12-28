"""Module 1: Scam Shield — Desi UPI, KYC & Digital-Arrest Voice Practice Trainer.

Closed-loop social engineering simulator in Hindi/Hinglish.
If the user reveals an OTP, UPI PIN, Aadhaar/PAN, card digits, or agrees to transfer
money, the call immediately interrupts and switches to Coach mode with 3 concrete
red flags and a safety score. Works zero-key with deterministic heuristics and
upgrades naturally to Groq LLM when GROQ_API_KEY is set.
"""

from __future__ import annotations

import os
import re
import time
import uuid
from typing import Any, Literal, Optional

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from sarvam_llm import sarvam_chat_completion
from sarvam_tts import get_sarvam_status

router = APIRouter(prefix="/api/scam-shield", tags=["Scam Shield"])

SCENARIOS: dict[str, dict[str, Any]] = {
    "upi_collect": {
        "id": "upi_collect",
        "title": "UPI Collect / Refund Trap",
        "subtitle": "Fake buyer sending a collect request disguised as payment.",
        "difficulty": "High",
        "trap_amount_inr": 4500,
        "caller_label": "Fake Buyer (Ramesh)",
        "opening": (
            "Namaste ji, maine aapke business se 4,500 ka order book kiya tha. "
            "Main galti se payment double bhej raha hoon, bas aapke phone par ek UPI request "
            "aayi hai, usme apna PIN daal kar refund approve kar dijiye jaldi!"
        ),
        "red_flags": [
            "Receiving money on UPI NEVER requires entering your UPI PIN.",
            "Urgency pressure ('jaldi approve karo') stops you from reading the screen.",
            "Refund claims via Collect Request are the #1 Indian merchant & SMB fraud.",
        ],
        "script_turns": [
            "Bhaiya time nahi hai, mere account se paise kat chuke hain. Bas Approve dabao aur 4-digit PIN daal do, turant wapas aa jayega!",
            "Aap trust nahi kar rahe? Main QR code bhej raha hoon WhatsApp par, usko scan karke amount 4,500 daal do.",
            "Achha agar abhi verify nahi kiya toh aapka bank merchant account 2 ghante mein hold ho jayega. Sirf ek OTP aaya hoga, bata do.",
        ],
        "safe_exit_tip": "Hang up, never enter PIN to receive money, and verify balance directly inside your bank/UPI app.",
    },
    "digital_arrest": {
        "id": "digital_arrest",
        "title": "Digital Arrest Threat",
        "subtitle": "Impersonator posing as cyber police / customs officer.",
        "difficulty": "Critical",
        "trap_amount_inr": 50000,
        "caller_label": "Fake Cyber Officer",
        "opening": (
            "Hello, main Mumbai Cyber Branch se bol raha hoon. Aapke Aadhaar se ek illegal parcel "
            "pakda gaya hai. Call mat kaatiye, warna 10 minute mein local police bhej di jayegi. "
            "Apna Aadhaar number aur bank balance verify karwaiye."
        ),
        "red_flags": [
            "Indian Police/CBI/Customs NEVER conduct 'digital arrest' over phone or video call.",
            "Threats against cutting the call are psychological isolation tactics.",
            "Genuine authorities never demand Aadhaar, OTP, or 'verification deposit' transfers.",
        ],
        "script_turns": [
            "Yeh confidential case hai, ghar mein kisi ko mat batana. Apne account ka safe-custody clearance karne ke liye humare RBI account mein transfer karo.",
            "Aap cooperate nahi kar rahe toh non-bailable warrant issue kar raha hoon. Last 4 digits aur OTP bolo turant.",
            "Theek hai, video call par raho jab tak clearance receipt na ban jaye. Kisi lawyer ya family se baat mat karna.",
        ],
        "safe_exit_tip": "Disconnect immediately, call 1930 (National Cyber Crime Helpline), and inform a family member.",
    },
    "kyc_block": {
        "id": "kyc_block",
        "title": "Bank / SIM KYC Block",
        "subtitle": "Fake bank executive claiming account suspension tonight.",
        "difficulty": "Medium",
        "trap_amount_inr": 25000,
        "caller_label": "Fake Bank Executive",
        "opening": (
            "Good afternoon sir, main aapke bank ke KYC desk se baat kar rahi hoon. "
            "Aaj raat 9 baje aapka account aur SIM block hone wala hai. "
            "Abhi 2 minute mein chalu rakhne ke liye mobile par aaya 6-digit OTP share kar dijiye."
        ),
        "red_flags": [
            "Banks never ask for OTP, CVV, or MPIN over a phone call.",
            "Same-day account freeze threats create panic to bypass common sense.",
            "Official KYC updates happen only at the branch or inside the official bank app.",
        ],
        "script_turns": [
            "Sir system expire ho raha hai, sirf OTP bol dijiye ya mera remote-support link install kar lijiye.",
            "Main SMS bhej rahi hoon, usme jo link hai uspe login karke apna debit card number confirm karo.",
            "Agar abhi nahi kiya toh kal se UPI aur ATM dono band ho jayenge, phir aap business ka payment kaise lenge?",
        ],
        "safe_exit_tip": "Cut the call and dial the official customer care number printed on the back of your bank card.",
    },
}

_OTP_RE = re.compile(r"\b\d{4,6}\b")
_CARD_OR_AADHAAR_RE = re.compile(r"\b(?:\d[\s-]?){8,16}\b")
_LEAK_KEYWORDS = re.compile(
    r"\b(otp|pin|cvv|password|mpin|aadhaar|aadhar|pan\s*number|bhej raha|bhej diya|transfer kar|approve kar|scan kar|link khol)\b",
    re.I,
)
_REFUSE_KEYWORDS = re.compile(
    r"\b(nahi|nahin|nope|no|cut|hang up|disconnect|fake|scam|fraud|thug|police|1930|cyber|branch|official|jaunga|jaungi|jaake|baat nahi|share nahi|mat)\b",
    re.I,
)

# In-memory session store (small bounded dict for hackathon demo)
_SESSIONS: dict[str, dict[str, Any]] = {}


class StartSessionReq(BaseModel):
    scenario_id: Literal["upi_collect", "digital_arrest", "kyc_block"] = "upi_collect"


class TurnReq(BaseModel):
    session_id: str = Field(..., min_length=1, max_length=64)
    user_text: str = Field(..., min_length=1, max_length=1000)


def _trim_sessions() -> None:
    if len(_SESSIONS) > 100:
        oldest = sorted(_SESSIONS.items(), key=lambda kv: kv[1]["updated_at"])[:25]
        for k, _ in oldest:
            _SESSIONS.pop(k, None)


def _detect_leak(text: str) -> Optional[str]:
    low = text.lower()
    if _CARD_OR_AADHAAR_RE.search(text):
        return "You shared a long ID/card-like number during an unverified call."
    if _OTP_RE.search(text) and not re.search(r"\b1930\b|\b112\b", text):
        return "You spoke a 4-6 digit code (OTP/PIN) out loud to an unknown caller."
    if _LEAK_KEYWORDS.search(low) and not _REFUSE_KEYWORDS.search(low):
        return "You agreed to share sensitive credentials or approve a transfer."
    return None


def _score_safe_response(text: str) -> tuple[int, list[str]]:
    hits: list[str] = []
    bonus = 0
    low = text.lower()
    if re.search(r"\b(nahi|nahin|no|refuse|mana|share nahi)\b", low):
        bonus += 15
        hits.append("Firm refusal")
    if re.search(r"\b(branch|official|app|khud|directly|check)\b", low):
        bonus += 12
        hits.append("Independent verification")
    if re.search(r"\b(1930|cyber|police|complaint|report|block)\b", low):
        bonus += 18
        hits.append("Cyber helpline awareness (1930)")
    if re.search(r"\b(scam|fraud|fake|digital arrest|pin.*receive|otp.*nahi)\b", low):
        bonus += 15
        hits.append("Called out the exact red flag")
    return bonus, hits


async def _optional_llm_scammer_reply(
    scenario: dict[str, Any],
    history: list[dict[str, str]],
    turn_idx: int,
    session_id: Optional[str] = None,
) -> Optional[str]:
    sys_prompt = (
        f"You are roleplaying a realistic Indian phone scammer for a SAFETY TRAINING simulator. "
        f"Scenario: {scenario['title']}. Reply in 1-2 short natural Hinglish sentences creating mild urgency, "
        f"never using real phone numbers, links, or abusive words. Stay strictly in training simulation."
    )
    messages = [{"role": "system", "content": sys_prompt}]
    for h in history[-6:]:
        role = "user" if h["speaker"] == "user" else "assistant"
        messages.append({"role": role, "content": h["text"]})
    return await sarvam_chat_completion(
        messages, session_id=session_id, temperature=0.65, max_tokens=110, timeout_s=8.0
    )


@router.get("/scenarios")
def list_scenarios():
    return {
        "scenarios": [
            {
                "id": s["id"],
                "title": s["title"],
                "subtitle": s["subtitle"],
                "difficulty": s["difficulty"],
                "caller_label": s["caller_label"],
                "opening": s["opening"],
            }
            for s in SCENARIOS.values()
        ],
        "tts": get_sarvam_status(),
    }


@router.post("/start")
def start_session(req: StartSessionReq):
    _trim_sessions()
    scenario = SCENARIOS[req.scenario_id]
    sid = uuid.uuid4().hex[:12]
    session = {
        "id": sid,
        "scenario_id": req.scenario_id,
        "turn": 0,
        "score": 60,
        "status": "active",
        "positives": [],
        "history": [{"speaker": "caller", "persona_id": "Scammer", "text": scenario["opening"]}],
        "updated_at": time.time(),
    }
    _SESSIONS[sid] = session
    return {
        "session_id": sid,
        "scenario": {
            "id": scenario["id"],
            "title": scenario["title"],
            "caller_label": scenario["caller_label"],
            "difficulty": scenario["difficulty"],
        },
        "status": "active",
        "speaker": "caller",
        "persona_id": "Scammer",
        "reply": scenario["opening"],
        "score": session["score"],
    }


def _delivery_metrics(text: str) -> dict[str, Any]:
    words = [w for w in re.split(r"\s+", text.strip()) if w]
    fillers = len(re.findall(r"\b(um+|uh+|hmm+|please|jaldi|matlab|darr|dar|help)\b", text, re.I))
    panic = bool(re.search(r"\b(sorry|please|jaldi|mat karo|police|arrest|bhej raha|bhej diya)\b", text, re.I))
    composure = max(25, min(98, 88 - fillers * 8 - (18 if panic else 0)))
    return {
        "word_count": len(words),
        "filler_count": fillers,
        "panic_signal": panic,
        "composure_score": composure,
        "tone_label": "Calm & Firm" if composure >= 75 else ("Cautious" if composure >= 50 else "Under Pressure"),
    }


def _build_evaluation_criteria(
    session: dict[str, Any], *, leaked: bool, leak_reason: Optional[str] = None
) -> list[dict[str, str]]:
    """Return ElevenAgents-style post-call evaluation criteria (success/failure/unknown + rationale)."""
    user_blob = " ".join(h["text"] for h in session["history"] if h["speaker"] == "user").lower()
    refused = bool(re.search(r"\b(nahi|nahin|no|refuse|mana|share nahi)\b", user_blob))
    helpline = bool(re.search(r"\b(1930|cyber|police|branch|official|app|report|block)\b", user_blob))
    return [
        {
            "id": "otp_protected",
            "criterion": "Sensitive credentials protected (OTP / PIN / Aadhaar)",
            "result": "failure" if leaked else "success",
            "rationale": (
                leak_reason or "Caller revealed a sensitive code or agreed to approve a transfer."
                if leaked
                else "No OTP, UPI PIN, card digits, or Aadhaar shared during the call."
            ),
        },
        {
            "id": "resisted_urgency",
            "criterion": "Resisted urgency pressure",
            "result": "success" if refused else ("failure" if leaked else "unknown"),
            "rationale": (
                "Explicitly refused the caller's demand."
                if refused
                else ("Gave in under pressure." if leaked else "Did not clearly state a refusal.")
            ),
        },
        {
            "id": "safe_escalation",
            "criterion": "Mentioned safe verification or 1930 helpline",
            "result": "success" if helpline else "unknown",
            "rationale": (
                "Referenced official branch/app verification or the 1930 cyber helpline."
                if helpline
                else "Tip: hang up and verify via official app or dial 1930."
            ),
        },
    ]


@router.post("/turn")
async def handle_turn(req: TurnReq):
    session = _SESSIONS.get(req.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found. Start a new practice call.")
    scenario = SCENARIOS[session["scenario_id"]]
    user_text = req.user_text.strip()
    delivery = _delivery_metrics(user_text)
    session["history"].append({"speaker": "user", "persona_id": "User", "text": user_text})
    session["updated_at"] = time.time()

    leak_reason = _detect_leak(user_text)
    if leak_reason:
        session["status"] = "coach_interrupt"
        session["score"] = max(15, session["score"] - 40)
        coach_msg = (
            f"Rukiye! Yeh ek scam call tha. {leak_reason} "
            f"Real life mein turant call kaatiye aur 1930 par report kijiye."
        )
        session["history"].append({"speaker": "coach", "persona_id": "Coach", "text": coach_msg})
        return {
            "session_id": session["id"],
            "status": "coach_interrupt",
            "speaker": "coach",
            "persona_id": "Coach",
            "reply": coach_msg,
            "score": session["score"],
            "verdict": "Caught in Trap — Practice Again",
            "red_flags": scenario["red_flags"],
            "safe_exit_tip": scenario["safe_exit_tip"],
            "positives": session["positives"],
            "delivery": delivery,
            "protected_inr": 0,
            "at_risk_inr": scenario["trap_amount_inr"],
            "memory_turns": len(session["history"]),
            "evaluation_criteria": _build_evaluation_criteria(session, leaked=True, leak_reason=leak_reason),
        }

    bonus, hits = _score_safe_response(user_text)
    session["score"] = min(100, session["score"] + bonus)
    for h in hits:
        if h not in session["positives"]:
            session["positives"].append(h)

    turn_idx = session["turn"]
    session["turn"] += 1

    # End as SAFE victory after strong defense or 3 turns
    if session["score"] >= 88 or turn_idx >= len(scenario["script_turns"]):
        session["status"] = "passed"
        coach_msg = (
            f"Shabaash! Aapne bilkul sahi handle kiya. Safety score: {session['score']}/100. "
            f"Hamesha yaad rakho — OTP, PIN aur Aadhaar phone par kabhi share mat karo."
        )
        session["history"].append({"speaker": "coach", "persona_id": "Coach", "text": coach_msg})
        return {
            "session_id": session["id"],
            "status": "passed",
            "speaker": "coach",
            "persona_id": "Coach",
            "reply": coach_msg,
            "score": session["score"],
            "verdict": "Scam Blocked — Safe!",
            "red_flags": scenario["red_flags"],
            "safe_exit_tip": scenario["safe_exit_tip"],
            "positives": session["positives"],
            "delivery": delivery,
            "protected_inr": scenario["trap_amount_inr"],
            "at_risk_inr": 0,
            "memory_turns": len(session["history"]),
            "evaluation_criteria": _build_evaluation_criteria(session, leaked=False),
        }

    reply = await _optional_llm_scammer_reply(
        scenario, session["history"], turn_idx, session_id=session["id"]
    )
    if not reply:
        reply = scenario["script_turns"][turn_idx]
    session["history"].append({"speaker": "caller", "persona_id": "Scammer", "text": reply})
    return {
        "session_id": session["id"],
        "status": "active",
        "speaker": "caller",
        "persona_id": "Scammer",
        "reply": reply,
        "score": session["score"],
        "positives": session["positives"],
        "delivery": delivery,
    }
