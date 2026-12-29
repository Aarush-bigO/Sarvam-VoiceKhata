"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Camera, ChevronDown, Loader2, Mic, Volume2, X } from "lucide-react";
import { AuraVisualizer } from "./AuraVisualizer";
import type { AvatarReactionCue } from "./Avatar3DStage";
import type { ModelTarget } from "./ModelsShowcase";
import type { ParsedVoiceEntities, VoiceStage } from "@/lib/types";
import { formatINR } from "@/lib/api";
import {
  BUSINESS_PROFILES,
  BUSINESS_PROFILE_STORAGE_KEY,
  getBusinessProfile,
  type BusinessProfileId,
} from "@/lib/businessProfiles";

const Avatar3DStage = dynamic(
  () => import("./Avatar3DStage").then((m) => m.Avatar3DStage),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#050507] text-[11px] font-light uppercase tracking-[0.34em] text-zinc-400">
        Atelier Studio
      </div>
    ),
  }
);

const QUICK_PROMPTS_FALLBACK = BUSINESS_PROFILES[0].prompts;

interface UnifiedVoiceBarProps {
  stage: VoiceStage;
  audioLevelRef: React.MutableRefObject<number>;
  language: string;
  transcript: string;
  parsed: ParsedVoiceEntities | null;
  lastVoiceReply?: string;
  speechSupported: boolean;
  avatarReaction?: AvatarReactionCue | null;
  personaId?: string;
  onPersonaChange?: (id: string) => void;
  onHearCharacter?: (id: string) => void;
  onHearReply?: () => void;
  voiceInputRef: React.RefObject<HTMLInputElement>;
  onToggleMic: () => void;
  onStartHoldMic?: () => void;
  onStopHoldMic?: () => void;
  onSubmitText: (text: string) => void;
  onScanSample: (mode: "khata" | "bill", file?: File) => void;
  onDismissReply?: () => void;
  onOpenModelTarget?: (target: ModelTarget) => void;
  footerSlot?: React.ReactNode;
}

export function UnifiedVoiceBar({
  stage,
  audioLevelRef,
  language,
  transcript,
  parsed,
  lastVoiceReply = "",
  speechSupported,
  avatarReaction = null,
  personaId,
  onPersonaChange,
  onHearCharacter,
  onHearReply,
  voiceInputRef,
  onToggleMic,
  onStartHoldMic,
  onStopHoldMic,
  onSubmitText,
  onScanSample,
  onDismissReply,
  onOpenModelTarget,
  footerSlot,
}: UnifiedVoiceBarProps) {
  const inputId = useId();
  const samplesPopoverId = useId();
  const samplesPopoverRef = useRef<HTMLDivElement | null>(null);
  const [textInput, setTextInput] = useState("");
  const [visualMode, setVisualMode] = useState<"3d" | "orb">("3d");
  const [portalMounted, setPortalMounted] = useState(false);
  useEffect(() => {
    setPortalMounted(true);
  }, []);
  const [profileId, setProfileId] = useState<BusinessProfileId>("kirana");
  useEffect(() => {
    setProfileId(getBusinessProfile(window.localStorage.getItem(BUSINESS_PROFILE_STORAGE_KEY)).id);
    const onProfileChange = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      setProfileId(getBusinessProfile(next).id);
    };
    window.addEventListener("voicekhata:profile", onProfileChange);
    return () => window.removeEventListener("voicekhata:profile", onProfileChange);
  }, []);
  const activeProfile = getBusinessProfile(profileId);
  const selectProfile = (id: BusinessProfileId) => {
    setProfileId(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(BUSINESS_PROFILE_STORAGE_KEY, id);
    }
  };
  const quickPrompts = activeProfile.prompts || QUICK_PROMPTS_FALLBACK;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const didHoldRef = useRef(false);

  const closeSamplesPopover = () => {
    try {
      (samplesPopoverRef.current as (HTMLDivElement & { hidePopover?: () => void }) | null)?.hidePopover?.();
    } catch {
      // Ignore if already dismissed
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = textInput.trim();
    if (!cleaned) return;
    onSubmitText(cleaned);
    setTextInput("");
  };

  const handlePointerDown = () => {
    didHoldRef.current = false;
    if (!onStartHoldMic || stage === "listening") return;
    holdTimerRef.current = window.setTimeout(() => {
      didHoldRef.current = true;
      onStartHoldMic();
    }, 280);
  };

  const handlePointerUp = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (didHoldRef.current && onStopHoldMic) {
      onStopHoldMic();
    }
  };

  const isListening = stage === "listening";
  const isProcessing = stage === "processing";

  const dockElement = (
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[35] flex flex-col items-center gap-2.5 px-4 sm:bottom-5">
        <AnimatePresence mode="wait">
          {transcript || parsed || lastVoiceReply ? (
            <motion.div
              key={transcript || lastVoiceReply}
              initial={{ opacity: 0, y: 10, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.99 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto relative w-full max-w-[620px] overflow-hidden rounded-3xl border border-[#d6c3a5]/30 bg-[#0b0b10]/95 px-5 py-3.5 text-left shadow-[0_24px_70px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-md"
            >
              {/* Soft champagne top ambient sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-[radial-gradient(ellipse_75%_90%_at_50%_-20%,rgba(214,195,165,0.16),transparent_72%)]"
              />
              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#d6c3a5]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full bg-[#d6c3a5] ${
                          stage === "speaking" || isListening ? "animate-pulse shadow-[0_0_8px_rgba(214,195,165,0.9)]" : ""
                        }`}
                        aria-hidden="true"
                      />
                      {personaId || "Riya"}
                    </span>
                    {transcript && (
                      <span className="truncate font-light normal-case tracking-normal text-zinc-400">
                        · &ldquo;{transcript}&rdquo;
                      </span>
                    )}
                  </div>

                  {parsed && parsed.total_amount !== undefined && parsed.total_amount > 0 ? (
                    <div className="font-mono text-sm text-[#f4ead8] tabular-nums">
                      {parsed.customer_name} · {parsed.type?.toUpperCase()} · {formatINR(parsed.total_amount)}
                    </div>
                  ) : lastVoiceReply ? (
                    <p className="text-[13.5px] font-light leading-[1.58] tracking-[0.01em] text-[#f5f2eb]">
                      {lastVoiceReply}
                    </p>
                  ) : null}
                </div>

                {onDismissReply && (
                  <button
                    type="button"
                    onClick={onDismissReply}
                    aria-label="Dismiss reply"
                    className="shrink-0 rounded-full p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="whisper-title"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <p className="font-editorial rounded-full border border-[#d6c3a5]/15 bg-black/40 px-5 py-1 text-xl font-light italic tracking-wide text-[#f5f2eb] shadow-[0_8px_32px_rgba(0,0,0,0.65)] backdrop-blur-md sm:text-2xl">
                {activeProfile.whisper}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Eye-Catching Champagne-Rim Frosted Glass Command Bar */}
        <form
          onSubmit={handleFormSubmit}
          className={`pointer-events-auto relative flex w-full max-w-[620px] items-center gap-2 rounded-full border border-[#d6c3a5]/30 bg-gradient-to-b from-[#14141c]/95 to-[#0a0a0f]/95 p-1.5 shadow-[0_20px_56px_rgba(0,0,0,0.82),0_0_0_1px_rgba(255,255,255,0.03),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-md transition duration-300 focus-within:border-[#d6c3a5]/75 focus-within:shadow-[0_22px_60px_rgba(0,0,0,0.88),0_0_32px_rgba(214,195,165,0.18),inset_0_1px_0_rgba(255,255,255,0.22)] ${
            isListening || stage === "speaking" ? "voice-bar-active" : ""
          }`}
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => {
              if (didHoldRef.current) {
                didHoldRef.current = false;
                return;
              }
              onToggleMic();
            }}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            disabled={isProcessing}
            aria-pressed={isListening}
            aria-keyshortcuts="Control+Space"
            aria-label={isListening ? "Stop voice capture" : "Start voice capture (Control+Space)"}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition duration-300 ${
              isListening
                ? "border-[#f4ead8] bg-[#d6c3a5] text-black shadow-[0_0_28px_rgba(214,195,165,0.65)]"
                : isProcessing
                ? "border-[#d6c3a5] bg-[#d6c3a5] text-black"
                : stage === "speaking"
                ? "border-[#d6c3a5]/85 bg-[#d6c3a5]/20 text-[#f4ead8] shadow-[0_0_20px_rgba(214,195,165,0.3)]"
                : "border-[#d6c3a5]/45 bg-gradient-to-br from-[#d6c3a5]/25 to-[#d6c3a5]/5 text-[#f4ead8] shadow-[0_0_16px_rgba(214,195,165,0.14)] hover:border-[#d6c3a5]/80 hover:from-[#d6c3a5]/30 hover:text-white"
            }`}
          >
            {isProcessing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : stage === "speaking" || isListening ? (
              <span className="flex h-3.5 items-center gap-[2.5px]" aria-hidden="true">
                <span className={`voice-eq-bar h-3 w-[2px] rounded-full ${isListening ? "bg-black" : "bg-[#f4ead8]"}`} style={{ animationDelay: "0ms" }} />
                <span className={`voice-eq-bar h-4 w-[2px] rounded-full ${isListening ? "bg-black" : "bg-[#f4ead8]"}`} style={{ animationDelay: "160ms" }} />
                <span className={`voice-eq-bar h-2.5 w-[2px] rounded-full ${isListening ? "bg-black" : "bg-[#f4ead8]"}`} style={{ animationDelay: "320ms" }} />
              </span>
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
          </motion.button>

          <label htmlFor={inputId} className="sr-only">
            Ask anything or enter command
          </label>
          <input
            id={inputId}
            ref={voiceInputRef}
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={
              speechSupported
                ? "Speak anything. Any language."
                : "Ask anything..."
            }
            aria-keyshortcuts="/"
            disabled={isProcessing}
            className="min-w-0 flex-1 bg-transparent px-1.5 text-[13px] font-light tracking-wide text-[#f5f2eb] placeholder-zinc-400/75 focus:outline-none sm:text-sm"
          />

          {/* Quick Prompts & Scan tucked cleanly inside glassy upward dropdown */}
          <button
            type="button"
            {...({ popovertarget: samplesPopoverId } as Record<string, string>)}
            aria-label="Open voice prompts and presets"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-transparent px-2 py-1 text-[9px] uppercase tracking-[0.18em] text-zinc-300 transition hover:border-white/15 hover:bg-white/[0.06] hover:text-white sm:px-2.5 sm:text-[10px] sm:tracking-[0.2em]"
          >
            <span className="hidden sm:inline">Prompts</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-80 sm:h-3 sm:w-3" aria-hidden="true" />
          </button>
          <div
            ref={samplesPopoverRef}
            id={samplesPopoverId}
            {...({ popover: "auto" } as Record<string, string>)}
            className="atelier-dropdown-up-end atelier-glass-strong w-[min(calc(100vw-24px),20rem)] overflow-hidden rounded-3xl p-2.5 text-left text-xs text-zinc-200"
          >
            <div className="flex max-h-[320px] flex-col">
              <div className="shrink-0 px-2.5 pb-1.5 pt-1 text-[9px] uppercase tracking-[0.24em] text-[#d6c3a5]/85">
                {activeProfile.label}
              </div>
              <div className="mb-2 flex shrink-0 flex-nowrap items-center gap-1 overflow-x-auto px-1">
                {BUSINESS_PROFILES.map((bp) => (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => selectProfile(bp.id)}
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] uppercase tracking-[0.12em] transition ${
                      bp.id === profileId
                        ? "border-[#d6c3a5]/70 bg-[#d6c3a5]/20 text-[#f4ead8]"
                        : "border-white/10 text-zinc-400 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {bp.shortLabel}
                  </button>
                ))}
              </div>
              <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-1">
                {quickPrompts.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      closeSamplesPopover();
                      onSubmitText(ex);
                    }}
                    className="block w-full rounded-xl border border-transparent px-2.5 py-2 text-left text-xs font-light text-zinc-200 transition hover:border-white/10 hover:bg-white/[0.06] hover:text-white"
                  >
                    {ex}
                  </button>
                ))}
              </div>
              <div className="my-2 shrink-0 border-t border-white/[0.08]" />
              <button
                type="button"
                onClick={() => {
                  closeSamplesPopover();
                  onScanSample("khata");
                }}
                className="flex w-full shrink-0 items-center justify-between rounded-xl border border-[#d6c3a5]/25 bg-[#d6c3a5]/[0.08] px-3 py-2 text-left text-[10px] uppercase tracking-[0.18em] text-[#f4ead8] transition hover:border-[#d6c3a5]/50 hover:bg-[#d6c3a5]/15"
              >
                <span>Scan Paper Khata</span>
                <Camera className="h-3.5 w-3.5 text-[#d6c3a5]" aria-hidden="true" />
              </button>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            aria-label="Upload bill or khata image"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onScanSample("bill", file);
              e.target.value = "";
            }}
          />
          {onHearReply && (
            <button
              type="button"
              onClick={onHearReply}
              aria-label="Hear character voice or reply"
              title="Hear character voice"
              className="rounded-full p-2 text-zinc-400 transition hover:text-[#d6c3a5]"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Scan bill image"
            className="rounded-full p-2 text-zinc-400 transition hover:text-white"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="submit"
            disabled={!textInput.trim() || isProcessing}
            aria-label="Submit command"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition duration-300 disabled:opacity-35 ${
              textInput.trim() && !isProcessing
                ? "border-[#f4ead8]/80 bg-[#d6c3a5] text-black shadow-[0_0_18px_rgba(214,195,165,0.4)] hover:bg-[#f4ead8]"
                : "border-white/20 bg-white/[0.04] text-zinc-200 hover:border-[#d6c3a5]"
            }`}
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>

        {footerSlot && <div className="pointer-events-auto">{footerSlot}</div>}
      </div>
  );

  return (
    <section aria-label="Voice Atelier" className="relative h-full w-full bg-[#050507]">
      {/* Isolated WebGL 3D Showcase or Ambient Waveform Layer (never clips or occludes the voice dock) */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        {visualMode === "3d" ? (
          <Avatar3DStage
            stage={stage}
            reaction={avatarReaction}
            personaId={personaId}
            onPersonaChange={onPersonaChange}
            onHearCharacter={onHearCharacter}
            onSwitchToWaveform={() => setVisualMode("orb")}
            onOpenModelTarget={onOpenModelTarget}
          />
        ) : (
          <div className="relative h-full w-full">
            <AuraVisualizer stage={stage} audioLevelRef={audioLevelRef} language={language} />
            <button
              type="button"
              onClick={() => setVisualMode("3d")}
              className="ghost-pill absolute right-6 top-[78px] z-20 bg-black/50 px-3.5 py-1.5 text-[10px] uppercase tracking-[0.22em] backdrop-blur-xl sm:right-8 sm:top-[82px]"
            >
              3D Avatar
            </button>
          </div>
        )}
      </div>

      {/* Render the persistent voice dock straight into document.body so WebGL/popover repaints can never drop it */}
      {portalMounted ? createPortal(dockElement, document.body) : dockElement}
    </section>
  );
}
