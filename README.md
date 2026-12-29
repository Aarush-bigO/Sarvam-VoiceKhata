<div align="center">

# Sarvam-VoiceKhata

### Universal Multilingual Voice OS & 5-Avatar 3D WebGL Studio

*Speak anything. Any language. Powered by 5 Sarvam AI engines across 10 Indian languages + English, 9 lifelike voices, live world knowledge, and 10 interactive voice workflows.*

<p>
  <img src="https://img.shields.io/badge/Sarvam_AI-Year--End_Hackathon_2026-d6c3a5?style=for-the-badge&labelColor=09090d" alt="Sarvam AI Year-End Hackathon 2026" />
  <img src="https://img.shields.io/badge/Track-Beta_Testers-e6b89c?style=for-the-badge&labelColor=09090d" alt="Track: Beta Testers" />
  <img src="https://img.shields.io/badge/Sarvam_APIs-5_Live_Engines-b8dfd0?style=for-the-badge&labelColor=09090d" alt="5 Sarvam AI APIs" />
  <img src="https://img.shields.io/badge/Languages-10_Indic_+_EN-b8dad6?style=for-the-badge&labelColor=09090d" alt="10 Indian Languages" />
  <img src="https://img.shields.io/badge/Tests-19%2F19_Passing-34d399?style=for-the-badge&labelColor=09090d" alt="19/19 Tests Passing" />
  <img src="https://img.shields.io/badge/License-MIT-fafafa?style=for-the-badge&labelColor=09090d" alt="MIT License" />
</p>

<p>
  <a href="#product-tour">Product Tour</a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#live-verified-benchmarks">Live Benchmarks</a> ·
  <a href="#sarvam-suite-10-live-voice-modes">10-Module Suite</a> ·
  <a href="#sarvam-safe-production-guards">Production Guards</a> ·
  <a href="#quickstart">Quickstart</a>
</p>

<br />

<img src="./docs/screenshots/01-hero-stage.png" alt="Sarvam-VoiceKhata 3D WebGL Hero Stage" width="100%" />

</div>

---

## Why Sarvam-VoiceKhata

Voice is the most natural interface on earth, yet most AI tools trap you in silent text boxes or narrow single-purpose apps. Whether you want to **ask anything live** (real-time weather, breaking news, crypto rates, world knowledge), **direct studio-grade voiceovers**, **translate live across languages**, **rehearse high-stakes interviews**, **train against phone scams**, **check in on elders**, or **run multi-platform business ops**, one universal voice OS should handle it all out loud.

**Sarvam-VoiceKhata** unifies **5 Sarvam AI engines** (**Sarvam's latest TTS model**, **`sarvam-105b-conversations`**, **`saaras:v4` STT**, **`mayura:v1` Translate**, and **Sarvam Document Parse**) inside a real-time **5-avatar 3D WebGL Voice OS** with live world connectors, 10 deep-linkable voice suites, and zero-key local fallbacks.

- **Ask Anything, Any Language:** Speak or type naturally across **English + 10 Indian languages** (`hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `mr-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `od-IN`, `pa-IN`) with live **Weather**, **Breaking News**, **Crypto INR/USD**, and **World Knowledge** synthesized into spoken replies.
- **5-Avatar 3D WebGL Studio:** Real-time facial viseme lip-sync, gestures, moods, and full-body poses across 5 distinct characters (`Riya`, `Chetana`, `Kabir`, `Meera`, `Kalpana`).
- **5-Theme Models Showcase:** Interactive full-page showcase highlighting all 5 Sarvam AI engines with custom interactive shaders, live metrics, and direct module launchers.
- **Built for Everyone (Creators, Families, Students & Businesses):** From **Voice Studio**, **Debate Arena**, **Radio Drama**, **Scam Shield**, and **Roz Care** to **Bharat Bridge**, **8-Rail Payout Sync**, **WhatsApp Bot**, and **Atomic Ledger/GST Ops**.

---

## Product Tour

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/02-models-showcase.png" alt="Models Showcase Hero" width="100%" />
      <br />
      <sub><b>5-Theme Models Showcase</b> · Volumetric beam hero & interactive shader</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/03-models-family.png" alt="Our Family of Models" width="100%" />
      <br />
      <sub><b>Our Family of Models</b> · All 5 Sarvam AI engines in one unified stack</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/04-editorial-menu.png" alt="Editorial Curtain Navigation Menu" width="100%" />
      <br />
      <sub><b>Editorial Curtain Menu</b> · Atmospheric colour crossfade across all 10 modules</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/05-voice-studio.png" alt="Voice Studio Playground" width="100%" />
      <br />
      <sub><b>Voice Studio</b> · 9 human voices, mood tags, speed slider & 24 kHz WAV</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="./docs/screenshots/06-ledger-drawer.png" alt="Obsidian Ledger and Cashbook" width="100%" />
      <br />
      <sub><b>Obsidian Ledger & Cashbook</b> · Voice entries, bill OCR, GST HSN register & 8-rail payout sync</sub>
    </td>
  </tr>
</table>

---

## System Architecture

### 1. End-to-End Voice OS & 5-API Sarvam Pipeline

```mermaid
flowchart LR
    subgraph Client["3D WebGL Frontend (Next.js 14 · 180 kB First Load JS)"]
        UI["Unified Voice Bar + Mic / Camera"]
        AV["5-Avatar 3D WebGL Stage (Lip-Sync + Poses)"]
        MS["5-Theme Models Showcase + Editorial Menu"]
    end

    subgraph Guard["Sarvam-Safe FastAPI Gateway (Python 3)"]
        NLU["Hinglish NLU + Live World Connector"]
        NORM["Business Normalizer (#204, HSN, GSTR-3B, INR)"]
        DB["SQLite WAL Ledger + 5-Agent Control Plane"]
    end

    subgraph Sarvam["5 Live Sarvam AI Engines"]
        STT["saaras:v4 STT (496 ms)"]
        LLM["sarvam-105b-conversations /v2 (158 ms)"]
        TR["mayura:v1 Translate (1,951 ms)"]
        DOC["Sarvam Document Parse (OCR)"]
        TTS["Sarvam's Latest TTS Model (8 kHz / 24 kHz)"]
    end

    UI -->|"WebM / Opus Audio"| STT
    UI -->|"Bill / Khata Photo"| DOC
    UI -->|"Text / Voice Query"| NLU
    STT --> NLU
    DOC --> DB
    NLU --> LLM
    NLU --> TR
    NLU --> DB
    LLM --> NORM
    TR --> NORM
    NORM --> TTS
    TTS -->|"24 kHz WAV + Visemes"| AV
    DB --> MS
```

### 2. 10-Module Sarvam Suite & Deep-Link Map

```mermaid
flowchart TD
    ROOT["Sarvam-VoiceKhata OS"] --> S1["Voice Studio (?mode=studio)<br/>9 Voices · Mood Tags · 24 kHz WAV"]
    ROOT --> S2["Scam Shield (?mode=scam)<br/>UPI / KYC / Digital-Arrest Coach"]
    ROOT --> S3["Beta Eval Lab (?mode=eval)<br/>13 Stress Cases · 8 kHz vs 24 kHz"]
    ROOT --> S4["Bharat Bridge (?mode=translate)<br/>Live Interpreter + Rs 0 Soundbox"]
    ROOT --> S5["Payout Sync (?mode=payouts)<br/>Swiggy · Zomato · Amazon · +5"]
    ROOT --> S6["Roz Care (?mode=roz)<br/>0.88x Calm Hindi Elder Check-Ins"]
    ROOT --> S7["Radio Drama (?mode=drama)<br/>Multi-Voice Show + Ambience Mix"]
    ROOT --> S8["Debate Arena (?mode=debate)<br/>5 + Custom Roleplay · WPM Score"]
    ROOT --> S9["WhatsApp Bot (?mode=whatsapp)<br/>Baileys Opus -> saaras:v4 -> Ledger"]
    ROOT --> S10["Agent Sync (?mode=sync)<br/>Dual-Agent Hindi + DTMF Lock"]
```

---

## Live Verified Benchmarks

All latencies below were measured directly against live Sarvam AI endpoints on **December 29, 2026**:

| Sarvam Engine | Endpoint Status | Measured Latency | Verified Output |
|---|---|---|---|
| **Sarvam Chat LLM (`sarvam-105b-conversations`)** | `HTTP 200` | **158 ms** | Conversational Hinglish/English replies with `x-session-affinity` |
| **Sarvam STT (`saaras:v4`)** | `HTTP 200` | **496 ms** | Transcribed 8 kHz Hindi scam alert audio accurately |
| **Sarvam's latest TTS model** | `HTTP 200` | **922 ms to 1,994 ms** | Verified across `hi-IN`, `ta-IN`, `bn-IN`, `mr-IN`, `od-IN` (`8 kHz` & `24 kHz`) |
| **Sarvam Translate (`mayura:v1`)** | `HTTP 200` | **1,951 ms** | Chained live into TTS (`hi-IN` to `ta-IN` medical notice) |
| **Sarvam Document Parse** | Wired | Live + Fallback | Bill / handwritten khata OCR into `BatchPreviewDialog` |

### Real Beta Testing Contribution & Upstream Open-Source Fix

During live testing of Sarvam's latest TTS model on Indian business invoices, we identified three concrete pronunciation edge cases:

| Raw Business Text | Before (Raw TTS) | After (`backend/sarvam_tts.py` Normalizer) |
|---|---|---|
| `Bill #204` | `"hashtag 204"` | `"number 204"` |
| `HSN 1006` | `"ek hazaar che"` | `"1 0 0 6"` |
| `GSTR-3B` | Awkward split pause | `"GSTR 3B"` |

- **Audio duration improved:** `11.2s` -> **`10.4s`** with zero awkward pauses.
- **Upstream PR opened:** [`sarvamai/indic-numtowords#6`](https://github.com/sarvamai/indic-numtowords/pull/6).

---

## Sarvam Suite (10 Live Voice Modes)

Every mode is deep-linkable directly via `?mode=<id>` and synced to the 3D avatar stage:

| # | Mode | Deep Link | Key Capabilities |
|---|---|---|---|
| `01` | **Voice Studio** | `?mode=studio` | 9 distinct real voices across 10 Indian languages, inline `[warm]` / `[pause]` mood tags, `0.75x` to `1.30x` speed control, clickable Canvas waveform player, A/B take history, and 1-click `24 kHz WAV` export. |
| `02` | **Scam Shield** | `?mode=scam` | Practice realistic UPI collect, KYC freeze, and digital-arrest scam calls with live coach interrupts, 3 red flags, post-call scoring, and live `Fraud Shielded (₹)` telemetry. |
| `03` | **Beta Eval Lab** | `?mode=eval` | 13 Indian BFSI/alphanumeric stress cases comparing `8 kHz Phone` vs `24 kHz Studio`, `dict_id` A/B toggles, Entity Preservation %, error tagging, and 1-click Markdown report export. |
| `04` | **Bharat Bridge** | `?mode=translate` | Voice-to-Voice Live Interpreter (`MediaRecorder` -> `saaras:v4` -> `mayura:v1` -> TTS with per-stage ms breakdown) + `₹0`-hardware UPI Software Soundbox. |
| `05` | **Payout Sync** | `?mode=payouts` | Reconcile **Swiggy, Zomato, Blinkit, Zepto, Amazon, Flipkart, Razorpay & PhonePe** CSVs or idempotent webhooks (`/api/integrations/webhook/{platform}`), flag commission overcharges, and post net payouts directly to SQLite. |
| `06` | **Roz Care** | `?mode=roz` | Warm, unhurried `0.88x` Hindi voice reminders for medicines, hydration, and daily safety check-ins tuned for parents and elders. |
| `07` | **Radio Drama** | `?mode=drama` | Convert daily business wraps, folk stories, or uploaded PDFs into multi-speaker audio shows with emotion cues, `20%` ambient soundscapes, and `WAV` + transcript export. |
| `08` | **Debate Arena** | `?mode=debate` | Rehearse US visa interviews, seed VC pitches, salary talks, or custom roleplay scenarios with live mic input, WPM pacing, filler detection, and clarity scoring. |
| `09` | **WhatsApp Bot** | `?mode=whatsapp` | Zero-app `@whiskeysockets/baileys` + `ffmpeg` Opus bridge routing `.ogg` voice notes to `/api/whatsapp/transcribe` (`saaras:v4`) with automatic silence filtering and TTS voice replies. |
| `10` | **Agent Sync** | `?mode=sync` | Dual-agent showcase where two VoiceKhata shop agents negotiate an invoice in spoken Hindi and lock the final receipt via a crisp `697/1209 Hz` DTMF dual-tone burst. |

---

## Sarvam-Safe Production Guards

Built specifically to keep Indian voice AI reliable under real-world shop conditions:

1. **Self-Healing TTS Adapter (`backend/sarvam_tts.py`):** Dynamically adapts payload keys and legacy speaker mappings on first retry, caches verified schema, and enforces a `90s` timeout.
2. **Business-Code Normalizer:** Converts `#204`, `HSN 1006`, `GSTR-3B`, `₹`, and BFSI acronyms before synthesis so numbers sound human.
3. **Odia & Null-LID Canonicalizer:** Normalizes `or-IN` / `od-IN` and strips invalid `"None"` language headers.
4. **Indic-Grapheme Sentence Chunker:** Splits long responses on Devanagari *danda* (`।`) and punctuation without severing combining *matras*.
5. **Credit & Dead-Air Protection:** Rejects blank/silence audio before calling paid LLM/TTS APIs, surfaces `HTTP 402` credit warnings cleanly, and refuses insecure `http://` external URLs.
6. **Zero-Bleed Barge-In & Live Telemetry:** Flushes active audio buffers instantly on interrupt and tracks **Avg TTFB (`ms`)**, **LRU Cache Hits**, **Fraud Shielded (`₹`)**, and **Est. TTS Cost (`₹`)**.
7. **Bounded Memory Caches & Security Headers:** LRU-bounded caches in `intelligence.py` (`max=256`) and `live_world.py` (`max=128`), CSV formula-injection neutralization, and immutable 1-year caching on 3D WebGL assets.

---

## Core VoiceKhata Engine

- **Obsidian Ledger & Cashbook:** Atomic SQLite WAL persistence, real-time WebSocket sync (`/ws/voice`), instant filters, and formula-safe CSV export.
- **Udhaar Recovery & PayScore:** Persistent Thompson-Sampling reminder optimizer, UPI payment links, and Z-score anomaly watchdog.
- **GST Tax Desk:** 30,433-fact Indic knowledge base, live HSN lookup, net tax payable summary, printable A4/thermal invoices, and GSTR-3B JSON export.
- **5-Agent Control Plane:** Autonomous specialist roster (`Muneem Voice`, `Udhaar Collector`, `GST Autopilot`, `Cashflow Forecaster`, `Muneem Watchdog`) with monthly unit caps and human Approve/Dismiss gates.
- **MCP Server (`/api/mcp`):** JSON-RPC 2.0 tool interface for external agents to query ledger, HSN, and GST data.

---

## Quickstart

### 1. Configure Environment (`backend/.env`, gitignored)
```env
SARVAM_API_KEY=your_sarvam_api_key
SARVAM_TTS_MODEL=your_model_id
# Optional fallbacks
GROQ_API_KEY=
```

### 2. Start Backend (Port `8001`)
```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8001
```

### 3. Start Frontend (Port `3000`)
```bash
cd frontend
npm install
npm run dev -- --port 3000
```

### 4. Production Docker / Cloud Deploy
```bash
# Full stack via Docker Compose
docker compose up --build

# Or deploy backend via Render/Railway using backend/Dockerfile (honors $PORT)
# and frontend via Vercel with NEXT_PUBLIC_API_URL=https://<your-backend-url>
```

### 5. Optional WhatsApp Bridge (requires `ffmpeg`)
```bash
cd whatsapp_bridge
npm install
VOICEKHATA_API_URL=http://127.0.0.1:8001 npm start
```

---

## Testing & Verification

```bash
# Backend: 17 Sarvam-Safe & router regression tests
cd backend && .venv/bin/python tests/test_sarvam_safe.py

# Frontend: TypeScript strict check + unit tests + production build
cd frontend && npx tsc --noEmit && node --test tests/frontend.test.mjs && npm run build
```

| Suite | Result | Details |
|---|---|---|
| `backend/tests/test_sarvam_safe.py` | **17 / 17 PASS** | Normalizer, Odia/LID, grapheme chunker, silence guard, LLM `/v2`, Payout Sync, Eval Lab |
| `frontend/tests/frontend.test.mjs` | **2 / 2 PASS** | CSV formula-injection neutralization & INR lakh/thousand formatting |
| `next build` (`Next.js 14.2.21`) | **0 Errors** | `6/6` static routes, `180 kB` First Load JS |

---

## Repository Layout

```text
Sarvam-VoiceKhata/
├── backend/
│   ├── main.py                     # FastAPI app, /api/tts, /api/process-image, WebSocket /ws/voice
│   ├── sarvam_tts.py               # Sarvam's latest TTS model adapter + business normalizer
│   ├── sarvam_translate.py         # Sarvam Translate (mayura:v1) adapter w/ zero-key fallback
│   ├── sarvam_llm.py               # Sarvam Chat LLM primary adapter (/v2/chat/completions)
│   ├── live_world.py               # Zero-key real-time Weather, Crypto, India News & Wikipedia
│   ├── routers/                    # 10 modular FastAPI routers (voice_studio .. beta_eval)
│   ├── tests/test_sarvam_safe.py   # 17 automated backend regression tests
│   └── Dockerfile                  # Production container honoring $PORT
├── frontend/
│   ├── public/avatars/             # 5 WebGL 3D avatars + animations & poses
│   ├── public/sw.js                # Network-first PWA service worker (v3)
│   └── src/
│       ├── app/                    # Next.js 14 App Router (page.tsx, layout.tsx, globals.css)
│       ├── lib/                    # API client, 5 business profiles, 3D avatar engine
│       └── components/             # ModelsShowcase, AtelierMenu, SarvamSuitePanel, Avatar3DStage, BentoTabs
├── docs/
│   ├── screenshots/                # Live high-res application screenshots
│   ├── adr/                        # Architecture Decision Records
│   └── API_SPECIFICATION.md        # REST & WebSocket contract reference
└── whatsapp_bridge/                # Baileys + ffmpeg Opus WhatsApp Web bridge
```

---

## Author & Links

Built by **Aarush Bharti** for the **Sarvam AI Year-End Hackathon 2026**.

<p>
  <a href="https://github.com/Aarush-bigO"><img src="https://img.shields.io/badge/GitHub-Aarush--bigO-181717?style=flat-square&logo=github" alt="GitHub" /></a>
  <a href="https://www.linkedin.com/in/aarush-bharti-667a43324/"><img src="https://img.shields.io/badge/LinkedIn-Aarush_Bharti-0A66C2?style=flat-square&logo=linkedin" alt="LinkedIn" /></a>
  <a href="https://x.com/Aarush52410944"><img src="https://img.shields.io/badge/X-@Aarush52410944-000000?style=flat-square&logo=x" alt="X" /></a>
  <a href="https://www.youtube.com/@MACair15"><img src="https://img.shields.io/badge/YouTube-@MACair15-FF0000?style=flat-square&logo=youtube" alt="YouTube" /></a>
</p>

## License

Released under the [MIT License](./LICENSE).
