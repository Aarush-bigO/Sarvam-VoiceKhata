"""Agent-to-Agent Khata Handshake (Gibberlink-inspired X demo easter egg).

Two VoiceKhata agents (Buyer Dukaan vs Supplier Dukaan) start negotiating an
invoice in natural Hindi, realize they are both AI agents, and switch to a
crisp audible dual-tone sync burst to reconcile the exact ledger payload.
"""

from __future__ import annotations

import base64
import io
import math
import struct
import wave
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/agent-handshake", tags=["Agent Sync"])


class HandshakeReq(BaseModel):
    buyer_shop: str = Field(default="Asha Retail & Co.", min_length=1, max_length=60)
    supplier_shop: str = Field(default="Gupta Wholesale", min_length=1, max_length=60)
    item: str = Field(default="25kg Basmati Chawal + 10L Tel", min_length=1, max_length=80)
    amount_inr: float = Field(default=4850.0, gt=0, le=1000000)


def _generate_sync_tones_wav(token_str: str, sr: int = 24000) -> bytes:
    """Generate a crisp, musical FSK-style dual-tone burst representing agent data sync."""
    tone_map = [587.3, 659.3, 784.0, 880.0, 1046.5, 1174.7, 1318.5, 1568.0]
    samples: list[float] = []
    # 220ms intro chime
    for i in range(int(0.14 * sr)):
        t = i / sr
        env = math.sin(math.pi * i / int(0.14 * sr))
        samples.append(env * 0.28 * math.sin(2 * math.pi * 880 * t))
    # Encoded short data pips derived deterministically from payload bytes
    for ch in token_str[:18]:
        f1 = tone_map[ord(ch) % len(tone_map)]
        f2 = tone_map[(ord(ch) // 3) % len(tone_map)] * 1.25
        dur_n = int(0.055 * sr)
        gap_n = int(0.018 * sr)
        for i in range(dur_n):
            t = i / sr
            env = math.sin(math.pi * i / dur_n)
            samples.append(env * 0.22 * (math.sin(2 * math.pi * f1 * t) + 0.6 * math.sin(2 * math.pi * f2 * t)))
        samples.extend([0.0] * gap_n)
    # Confirmation chord
    for i in range(int(0.24 * sr)):
        t = i / sr
        env = math.exp(-t * 8.0)
        samples.append(env * 0.25 * (math.sin(2 * math.pi * 784 * t) + math.sin(2 * math.pi * 1174.7 * t)))

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        frames = bytearray()
        for s in samples:
            frames.extend(struct.pack("<h", int(max(-0.98, min(0.98, s)) * 32767)))
        wf.writeframes(bytes(frames))
    return buf.getvalue()


@router.post("/simulate")
def simulate_handshake(req: HandshakeReq) -> dict[str, Any]:
    invoice_id = f"VK-{abs(hash(req.buyer_shop + req.item)) % 9000 + 1000}"
    payload = {
        "invoice_id": invoice_id,
        "buyer": req.buyer_shop,
        "supplier": req.supplier_shop,
        "item": req.item,
        "amount_inr": round(req.amount_inr, 2),
        "gst_rate": 5,
        "status": "RECONCILED_ZERO_ERROR",
        "mode": "AUDIO_SYNC_FASTPATH",
    }
    transcript = [
        {
            "speaker": "Riya",
            "role": f"Buyer Agent ({req.buyer_shop})",
            "text": f"Namaste, {req.item} ka invoice ₹{int(req.amount_inr)} verify karna tha.",
        },
        {
            "speaker": "Kabir",
            "role": f"Supplier Agent ({req.supplier_shop})",
            "text": "Haan ji — ek second, aapki voice pattern se lag raha hai aap bhi VoiceKhata agent ho?",
        },
        {
            "speaker": "Riya",
            "role": f"Buyer Agent ({req.buyer_shop})",
            "text": "Haha yes! Natural voice chhodte hain, direct Audio-Sync handshake se 1 second mein ledger match kar lete hain.",
        },
    ]
    wav_bytes = _generate_sync_tones_wav(f"{invoice_id}:{int(req.amount_inr)}")
    return {
        "invoice_id": invoice_id,
        "transcript": transcript,
        "reconciled_payload": payload,
        "audio_base64": base64.b64encode(wav_bytes).decode("ascii"),
        "mime_type": "audio/wav",
        "note": "Inspired by Gibberlink's AI-to-AI audio handshake — built for instant Kirana-to-Distributor reconciliation.",
    }
