"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  AudioWaveform,
  CheckCircle2,
  Download,
  FileUp,
  FlaskConical,
  HeartHandshake,
  MessageCircle,
  Mic,
  MicOff,
  Play,
  Radio,
  RefreshCw,
  ShieldAlert,
  Swords,
  Volume2,
} from "lucide-react";

const API_BASE =
  (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

type SuiteMode = "eval" | "scam" | "drama" | "debate" | "whatsapp" | "roz" | "sync";

interface ChatMsg {
  speaker: "caller" | "user" | "coach" | "opponent";
  text: string;
}

interface DramaLine {
  speaker: string;
  emotion: string;
  text: string;
}

interface ArenaScorecard {
  overall: number;
  fluency: number;
  clarity: number;
  argument: number;
  word_count: number;
  filler_count: number;
  data_points: number;
  wpm?: number;
  pace_label?: string;
  confidence_label?: string;
  tips: string[];
}

interface DeliveryMetrics {
  word_count: number;
  filler_count: number;
  panic_signal: boolean;
  composure_score: number;
  tone_label: string;
}

interface EvalCaseItem {
  id: string;
  category: string;
  lang: string;
  persona: string;
  text: string;
  entities: string[];
}

interface EvalResult {
  case_id: string;
  category: string;
  lang: string;
  sample_rate: number;
  prepared_text: string;
  entity_score_pct: number;
  entities_missing: string[];
  ttfb_ms: number;
  synthesized: boolean;
  engine_label: string;
  audio_base64?: string | null;
}

type ErrorTag = "clean_pass" | "mispronunciation" | "missing_word" | "extra_content" | "robotic_prosody";

export interface EvalCriterion {
  id: string;
  criterion: string;
  result: "success" | "failure" | "unknown";
  rationale: string;
}

export interface SarvamSuitePanelProps {
  initialMode?: SuiteMode;
  onSpeakToAvatar?: (
    text: string,
    opts?: { personaId?: string; mood?: "happy" | "neutral" | "thinking" | "alert"; gesture?: "namaste" | "ok" | "think" | "wave" }
  ) => void;
}

type LocalSpeechRec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const SPEAKERS = ["Narrator", "Riya", "Kabir", "Meera"];
const AUDIO_TAG_PILLS = ["[warm]", "[excited]", "[whispers]", "[pause]", "[laughs]", "[sighs]"];

const INDIC_LANGUAGES = [
  { code: "hi-IN", label: "Hindi" },
  { code: "bn-IN", label: "Bengali" },
  { code: "ta-IN", label: "Tamil" },
  { code: "te-IN", label: "Telugu" },
  { code: "mr-IN", label: "Marathi" },
  { code: "gu-IN", label: "Gujarati" },
  { code: "kn-IN", label: "Kannada" },
  { code: "ml-IN", label: "Malayalam" },
  { code: "od-IN", label: "Odia" },
  { code: "pa-IN", label: "Punjabi" },
];

export function SarvamSuitePanel({ initialMode, onSpeakToAvatar }: SarvamSuitePanelProps) {
  const [mode, setMode] = useState<SuiteMode>(initialMode || "scam");
  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);
  const [langCode, setLangCode] = useState("hi-IN");
  const [sampleRate, setSampleRate] = useState<8000 | 24000>(24000);
  const [ttsLabel, setTtsLabel] = useState("Sarvam's latest TTS model");
  const [avgTtfbMs, setAvgTtfbMs] = useState<number>(0);
  const [cacheHits, setCacheHits] = useState<number>(0);
  const [estCostInr, setEstCostInr] = useState<number>(0);
  const [fraudShieldedInr, setFraudShieldedInr] = useState<number>(0);
  const [creditsExhausted, setCreditsExhausted] = useState<boolean>(false);
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [micTarget, setMicTarget] = useState<null | "scam" | "debate" | "whatsapp">(null);
  const recRef = useRef<LocalSpeechRec | null>(null);
  const activeAudioRef = useRef<{ audio: HTMLAudioElement; url: string } | null>(null);

  // Zero-bleed barge-in audio flush (OpenAI Realtime / ElevenLabs pattern)
  const stopActiveAudio = () => {
    const cur = activeAudioRef.current;
    if (cur) {
      try {
        cur.audio.pause();
        cur.audio.currentTime = 0;
        URL.revokeObjectURL(cur.url);
      } catch {
        // Ignore cleanup errors
      }
      activeAudioRef.current = null;
    }
    setSpeakingText(null);
  };

  const playBlobAudio = (blob: Blob) => {
    stopActiveAudio();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    activeAudioRef.current = { audio, url };
    audio.onended = () => {
      if (activeAudioRef.current?.url === url) {
        URL.revokeObjectURL(url);
        activeAudioRef.current = null;
      }
    };
    void audio.play().catch(() => undefined);
  };

  const refreshTelemetry = () => {
    fetch(`${API_BASE}/api/health`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.sarvam_tts?.engine_label) setTtsLabel(d.sarvam_tts.engine_label);
        const m = d?.sarvam_tts?.metrics;
        if (m) {
          setAvgTtfbMs(m.avg_ttfb_ms ?? 0);
          setCacheHits(m.cache_hits ?? 0);
          setEstCostInr(m.est_api_cost_inr ?? 0);
          setCreditsExhausted(Boolean(m.credits_exhausted));
        }
      })
      .catch(() => undefined);
  };

  const speakLine = async (
    text: string,
    personaId = "Riya",
    mood: "happy" | "neutral" | "thinking" | "alert" = "happy",
    gesture: "namaste" | "ok" | "think" | "wave" = "ok"
  ) => {
    stopActiveAudio();
    setSpeakingText(text);
    // Drive the live 3D Avatar stage (lip-sync + gesture + voice) when connected
    if (onSpeakToAvatar) {
      onSpeakToAvatar(text, { personaId, mood, gesture });
      setTimeout(() => setSpeakingText(null), 900);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          persona_id: personaId,
          language_code: langCode,
          sample_rate: sampleRate,
        }),
      });
      if (res.ok) {
        const blob = await res.blob();
        playBlobAudio(blob);
        refreshTelemetry();
      }
    } catch {
      // Silent fallback if backend TTS is offline
    } finally {
      setSpeakingText(null);
    }
  };

  const toggleMic = (
    target: "scam" | "debate" | "whatsapp",
    onTranscript: (text: string) => void
  ) => {
    stopActiveAudio();
    if (micTarget === target && recRef.current) {
      recRef.current.stop();
      setMicTarget(null);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => LocalSpeechRec;
      webkitSpeechRecognition?: new () => LocalSpeechRec;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = langCode;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const txt = ev.results?.[0]?.[0]?.transcript?.trim();
      if (txt) onTranscript(txt);
    };
    rec.onerror = () => setMicTarget(null);
    rec.onend = () => setMicTarget(null);
    recRef.current = rec;
    setMicTarget(target);
    rec.start();
  };

  useEffect(() => {
    refreshTelemetry();
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  // ── Module 1: Scam Shield ──────────────────────────────────────────
  const [scamScenario, setScamScenario] = useState("upi_collect");
  const [scamSessionId, setScamSessionId] = useState<string | null>(null);
  const [scamStatus, setScamStatus] = useState<"idle" | "active" | "coach_interrupt" | "passed">("idle");
  const [scamScore, setScamScore] = useState(60);
  const [scamInput, setScamInput] = useState("");
  const [scamMessages, setScamMessages] = useState<ChatMsg[]>([]);
  const [scamRedFlags, setScamRedFlags] = useState<string[]>([]);
  const [scamTip, setScamTip] = useState("");
  const [scamDelivery, setScamDelivery] = useState<DeliveryMetrics | null>(null);
  const [scamCriteria, setScamCriteria] = useState<EvalCriterion[]>([]);
  const [scamBusy, setScamBusy] = useState(false);

  const startScamCall = async () => {
    setScamBusy(true);
    try {
      const r = await fetch(`${API_BASE}/api/scam-shield/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario_id: scamScenario }),
      });
      const d = await r.json();
      setScamSessionId(d.session_id);
      setScamStatus("active");
      setScamScore(d.score ?? 60);
      setScamMessages([{ speaker: "caller", text: d.reply }]);
      setScamRedFlags([]);
      setScamTip("");
      setScamDelivery(null);
      setScamCriteria([]);
      void speakLine(d.reply, "Kabir", "alert", "think");
    } finally {
      setScamBusy(false);
    }
  };

  const sendScamTurn = async (preset?: string) => {
    const text = (preset ?? scamInput).trim();
    if (!scamSessionId || !text) return;
    setScamBusy(true);
    setScamInput("");
    setScamMessages((prev) => [...prev, { speaker: "user", text }]);
    try {
      const r = await fetch(`${API_BASE}/api/scam-shield/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: scamSessionId, user_text: text }),
      });
      const d = await r.json();
      setScamScore(d.score ?? scamScore);
      setScamStatus(d.status);
      const isCoach = d.speaker === "coach";
      setScamMessages((prev) => [
        ...prev,
        { speaker: isCoach ? "coach" : "caller", text: d.reply },
      ]);
      if (d.red_flags) setScamRedFlags(d.red_flags);
      if (d.safe_exit_tip) setScamTip(d.safe_exit_tip);
      if (d.delivery) setScamDelivery(d.delivery);
      if (Array.isArray(d.evaluation_criteria)) setScamCriteria(d.evaluation_criteria);
      if (typeof d.protected_inr === "number" && d.protected_inr > 0) {
        setFraudShieldedInr((prev) => prev + d.protected_inr);
      }
      refreshTelemetry();
      void speakLine(
        d.reply,
        isCoach ? "Riya" : "Kabir",
        d.status === "passed" ? "happy" : "alert",
        d.status === "passed" ? "namaste" : "think"
      );
    } finally {
      setScamBusy(false);
    }
  };

  // ── Module 2: Desi Radio-Drama Studio ──────────────────────────────
  const [dramaTemplate, setDramaTemplate] = useState("khata_recap");
  const [dramaAmbience, setDramaAmbience] = useState("rain");
  const [dramaTopic, setDramaTopic] = useState("");
  const [dramaPasteText, setDramaPasteText] = useState("");
  const [dramaFile, setDramaFile] = useState<File | null>(null);
  const [dramaTitle, setDramaTitle] = useState("Aaj Ki Dukaan — Evening Khata Show");
  const [dramaLines, setDramaLines] = useState<DramaLine[]>([]);
  const [dramaAudioUrl, setDramaAudioUrl] = useState<string | null>(null);
  const [dramaMeta, setDramaMeta] = useState<string>("");
  const [dramaBusy, setDramaBusy] = useState(false);
  const [regenIdx, setRegenIdx] = useState<number | null>(null);
  const [lineTakes, setLineTakes] = useState<Record<number, { label: string; blob: Blob }[]>>({});

  const generateDramaScript = async () => {
    setDramaBusy(true);
    setDramaAudioUrl(null);
    try {
      if (dramaTemplate === "pdf_paste") {
        const form = new FormData();
        form.append("source_text", dramaPasteText);
        form.append("ambience", dramaAmbience);
        form.append("title", dramaTopic || "Custom Radio Adaptation");
        if (dramaFile) form.append("file", dramaFile);
        const r = await fetch(`${API_BASE}/api/radio-drama/from-text`, {
          method: "POST",
          body: form,
        });
        const d = await r.json();
        setDramaTitle(d.title || "Custom Radio Adaptation");
        setDramaLines(d.lines || []);
        setLineTakes({});
        setDramaMeta("");
      } else {
        const r = await fetch(`${API_BASE}/api/radio-drama/generate-script`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            template_id: dramaTemplate,
            ambience: dramaAmbience,
            topic: dramaTopic,
          }),
        });
        const d = await r.json();
        setDramaTitle(d.title || "VoiceKhata Radio Drama");
        setDramaLines(d.lines || []);
        setLineTakes({});
        setDramaMeta("");
      }
    } finally {
      setDramaBusy(false);
    }
  };

  const updateDramaLine = (idx: number, patch: Partial<DramaLine>) => {
    setDramaLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const regenerateSingleLine = async (idx: number) => {
    const line = dramaLines[idx];
    if (!line) return;
    setRegenIdx(idx);
    try {
      const r = await fetch(`${API_BASE}/api/radio-drama/render-line`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(line),
      });
      const d = await r.json();
      if (d.audio_base64) {
        const bin = atob(d.audio_base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const blob = new Blob([bytes], { type: "audio/wav" });
        setLineTakes((prev) => {
          const cur = prev[idx] || [];
          const next = [...cur, { label: `Take ${cur.length + 1}`, blob }];
          return { ...prev, [idx]: next.slice(-3) };
        });
        playBlobAudio(blob);
        setDramaMeta(`Line ${idx + 1} regenerated · ${d.engine_label}`);
      } else {
        setDramaMeta(d.engine_label || "Previewing via avatar voice");
        void speakLine(line.text, line.speaker === "Kabir" ? "Kabir" : "Riya", "happy", "ok");
      }
    } finally {
      setRegenIdx(null);
    }
  };

  const renderDrama = async () => {
    if (!dramaLines.length) return;
    setDramaBusy(true);
    try {
      const r = await fetch(`${API_BASE}/api/radio-drama/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: dramaTitle,
          ambience: dramaAmbience,
          lines: dramaLines,
          mix_level: 0.2,
        }),
      });
      const d = await r.json();
      if (d.audio_base64) {
        const bin = atob(d.audio_base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const blob = new Blob([bytes], { type: "audio/wav" });
        setDramaAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
      }
      setDramaMeta(`${d.duration_s}s · ${d.engine_label}`);
    } finally {
      setDramaBusy(false);
    }
  };

  const downloadTranscript = () => {
    const content = [
      dramaTitle,
      `Ambience: ${dramaAmbience}`,
      "",
      ...dramaLines.map((l) => `${l.speaker} (${l.emotion}): ${l.text}`),
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "voicekhata-radio-drama.txt";
    a.click();
  };

  // ── Module 3: Debate / Negotiation Arena ───────────────────────────
  const [arenaMode, setArenaMode] = useState("customer_bargain");
  const [arenaSessionId, setArenaSessionId] = useState<string | null>(null);
  const [arenaMessages, setArenaMessages] = useState<ChatMsg[]>([]);
  const [arenaInput, setArenaInput] = useState("");
  const [arenaScorecard, setArenaScorecard] = useState<ArenaScorecard | null>(null);
  const [arenaBusy, setArenaBusy] = useState(false);

  const startArena = async () => {
    setArenaBusy(true);
    setArenaScorecard(null);
    try {
      const r = await fetch(`${API_BASE}/api/debate-arena/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode_id: arenaMode }),
      });
      const d = await r.json();
      setArenaSessionId(d.session_id);
      setArenaMessages([{ speaker: "opponent", text: d.reply }]);
      void speakLine(d.reply, "Kabir", "thinking", "wave");
    } finally {
      setArenaBusy(false);
    }
  };

  const sendArenaTurn = async (overrideText?: string) => {
    const text = (overrideText ?? arenaInput).trim();
    if (!arenaSessionId || !text) return;
    setArenaBusy(true);
    setArenaInput("");
    setArenaMessages((prev) => [...prev, { speaker: "user", text }]);
    try {
      const r = await fetch(`${API_BASE}/api/debate-arena/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: arenaSessionId, user_text: text }),
      });
      const d = await r.json();
      const done = d.status === "complete";
      setArenaMessages((prev) => [
        ...prev,
        { speaker: done ? "coach" : "opponent", text: d.reply },
      ]);
      if (d.scorecard) setArenaScorecard(d.scorecard);
      void speakLine(d.reply, done ? "Riya" : "Kabir", done ? "happy" : "thinking", "ok");
    } finally {
      setArenaBusy(false);
    }
  };

  // ── Module 4: WhatsApp Voice Bot Simulator ─────────────────────────
  const [waText, setWaText] = useState("Ramesh ko 500 ka udhaar likh do");
  const [waResult, setWaResult] = useState<{
    reply_text: string;
    engine_label: string;
    ffmpeg_opus_cmd: string;
    parsed_intent: Record<string, unknown>;
    audio_base64?: string | null;
  } | null>(null);
  const [waBusy, setWaBusy] = useState(false);

  const simulateWhatsApp = async (overrideText?: string) => {
    const txt = (overrideText ?? waText).trim();
    if (!txt) return;
    setWaBusy(true);
    try {
      const r = await fetch(`${API_BASE}/api/whatsapp/voice-note`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: txt, language: langCode.startsWith("en") ? "en-IN" : "hi-IN", include_audio: true }),
      });
      const d = await r.json();
      setWaResult(d);
      if (d.reply_text) void speakLine(d.reply_text, "Riya", "happy", "ok");
    } finally {
      setWaBusy(false);
    }
  };

  // ── Module 5: Roz Care (Family & Elder Care) ───────────────────────
  const [carePreset, setCarePreset] = useState("medicine");
  const [careName, setCareName] = useState("Mata ji");
  const [careNote, setCareNote] = useState("");
  const [careResult, setCareResult] = useState<{ title: string; text: string; engine_label: string } | null>(null);
  const [careBusy, setCareBusy] = useState(false);

  const triggerRozCare = async () => {
    setCareBusy(true);
    try {
      const r = await fetch(`${API_BASE}/api/roz-care/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preset_id: carePreset,
          elder_name: careName || "Mata ji",
          custom_note: careNote || undefined,
          language_code: langCode,
          include_audio: true,
        }),
      });
      const d = await r.json();
      setCareResult({ title: d.title, text: d.text, engine_label: d.engine_label });
      if (d.text) void speakLine(d.text, "Riya", "happy", "namaste");
    } finally {
      setCareBusy(false);
    }
  };

  // ── Module 6: Agent-to-Agent Khata Handshake ───────────────────────
  const [syncAmount, setSyncAmount] = useState("4850");
  const [syncItem, setSyncItem] = useState("25kg Basmati Chawal + 10L Tel");
  const [syncResult, setSyncResult] = useState<{
    invoice_id: string;
    transcript: { speaker: string; role: string; text: string }[];
    reconciled_payload: Record<string, unknown>;
    audio_base64: string;
    note: string;
  } | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  const runAgentSync = async () => {
    setSyncBusy(true);
    try {
      const r = await fetch(`${API_BASE}/api/agent-handshake/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item: syncItem || "25kg Basmati Chawal + 10L Tel",
          amount_inr: Number(syncAmount) || 4850,
        }),
      });
      const d = await r.json();
      setSyncResult(d);
      if (d.audio_base64) {
        const bin = atob(d.audio_base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        playBlobAudio(new Blob([bytes], { type: "audio/wav" }));
      }
    } finally {
      setSyncBusy(false);
    }
  };

  // ── Module 7: Beta Eval Lab (Speech Research Harness) ──────────────
  const [evalCases, setEvalCases] = useState<EvalCaseItem[]>([]);
  const [evalResults, setEvalResults] = useState<Record<string, EvalResult>>({});
  const [evalTags, setEvalTags] = useState<Record<string, ErrorTag>>({});
  const [evalNotes, setEvalNotes] = useState<Record<string, string>>({});
  const [evalDictId, setEvalDictId] = useState("");
  const [evalUseNorm, setEvalUseNorm] = useState(true);
  const [evalRunningId, setEvalRunningId] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/beta-eval/cases`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.cases)) setEvalCases(d.cases);
      })
      .catch(() => undefined);
  }, []);

  const runEvalCase = async (item: EvalCaseItem) => {
    setEvalRunningId(item.id);
    try {
      const r = await fetch(`${API_BASE}/api/beta-eval/run-case`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          case_id: item.id,
          sample_rate: sampleRate,
          use_normalizer: evalUseNorm,
          dict_id: evalDictId.trim() || undefined,
        }),
      });
      const d = (await r.json()) as EvalResult;
      setEvalResults((prev) => ({ ...prev, [item.id]: d }));
      if (d.audio_base64) {
        const bin = atob(d.audio_base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        playBlobAudio(new Blob([bytes], { type: "audio/wav" }));
      }
      refreshTelemetry();
    } finally {
      setEvalRunningId(null);
    }
  };

  const exportBetaReport = async () => {
    const ratings = evalCases
      .filter((c) => evalResults[c.id] || evalTags[c.id])
      .map((c) => ({
        case_id: c.id,
        category: c.category,
        lang: c.lang,
        sample_rate: evalResults[c.id]?.sample_rate ?? sampleRate,
        ttfb_ms: evalResults[c.id]?.ttfb_ms ?? null,
        tag: evalTags[c.id] ?? "clean_pass",
        note: evalNotes[c.id] ?? "",
        entity_score_pct: evalResults[c.id]?.entity_score_pct ?? null,
      }));
    const r = await fetch(`${API_BASE}/api/beta-eval/export-report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tester_handle: "@Aarush-bigO", ratings }),
    });
    const d = await r.json();
    if (d?.markdown) {
      const blob = new Blob([d.markdown], { type: "text/markdown;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = d.filename || "sarvam-beta-eval-report.md";
      a.click();
    }
  };

  const modes: { id: SuiteMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "scam", label: "Scam Shield", icon: ShieldAlert },
    { id: "eval", label: "Beta Eval Lab", icon: FlaskConical },
    { id: "roz", label: "Roz Care", icon: HeartHandshake },
    { id: "drama", label: "Radio Drama", icon: Radio },
    { id: "debate", label: "Debate Arena", icon: Swords },
    { id: "whatsapp", label: "WhatsApp Bot", icon: MessageCircle },
    { id: "sync", label: "Agent Sync", icon: AudioWaveform },
  ];

  return (
    <section className="space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-serif text-3xl font-light tracking-wide text-white">
              Sarvam Suite
            </h2>
            <p className="mt-1 text-xs font-light text-zinc-400">
              Seven voice workflows synced to the 3D Avatar &amp; powered by{" "}
              <span className="text-[#d6c3a5]">Sarvam&apos;s latest TTS model</span>.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-zinc-400">
            <span className="h-1.5 w-1.5 rounded-full bg-[#d6c3a5]" aria-hidden="true" />
            {ttsLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-lg border border-white/15 bg-[#0c0c10] text-[10px]">
            <button
              type="button"
              onClick={() => setSampleRate(8000)}
              className={`px-2.5 py-1 uppercase tracking-[0.12em] transition ${
                sampleRate === 8000
                  ? "bg-[#d6c3a5]/25 text-[#f4ead8]"
                  : "text-zinc-500 hover:text-white"
              }`}
              title="8 kHz telephony line (Sarvam's Josh Talks moat)"
            >
              8 kHz Phone
            </button>
            <button
              type="button"
              onClick={() => setSampleRate(24000)}
              className={`px-2.5 py-1 uppercase tracking-[0.12em] transition ${
                sampleRate === 24000
                  ? "bg-[#d6c3a5]/25 text-[#f4ead8]"
                  : "text-zinc-500 hover:text-white"
              }`}
            >
              24 kHz Studio
            </button>
          </div>
          <select
            value={langCode}
            onChange={(e) => setLangCode(e.target.value)}
            aria-label="Output language"
            className="rounded-lg border border-[#d6c3a5]/40 bg-[#0c0c10] pl-2.5 pr-6 py-1 text-[11px] text-[#f4ead8] focus:border-[#d6c3a5] focus:outline-none"
          >
            {INDIC_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label} ({l.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Credit-Exhaustion Alert (HTTP 402 guard) */}
      {creditsExhausted && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Sarvam credits exhausted (HTTP 402) — fallback voice active so calls never go silent.
        </div>
      )}

      {/* Live Sarvam-Safe Telemetry & ROI Strip — Glassy Stat Tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="atelier-stat rounded-xl px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.16em] text-zinc-500">Avg Voice TTFB</div>
          <div className="mt-1 font-mono text-sm text-white">{avgTtfbMs > 0 ? `${avgTtfbMs} ms` : "—"}</div>
        </div>
        <div className="atelier-stat rounded-xl px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.16em] text-zinc-500">LRU Cache Hits</div>
          <div className="mt-1 font-mono text-sm text-[#d6c3a5]">{cacheHits}</div>
        </div>
        <div className="atelier-stat rounded-xl px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.16em] text-zinc-500">Fraud Shielded</div>
          <div className="mt-1 font-mono text-sm text-emerald-300">₹{fraudShieldedInr.toLocaleString("en-IN")}</div>
        </div>
        <div className="atelier-stat rounded-xl px-3.5 py-2.5">
          <div className="text-[9px] uppercase tracking-[0.16em] text-zinc-500">Est. TTS Cost</div>
          <div className="mt-1 font-mono text-sm text-zinc-200">₹{estCostInr.toFixed(2)}</div>
        </div>
      </div>

      {/* Mode Switcher — Specular Glass Pills */}
      <div className="flex flex-wrap gap-2">
        {modes.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] backdrop-blur-md transition ${
                active
                  ? "border-[#d6c3a5]/70 bg-gradient-to-b from-[#d6c3a5]/25 to-[#d6c3a5]/10 text-[#f4ead8] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_0_20px_rgba(214,195,165,0.14)]"
                  : "border-white/10 bg-white/[0.03] text-zinc-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] hover:border-white/25 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {m.label}
            </button>
          );
        })}
      </div>

      {/* BETA EVAL LAB (SPEECH RESEARCH HARNESS) */}
      {mode === "eval" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-light text-zinc-400 min-w-0 flex-1">
              Test <span className="text-[#d6c3a5]">Sarvam&apos;s latest TTS model</span> at{" "}
              <strong className="text-white">{sampleRate / 1000} kHz</strong> across 13 Indic/BFSI/tts-general-benchmark stress cases — tag errors &amp; export a structured Markdown report.
            </p>
            <button
              type="button"
              onClick={exportBetaReport}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-[#d6c3a5]/50 bg-[#d6c3a5]/15 px-3 py-1.5 text-[11px] text-[#f4ead8] hover:bg-[#d6c3a5]/25"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Beta Report
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 text-zinc-300">
              <input
                type="checkbox"
                checked={evalUseNorm}
                onChange={(e) => setEvalUseNorm(e.target.checked)}
                className="accent-[#d6c3a5]"
              />
              Sarvam-Safe Normalizer
            </label>
            <input
              value={evalDictId}
              onChange={(e) => setEvalDictId(e.target.value)}
              placeholder="Optional dict_id (A/B test pronunciation)"
              className="flex-1 min-w-[200px] rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:border-[#d6c3a5] focus:outline-none"
            />
          </div>

          <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
            {evalCases.map((item) => {
              const res = evalResults[item.id];
              const tag = evalTags[item.id] ?? "clean_pass";
              return (
                <div key={item.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-[#d6c3a5]">
                        {item.category} · {item.lang}
                      </span>
                      <p className="mt-0.5 text-xs font-light text-zinc-200">{item.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => runEvalCase(item)}
                      disabled={evalRunningId === item.id}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/[0.06] px-3 py-1 text-[11px] text-white hover:bg-white/10 disabled:opacity-50"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      {evalRunningId === item.id ? "Running..." : "Test"}
                    </button>
                  </div>

                  {res && (
                    <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-zinc-400">
                      <span>TTFB: <strong className="text-white">{res.ttfb_ms} ms</strong></span>
                      <span>Entity: <strong className="text-emerald-300">{res.entity_score_pct}%</strong></span>
                      <span>{res.engine_label}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={tag}
                      onChange={(e) =>
                        setEvalTags((prev) => ({ ...prev, [item.id]: e.target.value as ErrorTag }))
                      }
                      className="rounded border border-white/15 bg-[#0c0c10] px-2 py-0.5 text-[10px] text-zinc-300 focus:border-[#d6c3a5] focus:outline-none"
                    >
                      <option value="clean_pass">clean_pass</option>
                      <option value="mispronunciation">mispronunciation</option>
                      <option value="missing_word">missing_word</option>
                      <option value="extra_content">extra_content</option>
                      <option value="robotic_prosody">robotic_prosody</option>
                    </select>
                    <input
                      value={evalNotes[item.id] ?? ""}
                      onChange={(e) =>
                        setEvalNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Beta observation note (optional)..."
                      className="flex-1 min-w-[160px] rounded border border-white/10 bg-transparent px-2 py-0.5 text-[11px] text-zinc-300 placeholder:text-zinc-600 focus:border-white/25 focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODULE 1: SCAM SHIELD */}
      {mode === "scam" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={scamScenario}
              onChange={(e) => setScamScenario(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#0c0c10] pl-3 pr-7 py-2 text-xs text-white focus:border-[#d6c3a5] focus:outline-none"
            >
              <option value="upi_collect">UPI Collect / Refund Trap</option>
              <option value="digital_arrest">Digital Arrest Threat</option>
              <option value="kyc_block">Bank / SIM KYC Block</option>
            </select>
            <button
              type="button"
              onClick={startScamCall}
              disabled={scamBusy}
              className="inline-flex items-center gap-2 rounded-lg border border-[#d6c3a5]/50 bg-[#d6c3a5]/15 px-4 py-2 text-xs font-medium text-[#f4ead8] transition hover:bg-[#d6c3a5]/25 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Start Practice Call
            </button>
            <span className="font-mono text-xs text-zinc-400 sm:ml-auto">
              Safety Score: <strong className="text-white">{scamScore}/100</strong>
            </span>
          </div>

          <div className="space-y-2.5">
            {scamMessages.length === 0 && (
              <p className="text-xs font-light text-zinc-500">
                Start a simulated scam call. Speak or type — live Coach interrupts immediately if you leak an OTP or PIN.
              </p>
            )}
            {scamMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-lg border px-4 py-3 text-sm font-light ${
                  msg.speaker === "coach"
                    ? "border-[#d6c3a5]/40 bg-[#d6c3a5]/10 text-[#f6eee0]"
                    : msg.speaker === "user"
                    ? "border-white/15 bg-white/[0.04] text-zinc-200"
                    : "border-rose-400/25 bg-rose-500/[0.07] text-rose-100"
                }`}
              >
                <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-zinc-400">
                  <span>{msg.speaker === "caller" ? "Incoming Caller" : msg.speaker === "coach" ? "Safety Coach" : "You"}</span>
                  {msg.speaker !== "user" && (
                    <button
                      type="button"
                      onClick={() => speakLine(msg.text, msg.speaker === "coach" ? "Riya" : "Kabir")}
                      className="inline-flex items-center gap-1 text-zinc-400 hover:text-white"
                    >
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                      {speakingText === msg.text ? "Speaking..." : "Avatar Speak"}
                    </button>
                  )}
                </div>
                {msg.text}
              </div>
            ))}
          </div>

          {scamStatus === "active" && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  value={scamInput}
                  onChange={(e) => setScamInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendScamTurn()}
                  placeholder="Apna jawab likho ya mic se bolo..."
                  className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-[#d6c3a5] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => toggleMic("scam", (t) => void sendScamTurn(t))}
                  title="Speak reply"
                  className={`shrink-0 rounded-lg border px-3 py-2 text-xs transition ${
                    micTarget === "scam"
                      ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                      : "border-white/15 bg-white/[0.04] text-zinc-300 hover:text-white"
                  }`}
                >
                  {micTarget === "scam" ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => sendScamTurn()}
                  disabled={scamBusy}
                  className="shrink-0 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs text-white hover:bg-white/15 disabled:opacity-50"
                >
                  Reply
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => sendScamTurn("Mera OTP 482910 hai, jaldi refund karo")}
                  className="rounded-full border border-rose-400/25 px-3 py-1 text-[11px] text-rose-200 hover:bg-rose-500/10"
                >
                  Test Leak: &quot;OTP 482910 hai&quot;
                </button>
                <button
                  type="button"
                  onClick={() => sendScamTurn("Nahi, main OTP/PIN share nahi karta, branch check karke 1930 par report karunga.")}
                  className="rounded-full border border-emerald-400/25 px-3 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/10"
                >
                  Test Safe: Refuse + 1930
                </button>
              </div>
            </div>
          )}

          {scamDelivery && (
            <div className="flex flex-wrap gap-4 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-2 text-[11px] font-mono text-zinc-400">
              <span>Tone: <strong className="text-[#d6c3a5]">{scamDelivery.tone_label}</strong></span>
              <span>Composure: <strong className="text-white">{scamDelivery.composure_score}/100</strong></span>
              <span>Fillers: <strong className="text-white">{scamDelivery.filler_count}</strong></span>
            </div>
          )}

          {scamCriteria.length > 0 && (
            <div className="space-y-2 rounded-lg border border-white/10 bg-white/[0.02] p-4">
              <div className="text-[10px] uppercase tracking-[0.16em] text-[#d6c3a5]">
                Post-Call Evaluation Criteria
              </div>
              {scamCriteria.map((c) => (
                <div key={c.id} className="flex items-start justify-between gap-3 border-t border-white/[0.06] pt-2 text-xs">
                  <div className="min-w-0">
                    <div className="text-zinc-200">{c.criterion}</div>
                    <div className="text-[11px] font-light text-zinc-500">{c.rationale}</div>
                  </div>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] uppercase ${
                      c.result === "success"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : c.result === "failure"
                        ? "bg-rose-500/15 text-rose-300"
                        : "bg-zinc-500/20 text-zinc-400"
                    }`}
                  >
                    {c.result}
                  </span>
                </div>
              ))}
            </div>
          )}

          {scamRedFlags.length > 0 && (
            <div className="rounded-lg border border-white/10 bg-white/[0.02] p-4">
              <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#d6c3a5]">
                {scamStatus === "passed" ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <AlertTriangle className="h-4 w-4 text-rose-400" />}
                {scamStatus === "passed" ? "Scam Blocked" : "3 Red Flags Detected"}
              </div>
              <ul className="space-y-1 text-xs font-light text-zinc-300">
                {scamRedFlags.map((f, i) => (
                  <li key={i}>• {f}</li>
                ))}
              </ul>
              {scamTip && <p className="mt-2 text-xs text-zinc-400">Safe exit: {scamTip}</p>}
            </div>
          )}
        </div>
      )}

      {/* MODULE 2: DESI RADIO-DRAMA STUDIO */}
      {mode === "drama" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={dramaTemplate}
              onChange={(e) => setDramaTemplate(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white focus:border-[#d6c3a5] focus:outline-none"
            >
              <option value="khata_recap">Evening Khata Recap</option>
              <option value="financial_story">Financial Literacy Story</option>
              <option value="folk_tale">Railgaadi Folk Tale</option>
              <option value="custom">Custom Topic</option>
              <option value="pdf_paste">Upload PDF / Paste Text</option>
            </select>
            <select
              value={dramaAmbience}
              onChange={(e) => setDramaAmbience(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white focus:border-[#d6c3a5] focus:outline-none"
            >
              <option value="rain">Monsoon Rain</option>
              <option value="bazaar">Morning Bazaar</option>
              <option value="train">Night Train</option>
              <option value="temple_bell">Subah Ghanti</option>
              <option value="quiet">Studio Quiet</option>
            </select>
            <button
              type="button"
              onClick={generateDramaScript}
              disabled={dramaBusy}
              className="rounded-lg border border-[#d6c3a5]/50 bg-[#d6c3a5]/15 px-4 py-2 text-xs font-medium text-[#f4ead8] hover:bg-[#d6c3a5]/25 disabled:opacity-50"
            >
              Generate Script
            </button>
          </div>

          {dramaTemplate === "custom" && (
            <input
              value={dramaTopic}
              onChange={(e) => setDramaTopic(e.target.value)}
              placeholder="Topic likho (e.g. Diwali stock planning without high-interest loan)"
              className="w-full rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-[#d6c3a5] focus:outline-none"
            />
          )}

          {dramaTemplate === "pdf_paste" && (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={dramaPasteText}
                onChange={(e) => setDramaPasteText(e.target.value)}
                placeholder="Paste article, book notes, or daily khata summary here..."
                className="w-full rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-[#d6c3a5] focus:outline-none"
              />
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-3 py-1.5 text-[11px] text-zinc-300 hover:border-white/30">
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                {dramaFile ? dramaFile.name : "Attach PDF / TXT (optional)"}
                <input
                  type="file"
                  accept=".pdf,.txt"
                  className="sr-only"
                  onChange={(e) => setDramaFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          )}

          {dramaLines.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-xl font-light text-white">{dramaTitle}</h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={downloadTranscript}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-zinc-300 hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Script
                  </button>
                  <button
                    type="button"
                    onClick={renderDrama}
                    disabled={dramaBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6c3a5]/50 bg-[#d6c3a5]/15 px-3 py-1.5 text-[11px] text-[#f4ead8] hover:bg-[#d6c3a5]/25 disabled:opacity-50"
                  >
                    <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                    {dramaBusy ? "Mixing..." : "Mix Full Audio"}
                  </button>
                </div>
              </div>

              <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
                {dramaLines.map((line, i) => (
                  <div key={i} className="space-y-2 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <select
                          value={line.speaker}
                          onChange={(e) => updateDramaLine(i, { speaker: e.target.value })}
                          className="rounded border border-white/15 bg-[#0c0c10] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#d6c3a5] focus:border-[#d6c3a5] focus:outline-none"
                        >
                          {SPEAKERS.map((spk) => (
                            <option key={spk} value={spk}>{spk}</option>
                          ))}
                        </select>
                        <span className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                          {line.emotion}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => regenerateSingleLine(i)}
                          disabled={regenIdx === i}
                          className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.12em] text-zinc-400 hover:text-[#d6c3a5] disabled:opacity-50"
                          title="Regenerate this line"
                        >
                          <RefreshCw className={`h-3 w-3 ${regenIdx === i ? "animate-spin" : ""}`} />
                          Regen
                        </button>
                        <button
                          type="button"
                          onClick={() => speakLine(line.text, line.speaker === "Kabir" ? "Kabir" : "Riya")}
                          className="text-zinc-500 hover:text-white"
                          aria-label="Preview line on avatar"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <input
                      value={line.text}
                      onChange={(e) => updateDramaLine(i, { text: e.target.value })}
                      className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-sm font-light text-zinc-200 focus:border-white/15 focus:bg-white/[0.02] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {AUDIO_TAG_PILLS.map((tag) => {
                        const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                        const hasTag = line.text.toLowerCase().includes(tag.toLowerCase());
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              const toggled = hasTag
                                ? line.text.replace(new RegExp(`\\s*${escaped}\\s*`, "gi"), " ").replace(/\s+/g, " ").trim()
                                : `${tag} ${line.text}`.trim();
                              updateDramaLine(i, { text: toggled });
                            }}
                            aria-pressed={hasTag}
                            className={`rounded border px-1.5 py-0.5 font-mono text-[9px] transition ${
                              hasTag
                                ? "border-[#d6c3a5]/60 bg-[#d6c3a5]/20 text-[#f4ead8]"
                                : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-[#d6c3a5]/50 hover:text-[#f4ead8]"
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                      {(lineTakes[i] || []).map((take, ti) => (
                        <button
                          key={`${take.label}-${ti}`}
                          type="button"
                          onClick={() => playBlobAudio(take.blob)}
                          className="rounded border border-[#d6c3a5]/40 bg-[#d6c3a5]/10 px-2 py-0.5 font-mono text-[9px] text-[#f4ead8] hover:bg-[#d6c3a5]/20"
                        >
                          {take.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {dramaAudioUrl && (
                <div className="space-y-1.5 rounded-lg border border-white/10 bg-white/[0.02] p-3">
                  <audio controls src={dramaAudioUrl} className="h-9 w-full" />
                  <p className="text-[11px] text-zinc-500">{dramaMeta}</p>
                </div>
              )}
              {!dramaAudioUrl && dramaMeta && (
                <p className="text-[11px] text-zinc-500">{dramaMeta}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODULE 3: DEBATE / NEGOTIATION ARENA */}
      {mode === "debate" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={arenaMode}
              onChange={(e) => setArenaMode(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white focus:border-[#d6c3a5] focus:outline-none"
            >
              <option value="customer_bargain">Tough Customer Bargaining</option>
              <option value="loan_pitch">Bank / Mudra Loan Pitch</option>
              <option value="mock_interview">Placement / Startup Mock</option>
            </select>
            <button
              type="button"
              onClick={startArena}
              disabled={arenaBusy}
              className="rounded-lg border border-[#d6c3a5]/50 bg-[#d6c3a5]/15 px-4 py-2 text-xs font-medium text-[#f4ead8] hover:bg-[#d6c3a5]/25 disabled:opacity-50"
            >
              Start Sparring
            </button>
          </div>

          <div className="space-y-2.5">
            {arenaMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-lg border px-4 py-3 text-sm font-light ${
                  msg.speaker === "user"
                    ? "border-white/15 bg-white/[0.04] text-zinc-200"
                    : "border-[#d6c3a5]/30 bg-[#d6c3a5]/[0.07] text-[#f4ead8]"
                }`}
              >
                <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-zinc-400">
                  <span>{msg.speaker === "user" ? "You" : msg.speaker === "coach" ? "Scorecard Coach" : "Sparring Partner"}</span>
                  {msg.speaker !== "user" && (
                    <button
                      type="button"
                      onClick={() => speakLine(msg.text, msg.speaker === "coach" ? "Riya" : "Kabir")}
                      className="text-zinc-400 hover:text-white"
                    >
                      <Volume2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
                {msg.text}
              </div>
            ))}
          </div>

          {arenaSessionId && (
            <div className="flex gap-2">
              <input
                value={arenaInput}
                onChange={(e) => setArenaInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendArenaTurn()}
                placeholder="Apna counter-argument likho ya mic se bolo..."
                className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-[#d6c3a5] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => toggleMic("debate", (t) => void sendArenaTurn(t))}
                title="Speak argument"
                className={`shrink-0 rounded-lg border px-3 py-2 text-xs transition ${
                  micTarget === "debate"
                    ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                    : "border-white/15 bg-white/[0.04] text-zinc-300 hover:text-white"
                }`}
              >
                {micTarget === "debate" ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => sendArenaTurn()}
                disabled={arenaBusy}
                className="shrink-0 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs text-white hover:bg-white/15 disabled:opacity-50"
              >
                Respond
              </button>
            </div>
          )}

          {arenaScorecard && (
            <div className="rounded-lg border border-white/10 bg-white/[0.02] p-4">
              <div className="grid grid-cols-4 gap-3 text-center font-mono">
                <div>
                  <div className="text-lg text-[#d6c3a5]">{arenaScorecard.overall}</div>
                  <div className="text-[10px] uppercase text-zinc-500">Overall</div>
                </div>
                <div>
                  <div className="text-lg text-white">{arenaScorecard.fluency}</div>
                  <div className="text-[10px] uppercase text-zinc-500">Fluency</div>
                </div>
                <div>
                  <div className="text-lg text-white">{arenaScorecard.clarity}</div>
                  <div className="text-[10px] uppercase text-zinc-500">Clarity</div>
                </div>
                <div>
                  <div className="text-lg text-white">{arenaScorecard.argument}</div>
                  <div className="text-[10px] uppercase text-zinc-500">Argument</div>
                </div>
              </div>
              <p className="mt-3 text-xs font-light text-zinc-400">
                Pace: <strong className="text-[#d6c3a5]">{arenaScorecard.wpm ?? 0} WPM ({arenaScorecard.pace_label ?? "Steady"})</strong> · Confidence:{" "}
                <strong className="text-white">{arenaScorecard.confidence_label ?? "Steady"}</strong> · Fillers: {arenaScorecard.filler_count} · Numbers: {arenaScorecard.data_points}
              </p>
              <p className="mt-1 text-xs font-light text-zinc-500">{arenaScorecard.tips[0]}</p>
            </div>
          )}
        </div>
      )}

      {/* MODULE 4: WHATSAPP VOICE BOT */}
      {mode === "whatsapp" && (
        <div className="space-y-4">
          <p className="text-xs font-light text-zinc-400">
            Live <code className="text-zinc-200">whatsapp_bridge/</code> Baileys + ffmpeg Opus bridge hooked to{" "}
            <code className="text-zinc-200">/api/whatsapp/transcribe</code> (Saaras STT / Groq Whisper) and{" "}
            <code className="text-zinc-200">/api/whatsapp/voice-note</code>.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              value={waText}
              onChange={(e) => setWaText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && simulateWhatsApp()}
              placeholder="Incoming WhatsApp voice note transcript..."
              className="flex-1 min-w-[200px] rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white focus:border-[#d6c3a5] focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                toggleMic("whatsapp", (t) => {
                  setWaText(t);
                  void simulateWhatsApp(t);
                })
              }
              title="Record voice note"
              className={`shrink-0 rounded-lg border px-3 py-2 text-xs transition ${
                micTarget === "whatsapp"
                  ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                  : "border-white/15 bg-white/[0.04] text-zinc-300 hover:text-white"
              }`}
            >
              {micTarget === "whatsapp" ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => simulateWhatsApp()}
              disabled={waBusy}
              className="shrink-0 rounded-lg border border-[#d6c3a5]/50 bg-[#d6c3a5]/15 px-4 py-2 text-xs font-medium text-[#f4ead8] hover:bg-[#d6c3a5]/25 disabled:opacity-50"
            >
              Simulate Voice Note
            </button>
          </div>

          {waResult && (
            <div className="space-y-3 rounded-lg border border-white/10 bg-white/[0.02] p-4 text-xs">
              <div>
                <span className="text-[10px] uppercase tracking-[0.16em] text-[#d6c3a5]">Reply Draft</span>
                <p className="mt-1 text-sm font-light text-white">{waResult.reply_text}</p>
              </div>
              <div className="text-zinc-500">{waResult.engine_label}</div>
              <pre className="overflow-x-auto rounded bg-black/40 p-2.5 text-[11px] text-zinc-300">
                {JSON.stringify(waResult.parsed_intent, null, 2)}
              </pre>
              <code className="block truncate text-[10px] text-zinc-500">
                {waResult.ffmpeg_opus_cmd}
              </code>
            </div>
          )}
        </div>
      )}

      {/* MODULE 5: ROZ CARE (FAMILY / ELDER CARE) */}
      {mode === "roz" && (
        <div className="space-y-4">
          <p className="text-xs font-light text-zinc-400">
            Gentle, slow-paced (0.88x) Hindi family check-ins for parents and elders via{" "}
            <span className="text-[#d6c3a5]">Sarvam&apos;s latest TTS model</span>.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={carePreset}
              onChange={(e) => setCarePreset(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white focus:border-[#d6c3a5] focus:outline-none"
            >
              <option value="medicine">Subah Dawai Reminder</option>
              <option value="evening_check">Shaam Ka Haal-Chaal</option>
              <option value="scam_tip">Daily Safety Tip</option>
              <option value="hydration">Paani &amp; Chai Break</option>
            </select>
            <input
              value={careName}
              onChange={(e) => setCareName(e.target.value)}
              placeholder="Name (e.g. Mata ji / Papa ji)"
              className="rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white focus:border-[#d6c3a5] focus:outline-none"
            />
            <button
              type="button"
              onClick={triggerRozCare}
              disabled={careBusy}
              className="rounded-lg border border-[#d6c3a5]/50 bg-[#d6c3a5]/15 px-4 py-2 text-xs font-medium text-[#f4ead8] hover:bg-[#d6c3a5]/25 disabled:opacity-50"
            >
              {careBusy ? "Preparing..." : "Play Check-In"}
            </button>
          </div>
          <input
            value={careNote}
            onChange={(e) => setCareNote(e.target.value)}
            placeholder="Optional personal note (e.g. Shaam ko main 8 baje call karunga)"
            className="w-full rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-[#d6c3a5] focus:outline-none"
          />
          {careResult && (
            <div className="rounded-lg border border-[#d6c3a5]/30 bg-[#d6c3a5]/[0.07] p-4">
              <div className="mb-1 text-[10px] uppercase tracking-[0.16em] text-[#d6c3a5]">
                {careResult.title}
              </div>
              <p className="text-sm font-light text-white">{careResult.text}</p>
              <p className="mt-2 text-[11px] text-zinc-500">{careResult.engine_label}</p>
            </div>
          )}
        </div>
      )}

      {/* MODULE 6: AGENT-TO-AGENT KHATA HANDSHAKE */}
      {mode === "sync" && (
        <div className="space-y-4">
          <p className="text-xs font-light text-zinc-400">
            Gibberlink-inspired demo: two VoiceKhata agents start negotiating in Hindi, recognize each other, and switch to an audible dual-tone sync burst to reconcile the invoice.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              value={syncItem}
              onChange={(e) => setSyncItem(e.target.value)}
              placeholder="Item description"
              className="rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white focus:border-[#d6c3a5] focus:outline-none"
            />
            <input
              value={syncAmount}
              onChange={(e) => setSyncAmount(e.target.value)}
              placeholder="Amount INR"
              type="number"
              className="rounded-lg border border-white/15 bg-[#0c0c10] px-3 py-2 text-xs text-white focus:border-[#d6c3a5] focus:outline-none"
            />
            <button
              type="button"
              onClick={runAgentSync}
              disabled={syncBusy}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#d6c3a5]/50 bg-[#d6c3a5]/15 px-4 py-2 text-xs font-medium text-[#f4ead8] hover:bg-[#d6c3a5]/25 disabled:opacity-50"
            >
              <AudioWaveform className="h-3.5 w-3.5" aria-hidden="true" />
              {syncBusy ? "Syncing..." : "Run Audio-Sync"}
            </button>
          </div>
          {syncResult && (
            <div className="space-y-3">
              <div className="space-y-2">
                {syncResult.transcript.map((t, i) => (
                  <div key={i} className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm font-light text-zinc-200">
                    <div className="mb-0.5 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-[#d6c3a5]">
                      <span>{t.role}</span>
                      <button
                        type="button"
                        onClick={() => speakLine(t.text, t.speaker === "Kabir" ? "Kabir" : "Riya")}
                        className="text-zinc-400 hover:text-white"
                      >
                        <Volume2 className="h-3 w-3" />
                      </button>
                    </div>
                    {t.text}
                  </div>
                ))}
              </div>
              <pre className="overflow-x-auto rounded-lg border border-emerald-400/20 bg-black/40 p-3 text-[11px] text-emerald-200">
                {JSON.stringify(syncResult.reconciled_payload, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
