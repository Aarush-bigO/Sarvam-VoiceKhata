"""Module 3: Debate / Negotiation Arena.

Real-time Hinglish sparring partner for customer bargaining, loan pitches,
and placement/UPSC mock interviews — with instant fluency, filler-word,
and argument scorecard.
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

router = APIRouter(prefix="/api/debate-arena", tags=["Debate Arena"])

ARENA_MODES: dict[str, dict[str, Any]] = {
    "customer_bargain": {
        "id": "customer_bargain",
        "title": "Tough Customer Bargaining",
        "subtitle": "Defend your shop margin without losing a loyal buyer.",
        "opponent": "Bazaar Buyer (Rakesh)",
        "opening": (
            "Bhaiya side wale supplier se yahi package 150 rupaye sasta mil raha hai. "
            "Agar aap discount nahi doge toh main wahin se regular kharid lunga."
        ),
        "rebuttals": [
            "Quality toh sab same hi hoti hai. Main har mahine 10,000 ka saman leta hoon — kuch toh kam karo!",
            "Theek hai, udhaar par 15 din ke liye de do phir? Uske bina deal mushkil hai.",
            "Chalo dekhte hain, aap apne last best offer mein kya value add kar sakte ho?",
        ],
    },
    "loan_pitch": {
        "id": "loan_pitch",
        "title": "Bank / Mudra Loan Pitch",
        "subtitle": "Convince the credit officer with clean cashflow numbers.",
        "opponent": "Credit Officer (Mehta ji)",
        "opening": (
            "Aapko 3 lakh ka working capital loan chahiye. Lekin mujhe bataiye, pichhle teen mahine ka "
            "aapka net profit aur udhaar recovery ratio kitna raha?"
        ),
        "rebuttals": [
            "Numbers theek lag rahe hain, par agar festival season ke baad demand 20% gir gayi toh EMI kaise chalegi?",
            "Aapke paas digital UPI/GST trail kitna percent hai? Cash entries par hum risk weight zyada lagate hain.",
            "Last question — yeh paisa inventory mein jayega ya puraana udhaar chukane mein?",
        ],
    },
    "mock_interview": {
        "id": "mock_interview",
        "title": "Placement / Startup Mock",
        "subtitle": "Tight 3-round Hinglish pressure Q&A with instant scorecard.",
        "opponent": "Hiring Lead (Ananya)",
        "opening": (
            "Welcome! Seedha mudde par aate hain: apne sabse strong project ka ek real problem batao "
            "jisse aapne actual user ko measurable benefit diya ho."
        ),
        "rebuttals": [
            "Interesting. Agar aapka primary API ya model kal down ho jaye, toh aapka fallback architecture kya hai?",
            "Time aur budget half hota toh aapka pehla cut kya hota aur kyun?",
            "Good framing. Ek line mein bataiye — aapko kyun select karein?",
        ],
    },
}

_FILLER_RE = re.compile(r"\b(um+|uh+|hmm+|like|matlab|basically|actually|yaar|you know)\b", re.I)
_DATA_RE = re.compile(r"\d+%|\d+\s*(lakh|hazaar|rupay|rs|inr|ms|sec|day|din|month|mahine)|₹\s*\d+", re.I)
_STRUCTURE_RE = re.compile(r"\b(first|pehle|second|doosra|kyunki|because|therefore|isliye|example|data|profit|margin|fallback|quality|value)\b", re.I)

_ARENA_SESSIONS: dict[str, dict[str, Any]] = {}


CUSTOM_ROLEPLAY_PRESETS: list[dict[str, str]] = [
    {
        "id": "visa_officer",
        "label": "US Visa Interview",
        "role": "Consular Visa Officer",
        "scenario": "B1/B2 or F1 visa interview probing ties to India, funding, and study/travel intent.",
    },
    {
        "id": "investor_pitch",
        "label": "Investor Pitch",
        "role": "Seed VC Partner",
        "scenario": "Skeptical seed investor grilling traction, moat, unit economics, and why now.",
    },
    {
        "id": "angry_refund",
        "label": "Angry Customer Refund",
        "role": "Upset Customer (Arjun)",
        "scenario": "Customer demanding an urgent full refund on a delayed order without escalating to bad reviews.",
    },
    {
        "id": "salary_neg",
        "label": "Salary Negotiation",
        "role": "HR Director (Priya)",
        "scenario": "Final offer negotiation where candidate must defend higher base + ESOPs with concrete impact.",
    },
    {
        "id": "opd_triage",
        "label": "Clinic OPD Desk",
        "role": "Anxious Patient Family Member",
        "scenario": "Calm multilingual clinic front-desk triage handling wait-time frustration and slot booking.",
    },
]


class ArenaStartReq(BaseModel):
    mode_id: Literal["customer_bargain", "loan_pitch", "mock_interview", "custom"] = "customer_bargain"
    custom_role: Optional[str] = Field(default=None, max_length=80)
    custom_scenario: Optional[str] = Field(default=None, max_length=300)


class ArenaTurnReq(BaseModel):
    session_id: str = Field(..., min_length=1, max_length=64)
    user_text: str = Field(..., min_length=1, max_length=1500)
    duration_s: Optional[float] = Field(default=None, ge=0.5, le=300.0)


def _compute_scorecard(user_turns: list[str], total_duration_s: float = 0.0) -> dict[str, Any]:
    joined = " ".join(user_turns)
    words = [w for w in re.split(r"\s+", joined.strip()) if w]
    fillers = len(_FILLER_RE.findall(joined))
    data_points = len(_DATA_RE.findall(joined))
    structure_hits = len(_STRUCTURE_RE.findall(joined))

    word_count = len(words)
    # Estimate speaking duration if caller didn't time mic capture (~130 WPM baseline)
    eff_dur = total_duration_s if total_duration_s >= 1.0 else max(4.0, word_count / 2.2)
    wpm = round((word_count / eff_dur) * 60) if word_count > 0 else 0
    if wpm > 165:
        pace_label = "Fast / Rushed"
    elif 105 <= wpm <= 165:
        pace_label = "Calm & Crisp"
    else:
        pace_label = "Slow / Deliberate"

    if fillers >= 3:
        confidence_label = "Hesitant"
    elif data_points >= 1 and fillers <= 1:
        confidence_label = "Commanding"
    else:
        confidence_label = "Steady"

    fluency = max(35, min(98, 86 - fillers * 6 + (6 if word_count >= 25 else 0)))
    clarity = max(40, min(98, 62 + structure_hits * 8 + (6 if word_count >= 18 else 0)))
    argument = max(40, min(98, 58 + data_points * 10 + structure_hits * 5))
    overall = round(fluency * 0.30 + clarity * 0.35 + argument * 0.35)

    tips: list[str] = []
    if fillers > 2:
        tips.append(f"Trim filler words ({fillers} detected — pause silently instead of 'matlab/um').")
    if data_points == 0:
        tips.append("Drop at least one concrete number (price, margin %, days, or impact).")
    if structure_hits < 2:
        tips.append("Use a 2-step frame: 'Pehle fact, phir solution'.")
    if not tips:
        tips.append("Strong, concise framing with solid evidence — keep this cadence.")

    return {
        "overall": overall,
        "fluency": fluency,
        "clarity": clarity,
        "argument": argument,
        "word_count": word_count,
        "filler_count": fillers,
        "data_points": data_points,
        "wpm": wpm,
        "pace_label": pace_label,
        "confidence_label": confidence_label,
        "tips": tips,
    }


async def _optional_llm_rebuttal(
    mode: dict[str, Any], history: list[dict[str, str]], session_id: Optional[str] = None
) -> Optional[str]:
    sys_prompt = (
        f"You are {mode['opponent']} in a Hinglish sparring simulator ({mode['title']}). "
        f"Give one sharp, respectful counter-question in 1-2 short sentences."
    )
    messages = [{"role": "system", "content": sys_prompt}] + [
        {"role": "user" if h["speaker"] == "user" else "assistant", "content": h["text"]}
        for h in history[-6:]
    ]
    return await sarvam_chat_completion(
        messages, session_id=session_id, temperature=0.7, max_tokens=110, timeout_s=8.0
    )


@router.get("/modes")
def list_modes():
    return {
        "modes": [
            {
                "id": m["id"],
                "title": m["title"],
                "subtitle": m["subtitle"],
                "opponent": m["opponent"],
                "opening": m["opening"],
            }
            for m in ARENA_MODES.values()
        ],
        "custom_presets": CUSTOM_ROLEPLAY_PRESETS,
        "tts": get_sarvam_status(),
    }


@router.post("/start")
async def start_arena(req: ArenaStartReq):
    if len(_ARENA_SESSIONS) > 100:
        oldest = sorted(_ARENA_SESSIONS.items(), key=lambda kv: kv[1]["updated_at"])[:25]
        for k, _ in oldest:
            _ARENA_SESSIONS.pop(k, None)

    if req.mode_id == "custom":
        role = (req.custom_role or "Expert Counterpart").strip()
        scenario = (req.custom_scenario or "A realistic high-stakes spoken negotiation.").strip()
        mode = {
            "id": "custom",
            "title": role,
            "opponent": role,
            "subtitle": scenario,
            "opening": f"Chaliye shuru karte hain. Main {role} hoon — {scenario} Pehle apna point clearly rakhiye.",
            "rebuttals": [
                "Interesting point — par iska exact number ya real proof kya hai?",
                "Agar main isko abhi reject kar doon toh aapka next best option kya hoga?",
                "Fair enough. Ek crisp closing line mein deal ya decision close kijiye.",
            ],
        }
        opening_llm = await sarvam_chat_completion(
            [
                {
                    "role": "system",
                    "content": (
                        f"You are {role}. Scenario: {scenario}. "
                        "Open the roleplay in natural spoken Hinglish or English (1-2 crisp, realistic sentences, no markdown)."
                    ),
                },
                {"role": "user", "content": "Start the conversation."},
            ],
            temperature=0.65,
            max_tokens=110,
            timeout_s=7.0,
        )
        opening = opening_llm or mode["opening"]
    else:
        mode = ARENA_MODES[req.mode_id]
        opening = mode["opening"]

    sid = uuid.uuid4().hex[:12]
    _ARENA_SESSIONS[sid] = {
        "id": sid,
        "mode_id": req.mode_id,
        "mode_meta": mode,
        "turn": 0,
        "user_turns": [],
        "history": [{"speaker": "opponent", "text": opening}],
        "updated_at": time.time(),
    }
    return {
        "session_id": sid,
        "mode": {"id": mode["id"], "title": mode["title"], "opponent": mode["opponent"]},
        "persona_id": "Debater",
        "reply": opening,
        "round": 1,
    }


@router.post("/turn")
async def arena_turn(req: ArenaTurnReq):
    session = _ARENA_SESSIONS.get(req.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Arena session not found. Start a new match.")
    mode = session.get("mode_meta") or ARENA_MODES[session["mode_id"]]
    user_text = req.user_text.strip()
    session["user_turns"].append(user_text)
    if req.duration_s:
        session["total_duration_s"] = session.get("total_duration_s", 0.0) + req.duration_s
    session["history"].append({"speaker": "user", "text": user_text})
    session["updated_at"] = time.time()

    scorecard = _compute_scorecard(session["user_turns"], session.get("total_duration_s", 0.0))
    idx = session["turn"]
    session["turn"] += 1

    if idx >= len(mode["rebuttals"]):
        return {
            "session_id": session["id"],
            "status": "complete",
            "persona_id": "Coach",
            "reply": (
                f"Match complete! Overall score {scorecard['overall']}/100 — "
                f"fluency {scorecard['fluency']}, clarity {scorecard['clarity']}, argument {scorecard['argument']}."
            ),
            "scorecard": scorecard,
        }

    reply = await _optional_llm_rebuttal(mode, session["history"], session_id=session["id"])
    if not reply:
        reply = mode["rebuttals"][idx]
    session["history"].append({"speaker": "opponent", "text": reply})
    return {
        "session_id": session["id"],
        "status": "active",
        "persona_id": "Debater",
        "reply": reply,
        "round": idx + 2,
        "scorecard": scorecard,
    }
