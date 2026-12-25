# VoiceKhata WhatsApp Voice-Note Bridge

Zero-app WhatsApp assistant powered by `@whiskeysockets/baileys`, `ffmpeg` (Opus), and **Sarvam's latest TTS model**.

## Setup
```bash
# Requires ffmpeg on PATH (macOS: brew install ffmpeg)
cd whatsapp_bridge
npm install
VOICEKHATA_API_URL=http://localhost:8000 npm start
```
Scan the QR code from **WhatsApp → Linked Devices**. Any incoming message or voice note hits `POST /api/whatsapp/voice-note`, logs via VoiceKhata's Hinglish parser, and replies with a native `.ogg` Opus voice note.
