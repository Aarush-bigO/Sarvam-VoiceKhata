"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, RotateCcw, Settings, Volume2, VolumeX } from "lucide-react";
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
}

const SARVAM_MODULES: SarvamModuleMeta[] = [
  {
    id: "studio",
    label: "Voice Studio",
    eyebrow: "Creator Playground · 9 Real Voices",
    title: "Voice Studio",
    description:
      "Direct all 9 distinct voices across 10 Indian languages with [Audio Tags], speed slider, clickable waveform player, and .WAV export.",
    cta: "Open Voice Studio",
  },
  {
    id: "scam",
    label: "Scam Shield",
    eyebrow: "Voice Safety Trainer",
    title: "Scam Shield",
    description:
      "Simulated UPI refund, KYC block, and digital-arrest calls with instant OTP-leak interruption and post-call criteria.",
    cta: "Open Scam Shield",
  },
  {
    id: "eval",
    label: "Beta Eval Lab",
    eyebrow: "13-Case Stress Harness",
    title: "Beta Eval Lab",
    description:
      "Benchmark Sarvam's latest TTS model at 8 kHz phone vs 24 kHz studio across Indic scripts, INR, and messy edge cases.",
    cta: "Open Eval Lab",
  },
  {
    id: "translate",
    label: "Bharat Bridge",
    eyebrow: "Sarvam Translate + Speak",
    title: "Bharat Bridge",
    description:
      "Speak in Hindi or Hinglish, translate via Sarvam mayura:v1 into 10+ Indian languages, and reply aloud via the 3D Avatar.",
    cta: "Open Bharat Bridge",
  },
  {
    id: "payouts",
    label: "Payout Sync",
    eyebrow: "Swiggy · Zomato · Amazon · Razorpay",
    title: "Payout Sync",
    description:
      "Reconcile settlement CSVs or webhooks from 8 Indian platforms, flag commission overcharges, and post net payouts straight to SQLite.",
    cta: "Open Payout Sync",
  },
  {
    id: "roz",
    label: "Roz Care",
    eyebrow: "Family & Elder Check-Ins",
    title: "Roz Care",
    description:
      "Slow-paced, warm 0.88x Hindi reminders and safety tips crafted for parents and elders.",
    cta: "Open Roz Care",
  },
  {
    id: "drama",
    label: "Radio Drama",
    eyebrow: "Multi-Voice Studio",
    title: "Radio Drama",
    description:
      "Turn khata summaries or PDF notes into expressive multi-speaker audio shows with [Audio Tags] and A/B takes.",
    cta: "Open Radio Drama",
  },
  {
    id: "debate",
    label: "Debate Arena",
    eyebrow: "Negotiation Sparring",
    title: "Debate Arena",
    description:
      "Practice tough customer bargaining, bank loan pitches, and interviews with live WPM and clarity scoring.",
    cta: "Open Debate Arena",
  },
  {
    id: "whatsapp",
    label: "WhatsApp Bot",
    eyebrow: "Opus Voice Bridge",
    title: "WhatsApp Bot",
    description:
      "Transcribe incoming WhatsApp voice notes via Sarvam STT and draft instant ledger updates.",
    cta: "Open WhatsApp Bot",
  },
  {
    id: "sync",
    label: "Agent Sync",
    eyebrow: "Dual-Tone Handshake",
    title: "Agent Sync",
    description:
      "Two VoiceKhata agents negotiate in Hindi and switch to an audible dual-tone burst to reconcile an invoice.",
    cta: "Open Agent Sync",
  },
];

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
  const [hoveredModule, setHoveredModule] = useState<SarvamSuiteMode>("scam");

  // Reset to Level-1 whenever menu closes
  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => setLevel("root"), 350);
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

  const activeMeta =
    SARVAM_MODULES.find((m) => m.id === hoveredModule) || SARVAM_MODULES[0];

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

  const linkClass = (isActive?: boolean) =>
    `group inline-flex items-center justify-end gap-3 text-right text-[15px] font-medium uppercase leading-[2.05] tracking-[0.14em] transition-opacity duration-300 ease-out will-change-[opacity] ${
      isActive ? "text-[#f4ead8] opacity-100" : "text-white opacity-45 hover:opacity-100"
    }`;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="VoiceKhata Navigation Menu"
        >
          {/* Right-side dimmed veil over live 3D Avatar (Level-1 click-to-close) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: LUXURY_EASE }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
            aria-hidden="true"
          />

          {/* Level-1 / Level-2 Left Architectural Curtain Drawer (41.67% width like Rolls-Royce) */}
          <motion.nav
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.56, ease: LUXURY_EASE }}
            className="relative z-10 flex h-full w-full flex-col border-r border-white/[0.08] bg-gradient-to-b from-[#07080d] via-[#050508] to-[#080706] sm:w-[41.67vw] sm:max-w-[600px] sm:min-w-[380px]"
          >
            {/* Subtle ambient obsidian-champagne sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_15%_15%,rgba(214,195,165,0.065),transparent_65%)]"
            />

            {/* Pinned Top-Left × CLOSE Trigger */}
            <div className="relative flex h-[76px] shrink-0 items-center px-6 sm:px-14">
              <button
                type="button"
                onClick={onClose}
                className="group inline-flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.2em] text-white transition-opacity duration-300 hover:opacity-70"
              >
                <span className="relative flex h-4 w-4 items-center justify-center" aria-hidden="true">
                  <motion.span
                    initial={{ rotate: 0 }}
                    animate={{ rotate: 45 }}
                    transition={{ duration: 0.45, ease: LUXURY_EASE }}
                    className="absolute h-[1px] w-3.5 bg-white"
                  />
                  <motion.span
                    initial={{ rotate: 0 }}
                    animate={{ rotate: -45 }}
                    transition={{ duration: 0.45, ease: LUXURY_EASE }}
                    className="absolute h-[1px] w-3.5 bg-white"
                  />
                </span>
                <span>Close</span>
              </button>
            </div>

            {/* Right-Aligned Vertical Editorial Rail */}
            <div className="relative flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-8 pb-12 sm:pr-[104px] sm:pl-12">
              <AnimatePresence mode="wait">
                {level === "root" && (
                  <motion.div
                    key="rail-root"
                    initial={{ opacity: 0, x: -18 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -18 }}
                    transition={{ duration: 0.35, ease: LUXURY_EASE }}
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
                          animate={{ opacity: isActive ? 1 : 0.48, y: 0 }}
                          whileHover={{ opacity: 1 }}
                          whileFocus={{ opacity: 1 }}
                          transition={{
                            duration: 0.42,
                            delay: 0.06 + i * 0.04,
                            ease: LUXURY_EASE,
                          }}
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
                          {item.drill && (
                            <ArrowRight
                              className="h-3.5 w-3.5 text-[#d6c3a5] opacity-70 transition-transform duration-300 group-hover:translate-x-1"
                              aria-hidden="true"
                            />
                          )}
                        </motion.button>
                      );
                    })}

                    {/* Secondary Separated Footer Link (exact RR rhythm) */}
                    <motion.button
                      type="button"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 0.72, y: 0 }}
                      whileHover={{ opacity: 1 }}
                      transition={{ duration: 0.44, delay: 0.36, ease: LUXURY_EASE }}
                      onClick={() => setLevel("controls")}
                      className="mt-10 pt-8 text-right text-[14px] font-medium uppercase leading-[2] tracking-[0.16em] text-[#d6c3a5] opacity-65 transition-opacity duration-300 hover:opacity-100"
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
                    transition={{ duration: 0.36, ease: LUXURY_EASE }}
                    className="flex flex-col items-end space-y-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => setLevel("root")}
                      className="mb-3 inline-flex items-center gap-2.5 text-[12px] font-medium uppercase tracking-[0.16em] text-white/65 transition-opacity duration-300 hover:text-white hover:opacity-100"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-[#d6c3a5]" aria-hidden="true" />
                      <span>Sarvam Suite</span>
                    </button>

                    {SARVAM_MODULES.map((mod, i) => (
                      <motion.button
                        key={mod.id}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: hoveredModule === mod.id ? 1 : 0.42, y: 0 }}
                        whileHover={{ opacity: 1 }}
                        whileFocus={{ opacity: 1 }}
                        transition={{
                          duration: 0.38,
                          delay: 0.03 + i * 0.035,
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
                      className="mt-4 pt-4 text-right text-[12px] font-medium uppercase tracking-[0.16em] text-[#d6c3a5] opacity-70 transition-opacity duration-300 hover:opacity-100"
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
                    transition={{ duration: 0.36, ease: LUXURY_EASE }}
                    className="flex flex-col items-end space-y-5"
                  >
                    <button
                      type="button"
                      onClick={() => setLevel("root")}
                      className="mb-6 inline-flex items-center gap-2.5 text-[13px] font-medium uppercase tracking-[0.16em] text-white/65 transition-opacity duration-300 hover:text-white hover:opacity-100"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-[#d6c3a5]" aria-hidden="true" />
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
                      <Volume2 className="h-3.5 w-3.5 text-[#d6c3a5]" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={onToggleMute}
                      className={linkClass(!ttsMuted)}
                    >
                      <span>Voice Reply · {ttsMuted ? "Off" : "On"}</span>
                      {ttsMuted ? (
                        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-[#d6c3a5]" aria-hidden="true" />
                      )}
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
                      <Settings className="h-3.5 w-3.5 text-[#d6c3a5]" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onResetDemo();
                        onClose();
                      }}
                      className="mt-8 inline-flex items-center gap-2 pt-6 text-right text-[13px] font-medium uppercase tracking-[0.16em] text-zinc-400 opacity-70 transition-opacity duration-300 hover:text-white hover:opacity-100"
                    >
                      <span>Reset Demo</span>
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Quiet bottom status whisper */}
            <div className="relative flex shrink-0 items-center justify-end gap-3 px-8 pb-6 text-[9px] uppercase tracking-[0.2em] text-zinc-500 sm:pr-[104px]">
              <span className="truncate">{backendMode}</span>
              <span className="inline-flex items-center gap-1.5 text-zinc-400">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    wsConnected
                      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                      : "bg-zinc-500"
                  }`}
                />
                {wsConnected ? "Live" : "Rest"}
              </span>
            </div>
          </motion.nav>

          {/* Right-Side Editorial Preview Stage (58.33% width — slides in smoothly on Level-2 Sarvam Suite!) */}
          <AnimatePresence>
            {level === "sarvam" && (
              <motion.div
                key="rr-right-stage"
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 40 }}
                transition={{ duration: 0.5, ease: LUXURY_EASE }}
                className="relative z-10 hidden flex-1 flex-col items-center justify-between overflow-hidden bg-gradient-to-br from-[#0e0f16] via-[#09090d] to-[#050507] px-14 py-16 sm:flex"
              >
                {/* Ambient champagne architectural light */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_50%_at_50%_42%,rgba(214,195,165,0.14),transparent_70%)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#d6c3a5]/30 to-transparent"
                />

                <div className="relative text-[10px] uppercase tracking-[0.34em] text-[#d6c3a5]/85">
                  {activeMeta.eyebrow}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeMeta.id}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.36, ease: LUXURY_EASE }}
                    className="relative max-w-xl text-center"
                  >
                    <h2 className="font-editorial text-5xl font-light tracking-wide text-[#f5f2eb] lg:text-6xl">
                      {activeMeta.title}
                    </h2>
                    <p className="mx-auto mt-5 max-w-md text-sm font-light leading-relaxed text-zinc-400">
                      {activeMeta.description}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <button
                  type="button"
                  onClick={() => {
                    onOpenSarvamMode(activeMeta.id);
                    onClose();
                  }}
                  className="relative inline-flex min-h-[48px] w-[264px] items-center justify-center rounded-full border border-[#d6c3a5]/70 bg-[#d6c3a5]/15 px-6 text-xs font-medium uppercase tracking-[0.18em] text-[#f4ead8] shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_12px_36px_rgba(0,0,0,0.5)] backdrop-blur-xl transition duration-300 hover:border-[#f4ead8] hover:bg-[#d6c3a5] hover:text-black"
                >
                  {activeMeta.cta}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>
  );
}

