"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { AppTab } from "@/components/BentoTabs";

export type SarvamSuiteMode =
  | "eval"
  | "studio"
  | "scam"
  | "translate"
  | "payouts"
  | "drama"
  | "debate"
  | "whatsapp"
  | "roz"
  | "sync";

interface AtelierMenuProps {
  open: boolean;
  onClose: () => void;
  activeTab: AppTab;
  drawerOpen: boolean;
  pendingApprovalsCount: number;
  wsConnected: boolean;
  backendMode: string;
  ttsMuted: boolean;
  language: "hi-IN" | "en-IN";
  onOpenTab: (tab: AppTab) => void;
  onOpenSarvamMode: (mode: SarvamSuiteMode) => void;
  onMorningBriefing: () => void;
  onToggleMute: () => void;
  onToggleLanguage: () => void;
  onOpenSettings: () => void;
  onResetDemo: () => void;
}

interface SarvamModuleMeta {
  id: SarvamSuiteMode;
  label: string;
  eyebrow: string;
  title: string;
  description: string;
  cta: string;
  accentHex: string;
  stageBg: string;
  leftTint: string;
  kpi: [{ value: string; label: string }, { value: string; label: string }];
}

const SARVAM_MODULES: SarvamModuleMeta[] = [
  {
    id: "studio",
    label: "Voice Studio",
    eyebrow: "Creator Playground · 9 Human Voices",
    title: "Voice Studio",
    description:
      "Direct 9 lifelike Indian voices across 10 languages. Shape delivery with mood tags, 0.75x to 1.30x pacing, and studio 24 kHz WAV export.",
    cta: "Open Voice Studio",
    accentHex: "#d6c3a5",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(214,195,165,0.34) 0%, rgba(112,86,62,0.16) 40%, rgba(7,7,10,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(214,195,165,0.22) 0%, rgba(7,8,13,0.92) 72%)",
    kpi: [
      { value: "9 cast", label: "Unique voices" },
      { value: "24 kHz", label: "Studio WAV" },
    ],
  },
  {
    id: "scam",
    label: "Scam Shield",
    eyebrow: "Live Fraud Call Trainer",
    title: "Scam Shield",
    description:
      "Rehearse UPI refund, KYC freeze, and digital-arrest scam calls in real time. A live voice coach steps in the instant an OTP is at risk.",
    cta: "Open Scam Shield",
    accentHex: "#f2a6ac",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(212,78,90,0.32) 0%, rgba(92,26,34,0.18) 40%, rgba(9,7,8,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(212,78,90,0.2) 0%, rgba(9,7,9,0.92) 72%)",
    kpi: [
      { value: "3 drills", label: "UPI, KYC, Arrest" },
      { value: "1930", label: "Live intercept" },
    ],
  },
  {
    id: "eval",
    label: "Beta Eval Lab",
    eyebrow: "13-Case Real Stress Lab",
    title: "Beta Eval Lab",
    description:
      "Benchmark Sarvam's latest TTS model at 8 kHz telephony vs 24 kHz studio on Indian numerals, HSN codes, and code-switched prose, with one-click markdown export.",
    cta: "Open Eval Lab",
    accentHex: "#f2a6ac",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(196,86,98,0.3) 0%, rgba(84,28,36,0.16) 40%, rgba(8,7,9,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(196,86,98,0.18) 0%, rgba(8,7,9,0.92) 72%)",
    kpi: [
      { value: "13 cases", label: "Real edge tests" },
      { value: "8k / 24k", label: "Codec A/B" },
    ],
  },
  {
    id: "translate",
    label: "Bharat Bridge",
    eyebrow: "Mayura Translate · Software Soundbox",
    title: "Bharat Bridge",
    description:
      "Speak naturally in Hindi or Hinglish, translate across 10+ Indian languages via mayura:v1, and announce instant UPI alerts without Soundbox hardware.",
    cta: "Open Bharat Bridge",
    accentHex: "#b8dfd0",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(108,184,148,0.3) 0%, rgba(30,72,54,0.16) 40%, rgba(7,10,9,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(108,184,148,0.18) 0%, rgba(7,10,9,0.92) 72%)",
    kpi: [
      { value: "1,951 ms", label: "Live translate" },
      { value: "Rs 0", label: "Hardware cost" },
    ],
  },
  {
    id: "payouts",
    label: "Payout Sync",
    eyebrow: "Swiggy · Zomato · Amazon · Razorpay",
    title: "Payout Sync",
    description:
      "Drop settlement CSVs or connect webhooks from 8 Indian platforms. Catch commission leaks automatically and post net payouts straight to SQLite.",
    cta: "Open Payout Sync",
    accentHex: "#e6b89c",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(212,134,82,0.32) 0%, rgba(92,48,28,0.16) 40%, rgba(9,7,7,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(212,134,82,0.18) 0%, rgba(9,7,7,0.92) 72%)",
    kpi: [
      { value: "8 rails", label: "CSV + webhooks" },
      { value: "Auto", label: "Commission audit" },
    ],
  },
  {
    id: "roz",
    label: "Roz Care",
    eyebrow: "Family & Elder Check-Ins",
    title: "Roz Care",
    description:
      "Warm, unhurried 0.88x Hindi voice reminders for daily medicines, hydration, and family check-ins tuned specifically for parents and elders.",
    cta: "Open Roz Care",
    accentHex: "#d6c3a5",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(214,195,165,0.28) 0%, rgba(98,78,60,0.15) 40%, rgba(8,8,10,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(214,195,165,0.16) 0%, rgba(8,8,10,0.92) 72%)",
    kpi: [
      { value: "0.88x", label: "Calm cadence" },
      { value: "Hindi", label: "Elder tuned" },
    ],
  },
  {
    id: "drama",
    label: "Radio Drama",
    eyebrow: "Multi-Voice Audio Show",
    title: "Radio Drama",
    description:
      "Turn daily business summaries or PDFs into crisp multi-speaker audio shows with emotion cues, ambient soundscapes, and full WAV + script export.",
    cta: "Open Radio Drama",
    accentHex: "#e6b89c",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(204,126,78,0.3) 0%, rgba(88,46,28,0.16) 40%, rgba(9,7,8,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(204,126,78,0.18) 0%, rgba(9,7,8,0.92) 72%)",
    kpi: [
      { value: "Multi", label: "Stereo cast" },
      { value: "24 kHz", label: "Mixed WAV" },
    ],
  },
  {
    id: "debate",
    label: "Debate Arena",
    eyebrow: "Live Roleplay & Sparring",
    title: "Debate Arena",
    description:
      "Sharpen US visa interviews, investor pitches, salary talks, or tough negotiations with real-time WPM pacing, filler detection, and clarity scoring.",
    cta: "Open Debate Arena",
    accentHex: "#b8dad6",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(108,176,184,0.3) 0%, rgba(32,68,74,0.16) 40%, rgba(7,9,11,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(108,176,184,0.18) 0%, rgba(7,9,11,0.92) 72%)",
    kpi: [
      { value: "5 + Custom", label: "Live scenarios" },
      { value: "WPM", label: "Clarity engine" },
    ],
  },
  {
    id: "whatsapp",
    label: "WhatsApp Bot",
    eyebrow: "Voice Note to Ledger",
    title: "WhatsApp Bot",
    description:
      "Transcribe incoming WhatsApp Opus voice notes via saaras:v4, filter empty silence clips automatically, and draft clean ledger entries in seconds.",
    cta: "Open WhatsApp Bot",
    accentHex: "#b8dfd0",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(104,180,144,0.28) 0%, rgba(30,68,50,0.16) 40%, rgba(7,10,9,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(104,180,144,0.16) 0%, rgba(7,10,9,0.92) 72%)",
    kpi: [
      { value: "saaras:v4", label: "Code-switch STT" },
      { value: "Guard", label: "Silence filter" },
    ],
  },
  {
    id: "sync",
    label: "Agent Sync",
    eyebrow: "Dual-Tone Handshake",
    title: "Agent Sync",
    description:
      "Watch two VoiceKhata agents negotiate and settle an invoice in spoken Hindi, then lock the receipt over a crisp 697/1209 Hz DTMF burst.",
    cta: "Open Agent Sync",
    accentHex: "#b8dad6",
    stageBg:
      "radial-gradient(ellipse 80% 70% at 54% 40%, rgba(114,172,182,0.3) 0%, rgba(34,66,74,0.16) 40%, rgba(7,9,11,0.98) 78%)",
    leftTint:
      "radial-gradient(ellipse 110% 80% at 85% 35%, rgba(114,172,182,0.18) 0%, rgba(7,9,11,0.92) 72%)",
    kpi: [
      { value: "2 Agents", label: "Auto-settle" },
      { value: "DTMF", label: "Audio lock" },
    ],
  },
];

const ROOT_WHISPERS: Record<string, { eyebrow: string; note: string }> = {
  khata: { eyebrow: "Cashbook", note: "Live sales, expenses, filters, and CSV export." },
  udhari: { eyebrow: "Receivables", note: "Voice summaries, WhatsApp reminders, and one-tap settle." },
  gst: { eyebrow: "Tax Desk", note: "HSN register, net payable, and GSTR-3B JSON export." },
  forecast: { eyebrow: "30-Day Model", note: "Festival spikes, cash floor, and PayScore outlook." },
  agents: { eyebrow: "Control Plane", note: "5 autonomous specialists with human approvals." },
  sarvam: { eyebrow: "10 Live Modules", note: "Voice Studio, Bharat Bridge, Payout Sync, Scam Shield & Eval Lab." },
  engine: { eyebrow: "Knowledge & Guard", note: "30,433 Indic facts, live FX, IFSC lookup & anomaly checks." },
  controls: { eyebrow: "Studio Preferences", note: "Morning briefing, voice mute, locale, UPI & reset." },
};

const LUXURY_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function AtelierMenu({
  open,
  onClose,
  activeTab,
  drawerOpen,
  pendingApprovalsCount,
  wsConnected,
  backendMode,
  ttsMuted,
  language,
  onOpenTab,
  onOpenSarvamMode,
  onMorningBriefing,
  onToggleMute,
  onToggleLanguage,
  onOpenSettings,
  onResetDemo,
}: AtelierMenuProps) {
  const [level, setLevel] = useState<"root" | "sarvam" | "controls">("root");
  const [hoveredModule, setHoveredModule] = useState<SarvamSuiteMode>("studio");
  const [hoveredRoot, setHoveredRoot] = useState<string | null>(null);

  // Reset to Level-1 whenever menu closes
  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => {
        setLevel("root");
        setHoveredRoot(null);
      }, 350);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  // Escape navigates back from Level-2 -> Level-1, else closes menu
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (level !== "root") {
          setLevel("root");
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, level, onClose]);

  const activeIndex = Math.max(
    0,
    SARVAM_MODULES.findIndex((m) => m.id === hoveredModule)
  );
  const activeMeta = SARVAM_MODULES[activeIndex] || SARVAM_MODULES[0];

  const primaryItems: {
    id: string;
    label: string;
    tab?: AppTab;
    drill?: "sarvam";
    badge?: number;
  }[] = [
    { id: "khata", label: "Ledger", tab: "khata" },
    { id: "udhari", label: "Udhaar", tab: "udhari" },
    { id: "gst", label: "GST", tab: "gst" },
    { id: "forecast", label: "Forecast", tab: "forecast" },
    {
      id: "agents",
      label: "Agents",
      tab: "agents",
      badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
    },
    { id: "sarvam", label: "Sarvam Suite", drill: "sarvam" },
    { id: "engine", label: "Engine", tab: "engine" },
  ];

  // Pure neutral monochromatic Atelier gallery typography
  const linkClass = (isActive?: boolean) =>
    `group inline-flex items-center justify-end gap-3 text-right text-[14px] font-normal uppercase leading-[2.1] tracking-[0.18em] transition-opacity duration-300 ease-out will-change-[opacity] ${
      isActive ? "text-white opacity-100" : "text-white opacity-55 hover:opacity-100"
    }`;

  const rootWhisper = hoveredRoot ? ROOT_WHISPERS[hoveredRoot] : null;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[60] flex"
          role="dialog"
          aria-modal="true"
          aria-label="VoiceKhata Navigation Menu"
        >
          {/* Inverted Blur Architecture: ZERO blur on right veil so the live 3D Avatar stays crystal-sharp! */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: LUXURY_EASE }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45"
            aria-hidden="true"
          />

          {/* Left 41.67vw Frosted Obsidian Glass Curtain (Zero hard border-r line, pure optical edge) */}
          <motion.nav
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.54, ease: LUXURY_EASE }}
            className="relative z-10 flex h-full w-full flex-col overflow-hidden backdrop-blur-xl sm:w-[41.67vw] sm:max-w-[600px] sm:min-w-[380px]"
            style={{
              background:
                "linear-gradient(90deg, rgba(5,6,10,0.95) 0%, rgba(8,9,15,0.88) 62%, rgba(16,17,24,0.72) 100%)",
            }}
          >
            {/* Dynamic ambient tint crossfade inside left curtain on Level-2 hover */}
            <AnimatePresence mode="wait">
              <motion.div
                key={level === "sarvam" ? activeMeta.id : "root-sheen"}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, ease: LUXURY_EASE }}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    level === "sarvam"
                      ? activeMeta.leftTint
                      : "radial-gradient(ellipse 95% 60% at 80% 30%, rgba(214,195,165,0.08), transparent 68%)",
                }}
              />
            </AnimatePresence>

            {/* Pinned Top-Left × CLOSE Trigger (exact in-place morph coordinates) */}
            <div className="relative flex h-[76px] shrink-0 items-center px-6 sm:px-14">
              <button
                type="button"
                onClick={onClose}
                className="group inline-flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.22em] text-white transition-opacity duration-300 hover:opacity-70"
              >
                <span className="relative flex h-4 w-4 items-center justify-center" aria-hidden="true">
                  <motion.span
                    initial={{ rotate: 0 }}
                    animate={{ rotate: 45 }}
                    transition={{ duration: 0.42, ease: LUXURY_EASE }}
                    className="absolute h-[1px] w-3.5 bg-white"
                  />
                  <motion.span
                    initial={{ rotate: 0 }}
                    animate={{ rotate: -45 }}
                    transition={{ duration: 0.42, ease: LUXURY_EASE }}
                    className="absolute h-[1px] w-3.5 bg-white"
                  />
                </span>
                <span>Close</span>
              </button>
            </div>

            {/* Right-Aligned Vertical Editorial Rail */}
            <div className="relative flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-8 pb-12 sm:pl-12 sm:pr-[88px]">
              <AnimatePresence mode="wait">
                {level === "root" && (
                  <motion.div
                    key="rail-root"
                    initial={{ opacity: 0, x: -18 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -18 }}
                    transition={{ duration: 0.34, ease: LUXURY_EASE }}
                    className="flex flex-col items-end space-y-5"
                  >
                    {primaryItems.map((item, i) => {
                      const isActive =
                        drawerOpen && item.tab !== undefined && activeTab === item.tab;
                      return (
                        <motion.button
                          key={item.id}
                          type="button"
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: isActive ? 1 : 0.56, y: 0 }}
                          whileHover={{ opacity: 1 }}
                          whileFocus={{ opacity: 1 }}
                          transition={{
                            duration: 0.4,
                            delay: 0.05 + i * 0.035,
                            ease: LUXURY_EASE,
                          }}
                          onMouseEnter={() => setHoveredRoot(item.id)}
                          onFocus={() => setHoveredRoot(item.id)}
                          onMouseLeave={() => setHoveredRoot(null)}
                          onClick={() => {
                            if (item.drill === "sarvam") {
                              setLevel("sarvam");
                            } else if (item.tab) {
                              onOpenTab(item.tab);
                              onClose();
                            }
                          }}
                          className={linkClass(isActive)}
                        >
                          {item.badge && (
                            <span className="rounded-full bg-[#d6c3a5] px-1.5 py-0.5 font-mono text-[9px] font-semibold leading-none tracking-normal text-black">
                              {item.badge}
                            </span>
                          )}
                          <span>{item.label}</span>
                        </motion.button>
                      );
                    })}

                    {/* Secondary Action Separated Purely by Negative Space (Exact RR CONFIGURE Rhythm) */}
                    <motion.button
                      type="button"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 0.58, y: 0 }}
                      whileHover={{ opacity: 1 }}
                      whileFocus={{ opacity: 1 }}
                      transition={{ duration: 0.42, delay: 0.32, ease: LUXURY_EASE }}
                      onMouseEnter={() => setHoveredRoot("controls")}
                      onFocus={() => setHoveredRoot("controls")}
                      onMouseLeave={() => setHoveredRoot(null)}
                      onClick={() => setLevel("controls")}
                      className="mt-10 pt-8 text-right text-[14px] font-normal uppercase leading-[2.1] tracking-[0.18em] text-white opacity-58 transition-opacity duration-300 hover:opacity-100"
                    >
                      Controls
                    </motion.button>
                  </motion.div>
                )}

                {level === "sarvam" && (
                  <motion.div
                    key="rail-sarvam"
                    initial={{ opacity: 0, x: 22 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 22 }}
                    transition={{ duration: 0.34, ease: LUXURY_EASE }}
                    className="flex flex-col items-end space-y-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => setLevel("root")}
                      className="mb-7 inline-flex items-center gap-3 text-[13px] font-normal uppercase tracking-[0.18em] text-white/60 transition-opacity duration-300 hover:text-white hover:opacity-100"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                      <span>Sarvam Suite</span>
                    </button>

                    {SARVAM_MODULES.map((mod, i) => (
                      <motion.button
                        key={mod.id}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: hoveredModule === mod.id ? 1 : 0.48, y: 0 }}
                        whileHover={{ opacity: 1 }}
                        whileFocus={{ opacity: 1 }}
                        transition={{
                          duration: 0.34,
                          delay: 0.02 + i * 0.028,
                          ease: LUXURY_EASE,
                        }}
                        onMouseEnter={() => setHoveredModule(mod.id)}
                        onFocus={() => setHoveredModule(mod.id)}
                        onClick={() => {
                          onOpenSarvamMode(mod.id);
                          onClose();
                        }}
                        className={linkClass(hoveredModule === mod.id)}
                      >
                        <span>{mod.label}</span>
                      </motion.button>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        onOpenTab("sarvam");
                        onClose();
                      }}
                      className="mt-6 pt-5 text-right text-[12px] font-normal uppercase tracking-[0.18em] text-white/60 transition-opacity duration-300 hover:text-white hover:opacity-100"
                    >
                      Open Full Suite
                    </button>
                  </motion.div>
                )}

                {level === "controls" && (
                  <motion.div
                    key="rail-controls"
                    initial={{ opacity: 0, x: 22 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 22 }}
                    transition={{ duration: 0.34, ease: LUXURY_EASE }}
                    className="flex flex-col items-end space-y-5"
                  >
                    <button
                      type="button"
                      onClick={() => setLevel("root")}
                      className="mb-7 inline-flex items-center gap-3 text-[13px] font-normal uppercase tracking-[0.18em] text-white/60 transition-opacity duration-300 hover:text-white hover:opacity-100"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                      <span>Controls</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onMorningBriefing();
                        onClose();
                      }}
                      className={linkClass(false)}
                    >
                      <span>Briefing</span>
                    </button>

                    <button
                      type="button"
                      onClick={onToggleMute}
                      className={linkClass(!ttsMuted)}
                    >
                      <span>Voice Reply · {ttsMuted ? "Off" : "On"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onToggleLanguage}
                      className={linkClass(false)}
                    >
                      <span>Locale · {language}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onOpenSettings();
                        onClose();
                      }}
                      className={linkClass(false)}
                    >
                      <span>Business &amp; UPI</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onResetDemo();
                        onClose();
                      }}
                      className="mt-8 pt-6 text-right text-[13px] font-normal uppercase tracking-[0.18em] text-white/45 transition-opacity duration-300 hover:text-white hover:opacity-100"
                    >
                      Reset Demo
                    </button>

                    <div className="mt-6 flex items-center gap-2 pt-4 font-mono text-[9px] uppercase tracking-[0.2em] text-zinc-400">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          wsConnected
                            ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                            : "bg-zinc-500"
                        }`}
                      />
                      <span>{backendMode}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.nav>

          {/* Quiet Editorial Hover Whisper on Root Level-1 (never blurs or blocks the live 3D Avatar) */}
          <AnimatePresence>
            {level === "root" && rootWhisper && (
              <motion.div
                key={hoveredRoot}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.24, ease: LUXURY_EASE }}
                className="pointer-events-none fixed bottom-10 right-10 z-10 hidden max-w-xs rounded-2xl border border-white/12 bg-black/55 px-5 py-3.5 text-right backdrop-blur-md sm:block"
              >
                <div className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#d6c3a5]">
                  {rootWhisper.eyebrow}
                </div>
                <p className="mt-1 text-xs font-light leading-relaxed text-zinc-200">
                  {rootWhisper.note}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Level-2 Full-Bleed Atmospheric Editorial Stage */}
          <AnimatePresence>
            {level === "sarvam" && (
              <motion.div
                key="rr-right-stage"
                initial={{ opacity: 0, x: 36 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 36 }}
                transition={{ duration: 0.46, ease: LUXURY_EASE }}
                className="relative z-10 hidden flex-1 flex-col items-center justify-between overflow-hidden px-12 py-14 sm:flex"
                style={{
                  backgroundImage:
                    "radial-gradient(rgba(214,195,165,0.08) 1px, transparent 1px)",
                  backgroundSize: "20px 20px",
                  backgroundColor: "#060609",
                }}
              >
                {/* Dynamic color-matched volumetric beam backdrop */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`stage-bg-${activeMeta.id}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: LUXURY_EASE }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{ background: activeMeta.stageBg }}
                  />
                </AnimatePresence>

                {/* Top Index + Eyebrow */}
                <div className="relative z-10 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em]">
                  <span className="tabular-nums text-white/45">
                    {String(activeIndex + 1).padStart(2, "0")} / {SARVAM_MODULES.length}
                  </span>
                  <span className="h-px w-5 bg-white/20" aria-hidden="true" />
                  <span style={{ color: activeMeta.accentHex }}>
                    {activeMeta.eyebrow}
                  </span>
                </div>

                {/* Centerpiece: Sculptural Editorial Typography + Hairline KPI Pair */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeMeta.id}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.34, ease: LUXURY_EASE }}
                    className="relative z-10 flex max-w-xl flex-col items-center text-center"
                  >
                    <h2 className="bg-gradient-to-b from-white via-[#f7f3eb] to-[#d6c3a5] bg-clip-text font-editorial text-6xl font-light leading-[1.04] tracking-[-0.025em] text-transparent lg:text-[4.75rem]">
                      {activeMeta.title}
                    </h2>

                    <div
                      className="my-6 h-px w-14 opacity-55"
                      style={{ backgroundColor: activeMeta.accentHex }}
                      aria-hidden="true"
                    />

                    <p className="mx-auto max-w-md text-[15px] font-light leading-[1.7] tracking-[-0.005em] text-zinc-200/85">
                      {activeMeta.description}
                    </p>

                    {/* Clean 2-stat hairline KPI strip */}
                    <div className="mt-10 flex items-center gap-10">
                      <div>
                        <div className="font-mono text-2xl font-light tracking-tight text-[#f7f2e7] tabular-nums">
                          {activeMeta.kpi[0].value}
                        </div>
                        <div className="mt-1 text-[10px] uppercase tracking-[0.22em] text-zinc-400">
                          {activeMeta.kpi[0].label}
                        </div>
                      </div>
                      <div className="h-10 w-px bg-white/15" aria-hidden="true" />
                      <div>
                        <div className="font-mono text-2xl font-light tracking-tight text-[#f7f2e7] tabular-nums">
                          {activeMeta.kpi[1].value}
                        </div>
                        <div className="mt-1 text-[10px] uppercase tracking-[0.22em] text-zinc-400">
                          {activeMeta.kpi[1].label}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Anchored Bottom Pill CTA */}
                <button
                  type="button"
                  onClick={() => {
                    onOpenSarvamMode(activeMeta.id);
                    onClose();
                  }}
                  className="relative z-10 inline-flex h-[48px] w-[272px] items-center justify-center gap-2 rounded-full bg-[#d6c3a5] px-6 text-[11px] font-medium uppercase tracking-[0.18em] text-[#050507] shadow-[0_16px_40px_rgba(0,0,0,0.55)] transition duration-300 hover:bg-[#e7d9c2]"
                >
                  <span>{activeMeta.cta}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>
  );
}
