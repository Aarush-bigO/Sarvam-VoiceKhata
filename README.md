# 🎙️ Sarvam-VoiceKhata · बोल हिसाब — Bharat's Expressive Voice OS

> **Sarvam AI Year-End Hackathon 2026 · Track: `Beta Testers` (Powered by Sarvam's latest TTS model)**  
> *"Business, safety, and family care in India happen out loud. Your voice OS should listen and speak back like home."*

**Sarvam-VoiceKhata** is a **Sarvam-first voice operating system & 5-avatar 3D WebGL studio** built for Bharat (**Sarvam's latest TTS model** + **Sarvam STT** + **Sarvam LLM**, with zero-key local fallbacks) across **10 Indian languages** (`hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `mr-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `od-IN`, `pa-IN`).

---

## ✨ Sarvam Suite (7 Live Voice Modes in the `Sarvam` Tab)

| Mode | What It Does |
|---|---|
| **Beta Eval Lab** | **13 Indic/BFSI/alphanumeric stress cases** (incl. `sarvamai/tts-general-benchmark` domains: `Insane Repetition`, `Indianisms`, `Emergency Alert`, plus `INR`, `UPI/OTP/KYC`, `GSTIN/IFSC`, `Odia od-IN`, `Tanglish`, `Banglish`, `Marathi`, `Telugu`, messy URLs/markdown) with **`8 kHz Phone` vs `24 kHz Studio`** toggle, `dict_id` pronunciation A/B testing, **Entity Preservation %**, human error tagging, and 1-click **Markdown Beta Report export**. |
| **Scam Shield** | Practice **UPI Collect, Digital-Arrest & KYC scam calls** in Hinglish. Speaking an OTP/PIN triggers an instant Coach interrupt with **3 red flags**, safety score, **composure/tone delivery metrics**, and real session **Fraud Shielded (`₹`)**. |
| **Desi Radio-Drama Studio** | Turn a daily khata recap, folk tale, or **uploaded PDF / pasted text** into an emotion-tagged multi-voice script with inline editing, single-line regeneration, and ambient SFX mixing (`rain`, `bazaar`, `train`, `temple_bell`). |
| **Debate / Negotiation Arena** | Spar against a tough buyer, loan officer, or hiring lead with live Mic input and instant **WPM pace, confidence, clarity, filler-word, and argument scorecard**. |
| **WhatsApp Voice Bot** | Zero-app `@whiskeysockets/baileys` + `ffmpeg` Opus bridge (`whatsapp_bridge/`) connecting incoming `.ogg` voice notes to live `/api/whatsapp/transcribe` (Sarvam STT w/ keyterm prompting & `language_probability` preserved) and replying via **Sarvam's latest TTS model**. |
| **Roz Care** | Gentle, slow-paced (`0.88x`) family & elder check-ins (morning medicine, evening chat, daily scam safety tip, hydration). |
| **Agent Sync** | Gibberlink-inspired dual-agent demo where two VoiceKhata shop agents negotiate in Hindi and switch to an audible dual-tone sync burst to reconcile the invoice JSON. |

---

## 🛡️ `Sarvam-Safe` Production Guards Built In
- **Model-aware TTS payload:** omits `pitch`/`loudness` on legacy `v3` models while keeping full prosody on newer models.
- **Odia & null-LID guard:** canonicalizes `or-IN` ↔ `od-IN` (`SARVAM_ODIA_CODE`) and rejects `"None"` / invalid language strings.
- **Indic-grapheme-safe sentence chunker:** splits at sentence boundaries including Devanagari *danda* (`।`) without slicing consonants off combining *matras*.
- **Credit & dead-air protection:** rejects empty/silence transcripts before LLM/TTS calls, tracks HTTP `402` credit exhaustion with a visible UI warning + instant fallback audio, and rejects plaintext `http://` endpoints.
- **Zero-bleed barge-in & live telemetry:** immediate client-side audio buffer flush + live **Avg TTFB (`ms`)**, **LRU Cache Hits**, **Fraud Shielded (`₹`)**, and **Est. TTS Cost (`₹`)** strip.
- **LLM safety (`sarvam-105b-conversations` on `/v2`):** uses Sarvam Token Factory `https://api.sarvam.ai/v2/chat/completions`, sends `x-session-affinity` for replica prompt caching, rewrites unsupported `developer` roles to `system`, never disables reasoning on Hinglish tool calls, and handles HTTP 200 `content: null` gracefully.

---

## 🧠 Core VoiceKhata Engine (Already Integrated)
- **5-Avatar 3D WebGL Stage:** Real-time lip-sync, gestures, moods, and full-body poses (`Riya`, `Chetana`, `Kabir`, `Meera`, `Kalpana`).
- **Voice Bookkeeping & GST:** Hinglish NLU + bill/khata scan + GSTR-3B summaries + HSN lookup + SQLite WAL persistence.
- **Udhaar Recovery & PayScore:** Thompson-Sampling reminder optimizer + UPI payment URIs + Z-score anomaly watchdog.
- **MCP Server (`/api/mcp`):** JSON-RPC 2.0 tool interface for ledger, HSN, and GST queries.

---

## 🚀 Quickstart

### 1. Environment (`backend/.env`, gitignored — see `.env.example`)
```env
SARVAM_API_KEY=your_sarvam_key
SARVAM_TTS_MODEL=your_model_id
# Optional fallbacks
GROQ_API_KEY=
```

### 2. Backend (Port `8001` matches `frontend/.env.local`)
```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8001
```

### 3. Frontend (Port `3000`)
```bash
cd frontend
npm install
npm run dev -- --port 3000
```

### 4. WhatsApp Bridge (Optional, requires `ffmpeg` on PATH)
```bash
cd whatsapp_bridge
npm install
VOICEKHATA_API_URL=http://127.0.0.1:8001 npm start
```

---

## 🗂️ Repository Layout
```text
Sarvam-VoiceKhata/
├── backend/
│   ├── main.py                  # FastAPI app, /api/tts, WebSocket /ws/voice
│   ├── sarvam_tts.py            # Sarvam's latest TTS model adapter (10 Indic languages)
│   ├── sarvam_llm.py            # Sarvam Chat LLM primary adapter
│   ├── routers/
│   │   ├── scam_shield.py       # Module 1: UPI / KYC / Digital-Arrest trainer
│   │   ├── audio_drama.py       # Module 2: Radio-Drama + PDF/paste + ambient mixer
│   │   ├── debate_arena.py      # Module 3: Sparring + WPM/confidence scorecard
│   │   ├── whatsapp.py          # Module 4: Live STT + voice-note webhook
│   │   ├── roz_care.py          # Module 5: Elder/family warm care check-ins
│   │   ├── agent_handshake.py   # Module 6: Dual-tone agent invoice sync
│   │   └── beta_eval.py         # Module 7: 10-case 8kHz/24kHz Beta Eval Lab
│   ├── tests/
│   │   └── test_sarvam_safe.py  # Regression tests for TTS/LLM/STT/Eval guards
│   └── ...                      # Ledger, NLU, Watchdog, MCP, SQLite DB
├── frontend/
│   ├── public/avatars/          # 5 WebGL 3D avatars + animations/poses
│   └── src/components/          # SarvamSuitePanel, Avatar3DStage, BentoTabs
└── whatsapp_bridge/             # Baileys + ffmpeg Opus WhatsApp Web bridge
```

## 📄 License
[MIT](./LICENSE)
