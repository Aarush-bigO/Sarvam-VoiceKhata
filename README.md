# 🎙️ Sarvam-VoiceKhata · बोल हिसाब — Bharat's Expressive Voice OS

> **Sarvam AI Year-End Hackathon 2026 · Track: `Beta Testers` (Powered by Sarvam's latest TTS model)**  
> *"Business, safety, and family care in India happen out loud. Your voice OS should listen and speak back like home."*

**Sarvam-VoiceKhata** is a **Sarvam-first voice OS & 5-avatar 3D WebGL studio** built for every Indian business & family (`Retail`, `Medical`, `Cafe`, `Clinic`, `B2B`) using **5 Sarvam AI APIs** (**Sarvam's latest TTS model** + **Sarvam Translate `mayura:v1`** + **Sarvam STT `saaras:v4`** + **Sarvam LLM `sarvam-105b-conversations`** + **Sarvam Document Parse**, with zero-key local fallbacks) across **10 Indian languages** (`hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `mr-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `od-IN`, `pa-IN`).

---

## Live Verified Benchmarks (Measured Dec 29, 2026)

| Sarvam API | Status | Real Measured Latency | Notes |
|---|---|---|---|
| **Sarvam Chat LLM (`sarvam-105b-conversations`, `/v2`)** | HTTP 200 | **158 ms** | Voice-agent replies w/ `x-session-affinity` |
| **Sarvam STT (`saaras:v4`)** | HTTP 200 | **496 ms** | Transcribed our 8 kHz Hindi scam alert clip |
| **Sarvam's latest TTS model** | HTTP 200 | **922 ms – 1994 ms** | Verified across `hi-IN`, `ta-IN`, `bn-IN`, `mr-IN`, `od-IN` (`8 kHz` & `24 kHz`) |
| **Sarvam Translate (`mayura:v1`)** | HTTP 200 | **1951 ms** | Chained live into TTS (`hi-IN` → `ta-IN` medical notice) |
| **Sarvam Document Parse** | Wired | — | Paper khata / GST bill parsing w/ zero-key fallback |

> **Real Before/After Fix Shipped:** During live testing we caught `#204` spoken as `"hashtag 204"`, `HSN 1006` read as `"ek hazaar che"`, and `GSTR-3B` split with an awkward pause. We reported these findings to Sarvam and shipped the normalizer directly in `backend/sarvam_tts.py` (`11.2s` → **`10.4s`**, clean `"number 204"`, `"1 0 0 6"`, `"GSTR 3B"`).

---

## ✨ Sarvam Suite (10 Live Voice Modes — Deep-Linkable via `?mode=...`)

| Mode | Deep Link | What It Does |
|---|---|---|
| **Voice Studio** | `?mode=studio` | ElevenLabs-style creator playground across **9 distinct real voices**, 10 Indian languages, `[Audio Tags]`, speed slider (`0.75x–1.30x`), `8 kHz` vs `24 kHz`, **clickable Canvas waveform player**, A/B take history, and 1-click `.WAV` download. |
| **Scam Shield** | `?mode=scam` | Practice **UPI Collect, Digital-Arrest & KYC scam calls** in Hinglish with live Coach interrupts, **3 red flags**, post-call **evaluation criteria**, and **Fraud Shielded (`₹`)**. |
| **Bharat Bridge + Live Interpreter + Software Soundbox** | `?mode=translate` | **Voice-to-Voice Interpreter** (`MediaRecorder webm/opus` → **`saaras:v4` STT** → **`mayura:v1` Translate** → **Sarvam TTS** w/ per-stage latency), text translate & speak across 10+ Indian languages, and a **₹0-hardware Software Soundbox**. |
| **Payout Sync (8 Platforms)** | `?mode=payouts` | Reconcile **Swiggy, Zomato, Blinkit, Zepto, Amazon, Flipkart, Razorpay & PhonePe** settlement CSVs or idempotent webhooks (`/api/integrations/webhook/{platform}`), flag commission overcharges, post net payouts straight to SQLite, and hear a spoken Hinglish summary. |
| **Beta Eval Lab** | `?mode=eval` | **13 Indic/BFSI/alphanumeric stress cases** with **`8 kHz Phone` vs `24 kHz Studio`**, `dict_id` A/B testing, **Entity Preservation %**, human error tagging, and 1-click **Markdown report export**. |
| **Roz Care** | `?mode=roz` | Gentle, slow-paced (`0.88x`) family & elder check-ins (morning medicine, evening chat, scam safety tip, hydration). |
| **Desi Radio-Drama Studio** | `?mode=drama` | Turn a daily summary, folk tale, or **uploaded PDF / text** into a multi-voice script with `[Audio Tags]`, `Take 1/2/3` A/B switcher, and ambient SFX mixing. |
| **Debate Arena + Custom AI Roleplay** | `?mode=debate` | Spar on 3 built-in modes OR **any custom scenario** (`US Visa Interview`, `Investor Pitch`, `Angry Refund`, `Salary Negotiation`, `Clinic OPD Desk`) with live Mic input and **WPM pace, confidence, clarity, filler-word, and argument scorecard**. |
| **WhatsApp Voice Bot** | `?mode=whatsapp` | Zero-app `@whiskeysockets/baileys` + `ffmpeg` Opus bridge connecting `.ogg` voice notes to live `/api/whatsapp/transcribe` (Sarvam STT) and replying via **Sarvam's latest TTS model**. |
| **Agent Sync** | `?mode=sync` | Dual-agent demo where two VoiceKhata shop agents negotiate in Hindi and switch to an audible dual-tone sync burst to reconcile the invoice JSON. |

---

## 🏢 Built for Every Indian Business + Live World Voice OS
Switch voice prompts, center whisper, and Business & UPI defaults in one tap:
- **Retail** · **Medical (Pharmacy)** · **Cafe (Bakery & Food)** · **Clinic (Salon & Coaching)** · **B2B (Traders & Freelance)**
- **Ask Anything Live (`backend/live_world.py`):** Zero-key real-time **Weather** (`Open-Meteo`), **Crypto INR/USD** (`CoinGecko`), **Breaking India News** (`Google News RSS`), and **World Knowledge** (`Wikipedia`) — synthesized live in spoken Hinglish/English by **`sarvam-105b-conversations`** and spoken aloud via **Sarvam's latest TTS model**!

---

## 🛡️ `Sarvam-Safe` Production Guards Built In
- **Self-healing TTS payload & speaker upgrade:** auto-switches `inputs` → `text` and upgrades legacy speaker IDs when required by the active endpoint (cached after first retry), with a `90s` timeout and model-aware `pitch`/`loudness` handling.
- **Business-code normalizer:** `#204` → `number 204`, `HSN 1006` → `1 0 0 6`, `GSTR-3B` → `GSTR 3B`, `₹` → `rupaye`, and spaced BFSI acronyms.
- **Odia & null-LID guard:** canonicalizes `or-IN` ↔ `od-IN` and rejects `"None"` / invalid language strings.
- **Indic-grapheme-safe sentence chunker:** splits at sentence boundaries including Devanagari *danda* (`।`) without slicing consonants off combining *matras*.
- **Credit & dead-air protection:** rejects empty/silence transcripts before LLM/TTS calls, tracks HTTP `402` credit exhaustion, and refuses plaintext `http://` endpoints.
- **Zero-bleed barge-in & live telemetry:** immediate audio buffer flush + live **Avg TTFB (`ms`)**, **LRU Cache Hits**, **Fraud Shielded (`₹`)**, and **Est. TTS Cost (`₹`)**.
- **LLM safety (`sarvam-105b-conversations` on `/v2`):** uses `https://api.sarvam.ai/v2/chat/completions`, sends `x-session-affinity`, normalizes `developer` → `system`, and handles `content: null` gracefully.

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
│   ├── sarvam_tts.py            # Sarvam's latest TTS model adapter (self-healing + business normalizer)
│   ├── sarvam_translate.py      # Sarvam Translate (mayura:v1) adapter w/ zero-key fallback
│   ├── sarvam_llm.py            # Sarvam Chat LLM primary adapter (/v2/chat/completions)
│   ├── routers/
│   │   ├── voice_studio.py      # Module 1: Creator playground (9 real voices + WAV export)
│   │   ├── scam_shield.py       # Module 2: UPI / KYC / Digital-Arrest trainer
│   │   ├── translate_bridge.py  # Module 3: Bharat Bridge + Live Interpreter + Soundbox
│   │   ├── platform_sync.py     # Module 4: 8-Platform Payout Sync (CSV/Webhook -> SQLite)
│   │   ├── audio_drama.py       # Module 5: Radio-Drama + PDF/paste + ambient mixer
│   │   ├── debate_arena.py      # Module 6: Debate + Custom AI Roleplay scorecard
│   │   ├── whatsapp.py          # Module 7: Live STT + voice-note webhook
│   │   ├── roz_care.py          # Module 8: Elder/family warm care check-ins
│   │   ├── agent_handshake.py   # Module 9: Dual-tone agent invoice sync
│   │   └── beta_eval.py         # Module 10: 13-case 8kHz/24kHz Beta Eval Lab
│   ├── tests/
│   │   └── test_sarvam_safe.py  # 17 regression tests for Voice/Translate/Payout/LLM/STT/Eval guards
│   └── ...                      # Ledger, NLU, Watchdog, MCP, SQLite DB
├── frontend/
│   ├── public/avatars/          # 5 WebGL 3D avatars + animations/poses
│   └── src/
│       ├── lib/businessProfiles.ts  # 5 sector presets (Retail/Medical/Cafe/Clinic/B2B)
│       └── components/              # AtelierMenu, SarvamSuitePanel, Avatar3DStage, BentoTabs
└── whatsapp_bridge/             # Baileys + ffmpeg Opus WhatsApp Web bridge
```

## 📄 License
[MIT](./LICENSE)
