/**
 * VoiceKhata WhatsApp Voice-Note Bridge (Baileys + ffmpeg Opus)
 *
 * Flow:
 * 1. Incoming WhatsApp .ogg (Opus) voice note -> download buffer
 * 2. Convert .ogg -> 16kHz mono .wav with ffmpeg
 * 3. Send transcript/audio to VoiceKhata FastAPI (/api/whatsapp/voice-note)
 * 4. Receive WAV reply from Sarvam's latest TTS model
 * 5. Encode WAV -> OGG/Opus with ffmpeg and send back as native WhatsApp PTT voice note
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import makeWASocket, {
  DisconnectReason,
  downloadMediaMessage,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import P from "pino";

const execFileAsync = promisify(execFile);
const API_BASE = process.env.VOICEKHATA_API_URL || "http://localhost:8000";

async function convertWavToOpus(wavBuffer) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vk-wa-"));
  const wavPath = path.join(tmpDir, "reply.wav");
  const oggPath = path.join(tmpDir, "reply.ogg");
  fs.writeFileSync(wavPath, wavBuffer);
  try {
    await execFileAsync("ffmpeg", [
      "-y",
      "-i",
      wavPath,
      "-c:a",
      "libopus",
      "-b:a",
      "32k",
      "-vbr",
      "on",
      oggPath,
    ]);
    return fs.readFileSync(oggPath);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function startBridge() {
  const { state, saveCreds } = await useMultiFileAuthState("./auth_info");
  const sock = makeWASocket({
    auth: state,
    logger: P({ level: "silent" }),
    printQRInTerminal: false,
  });

  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log("\nScan this QR code in WhatsApp > Linked Devices:\n");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") {
      console.log(`VoiceKhata WhatsApp Bridge connected -> ${API_BASE}`);
    }
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) startBridge();
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg?.message || msg.key.fromMe) return;
    const jid = msg.key.remoteJid;
    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      "";
    const isAudio = Boolean(msg.message.audioMessage);
    if (!text && !isAudio) return;

    let transcript = text.trim();
    if (isAudio && !transcript) {
      // Download incoming .ogg Opus buffer and send to live FastAPI STT hook
      const oggBuffer = await downloadMediaMessage(msg, "buffer", {});
      const form = new FormData();
      form.append("file", new Blob([oggBuffer], { type: "audio/ogg" }), "voice.ogg");
      form.append("language", "hi-IN");
      const sttRes = await fetch(`${API_BASE}/api/whatsapp/transcribe`, {
        method: "POST",
        body: form,
      });
      if (!sttRes.ok) {
        await sock.sendMessage(jid, {
          text: "Voice note mila, par STT key configured nahi hai (.env mein SARVAM_API_KEY ya GROQ_API_KEY set karo).",
        });
        return;
      }
      const sttData = await sttRes.json();
      transcript = (sttData.transcript || "").trim();
      if (!transcript) {
        await sock.sendMessage(jid, {
          text: "Voice note samajh nahi aaya, kripya dobara bhejein.",
        });
        return;
      }
    }

    const res = await fetch(`${API_BASE}/api/whatsapp/voice-note`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: jid,
        transcript,
        language: "hi-IN",
        include_audio: true,
      }),
    });
    if (!res.ok) return;
    const data = await res.json();

    if (data.audio_base64) {
      const wavBuf = Buffer.from(data.audio_base64, "base64");
      try {
        const oggBuf = await convertWavToOpus(wavBuf);
        await sock.sendMessage(jid, {
          audio: oggBuf,
          mimetype: "audio/ogg; codecs=opus",
          ptt: true,
        });
      } catch {
        await sock.sendMessage(jid, { text: data.reply_text });
      }
    } else {
      await sock.sendMessage(jid, { text: data.reply_text });
    }
  });
}

startBridge().catch((err) => {
  console.error("WhatsApp bridge failed:", err);
  process.exit(1);
});
