"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Link2,
  Sparkles,
} from "lucide-react";
import { Orb3D, type OrbVariant } from "./Orb3D";
import type { SarvamSuiteMode } from "./AtelierMenu";

export interface ModelTarget {
  tab?: "sarvam" | "engine" | "agents";
  mode?: SarvamSuiteMode;
  focusVoiceBar?: boolean;
}

interface MechanismStep {
  id: string;
  title: string;
  body: string;
  diagramLeft: string;
  diagramRight: string;
  cardGrad: string;
}

interface UseCaseRow {
  title: string;
  desc: string;
  overlayLabel: string;
}

interface ModelSpec {
  id: string;
  label: string;
  numeral: string;
  badge: "BETA" | "LIVE";
  orb: OrbVariant;
  subtitle: string;
  tagline: string;
  cardBlurb: string;
  beamCss: string;
  streakBg: string;
  shareBg: string;
  dunesSky: string;
  duneColors: [string, string, string];
  accentHex: string;
  inputA: string;
  inputB: string;
  outputTop: string;
  outputBottom: string;
  pillWordA: string;
  pillWordB: string;
  pillParagraph: string;
  aboutLeft: string;
  aboutRight: string;
  stepsHeading: string;
  useCasesHeading: string;
  useCasesAccent: string;
  useCasesSub: string;
  kpiPair: [{ value: string; label: string }, { value: string; label: string }];
  useCases: UseCaseRow[];
  steps: [MechanismStep, MechanismStep, MechanismStep];
  grid4: { title: string; text: string }[];
  specs: { label: string; value: string }[];
  ctaLabel: string;
  target: ModelTarget;
}

const SOCIAL_LINKS: {
  id: "linkedin" | "x" | "youtube" | "github" | "mail";
  label: string;
  href: string | null;
}[] = [
  { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/aarush-bharti-667a43324/" },
  { id: "x", label: "X", href: "https://x.com/Aarush52410944" },
  { id: "youtube", label: "YouTube", href: "https://www.youtube.com/@MACair15" },
  { id: "github", label: "GitHub", href: "https://github.com/Aarush-bigO" },
  { id: "mail", label: "Email", href: "mailto:aarushbharti2005@gmail.com" },
];

function SocialIcon({ id }: { id: (typeof SOCIAL_LINKS)[number]["id"] }) {
  const cls = "h-[18px] w-[18px]";
  if (id === "linkedin") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="4" />
        <path d="M8 10v6M8 7.5v.01M12 16v-3.5a2 2 0 0 1 4 0V16M12 10v6" />
      </svg>
    );
  }
  if (id === "x") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
        <path d="M4 4l16 16M20 4L4 20" />
      </svg>
    );
  }
  if (id === "youtube") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
        <rect x="2.5" y="5" width="19" height="14" rx="4.5" />
        <path d="M10.5 9.5l4.5 2.5-4.5 2.5v-5z" />
      </svg>
    );
  }
  if (id === "github") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
        <path d="M9 19c-4.5 1.5-4.5-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M4 7l8 6 8-6" />
    </svg>
  );
}

const makeStreakBg = (glowRgba: string, midHex: string, deepHex: string) =>
  [
    `radial-gradient(ellipse 68% 72% at 50% 48%, ${glowRgba} 0%, rgba(12,10,12,0.18) 42%, rgba(5,5,7,0.92) 78%)`,
    "repeating-linear-gradient(154deg, rgba(255,255,255,0.045) 0px, rgba(255,255,255,0.045) 1px, transparent 1px, transparent 9px)",
    `linear-gradient(148deg, #09080a 0%, ${deepHex} 36%, ${midHex} 52%, #0a090b 78%, #050507 100%)`,
  ].join(", ");

const DOT_MATRIX_BG: React.CSSProperties = {
  backgroundImage: "radial-gradient(rgba(214,195,165,0.11) 1px, transparent 1px)",
  backgroundSize: "18px 18px",
  backgroundColor: "#08080b",
};

const LANGUAGE_MATRIX: { region: string; count: string; chips: string[] }[] = [
  {
    region: "Indo-Aryan North",
    count: "04",
    chips: ["हिन्दी", "বাংলা", "मराठी", "ગુજરાતી"],
  },
  {
    region: "Dravidian South",
    count: "04",
    chips: ["தமிழ்", "తెలుగు", "ಕನ್ನಡ", "മലയാളം"],
  },
  {
    region: "East & Punjab",
    count: "03",
    chips: ["ଓଡ଼ିଆ", "ਪੰਜਾਬੀ", "English IN"],
  },
  {
    region: "Retail & D2C",
    count: "04",
    chips: ["Swiggy", "Zomato", "Blinkit", "Zepto"],
  },
  {
    region: "Payments & Tax",
    count: "04",
    chips: ["Razorpay", "PhonePe", "HSN", "GSTR-3B"],
  },
  {
    region: "Universal Sectors",
    count: "05",
    chips: ["Retail", "Medical", "Cafe", "Clinic", "B2B"],
  },
];

const SARVAM_MODELS: ModelSpec[] = [
  {
    id: "voice-os",
    label: "Voice OS",
    numeral: "I",
    badge: "BETA",
    orb: "pearl",
    subtitle: "Sarvam's latest TTS model: natural Indian voices for real calls",
    tagline: "9 human voices that speak Hindi, Tamil, Bengali, Marathi, Odia & English properly.",
    cardBlurb:
      "9 distinct voices that read bill numbers, GST codes and rupees like a real person.",
    beamCss:
      "radial-gradient(ellipse 90% 85% at 88% 36%, rgba(214,195,165,0.44) 0%, rgba(124,96,74,0.22) 34%, rgba(12,11,13,0.96) 76%)",
    streakBg: makeStreakBg("rgba(214,195,165,0.24)", "#2b1e14", "#1b140e"),
    shareBg: "linear-gradient(125deg, #5e3c18 0%, #c9a26d 42%, #efe3ce 44%, #d6c3a5 100%)",
    dunesSky:
      "linear-gradient(180deg, #1b171b 0%, #3a2a28 32%, #6d473a 52%, #b57b58 64%, #261813 84%, #090707 100%)",
    duneColors: ["#6a4432", "#a97b55", "#1c130f"],
    accentHex: "#d6c3a5",
    inputA: "TEXT + MOOD TAGS",
    inputB: "VOICE & SPEED",
    outputTop: "STUDIO 24kHz",
    outputBottom: "SPOKEN WAV",
    pillWordA: "Sounds Human.",
    pillWordB: "Speaks Bharat.",
    pillParagraph:
      "Most TTS tools read '#204' as 'hashtag 204' and ruin HSN codes. We clean the text first so bills, taxes and amounts come out clear and natural.",
    aboutLeft:
      "Voice OS runs Sarvam's latest TTS model with a lightweight text cleaner up front. Bill IDs, HSN numbers and rupee amounts are rewritten into plain speech before hitting the API.",
    aboutRight:
      "You get 9 separate conversational voices (checked by ear, zero repeats), speed control from 0.75x to 1.30x, and both 8 kHz phone audio and 24 kHz studio WAV synced to our 3D avatars.",
    stepsHeading: "From raw bill text to clear speech",
    useCasesHeading: "One voice stack.",
    useCasesAccent: "Every call.",
    useCasesSub: "9 ear-checked voices across 10 Indian languages and English.",
    kpiPair: [
      { value: "922 ms", label: "Fastest live TTFB" },
      { value: "9 voices", label: "Zero duplicates" },
    ],
    useCases: [
      {
        title: "Fast replies inside the 3D stage",
        desc: "Audio starts playing quickly in the avatar mouth-sync and clickable waveform player (922-1994 ms live).",
        overlayLabel: "voice_os_stream",
      },
      {
        title: "Fixes bill & tax pronunciation",
        desc: "Turns '#204' into 'number 204', spells HSN 1006 digit by digit, and cleans GSTR-3B pauses.",
        overlayLabel: "entity_norm_v2",
      },
      {
        title: "Mood tags & speed control",
        desc: "Adjust pace from 0.75x to 1.30x and pass audio tags so one cast sounds warm, calm, or urgent.",
        overlayLabel: "prosody_ctrl",
      },
      {
        title: "Phone 8 kHz & Studio 24 kHz",
        desc: "Switch between crisp 24 kHz WAV for web playback and lighter 8 kHz audio for phone IVR.",
        overlayLabel: "codec_24k_8k",
      },
      {
        title: "Instant repeat playback",
        desc: "A 64-slot LRU cache serves greetings and repeated lines instantly without burning API credits.",
        overlayLabel: "lru_cache_64",
      },
    ],
    steps: [
      {
        id: "01",
        title: "Clean",
        body: "Turns symbols like #204, HSN 1006, and GSTR-3B into natural spoken words before synthesis.",
        diagramLeft: "#204 · HSN 1006",
        diagramRight: "Spoken Text",
        cardGrad: "linear-gradient(165deg, #2d261f 0%, #16120f 55%, #090807 100%)",
      },
      {
        id: "02",
        title: "Speak",
        body: "Sends the chosen voice, language, speed, and mood tags over HTTPS and retries cleanly if an endpoint format shifts.",
        diagramLeft: "9 Cast Voices",
        diagramRight: "Natural Audio",
        cardGrad: "linear-gradient(165deg, #3a2a1e 0%, #1b130e 58%, #090807 100%)",
      },
      {
        id: "03",
        title: "Play",
        body: "Streams 8 kHz or 24 kHz WAV to the waveform player, caches hot hits, and drives 3D lip-sync.",
        diagramLeft: "24 kHz WAV",
        diagramRight: "Avatar + Player",
        cardGrad: "linear-gradient(165deg, #262928 0%, #121514 58%, #080909 100%)",
      },
    ],
    grid4: [
      { title: "9 separate voices.", text: "Riya, Chetana, Kabir, Meera, Kalpana and studio roles each have their own voice." },
      { title: "10 Indic languages + en-IN.", text: "Tested live on Hindi, Tamil, Bengali, Marathi, Odia and more." },
      { title: "Saves API credits.", text: "64-slot LRU cache replays repeated lines for free with zero wait." },
      { title: "Auto-fixes payload quirks.", text: "Switches text fields and speaker IDs automatically if an endpoint rejects legacy keys." },
    ],
    specs: [
      { label: "Voices", value: "9 unique cast" },
      { label: "Languages", value: "10 Indic + en-IN" },
      { label: "Sample Rates", value: "8 kHz / 24 kHz" },
      { label: "Measured TTFB", value: "922–1994 ms" },
    ],
    ctaLabel: "Open Voice Studio",
    target: { tab: "sarvam", mode: "studio" },
  },
  {
    id: "brain-105b",
    label: "Brain 105B",
    numeral: "II",
    badge: "LIVE",
    orb: "eclipse",
    subtitle: "sarvam-105b-conversations: live answers, not canned scripts",
    tagline: "Ask about today's weather, news, Bitcoin in INR, or your own books in Hinglish.",
    cardBlurb:
      "Hinglish chat brain wired to live weather, news, crypto rates, Wiki and 30K business facts.",
    beamCss:
      "radial-gradient(ellipse 90% 85% at 88% 36%, rgba(212,138,88,0.42) 0%, rgba(92,52,36,0.22) 34%, rgba(12,10,12,0.96) 76%)",
    streakBg: makeStreakBg("rgba(220,132,76,0.26)", "#381c11", "#20100b"),
    shareBg: "linear-gradient(125deg, #59220e 0%, #c46b38 42%, #f4d9c4 44%, #e2a278 100%)",
    dunesSky:
      "linear-gradient(180deg, #160f0d 0%, #3b1e14 34%, #824022 52%, #cc7b49 65%, #2b130a 84%, #080505 100%)",
    duneColors: ["#7d3c1e", "#c97442", "#1c0e09"],
    accentHex: "#e6b89c",
    inputA: "YOUR QUESTION",
    inputB: "LIVE WEB + LEDGER",
    outputTop: "FRESH ANSWER",
    outputBottom: "IN 158 MS",
    pillWordA: "Ask Anything.",
    pillWordB: "Get Real Facts.",
    pillParagraph:
      "Instead of guessing or reading fixed templates, Brain 105B pulls today's weather, news, crypto prices, Wiki snippets, or your SQLite ledger first, then answers in plain Hinglish.",
    aboutLeft:
      "This runs the main floating voice bar for everyone: retail shops, clinics, cafes, students, or B2B founders. Ask who won, what the temperature is, what BTC costs in rupees, or who owes you money.",
    aboutRight:
      "A 120 to 600 second LRU cache keeps repeat lookups under 1 ms without hitting API limits. If you mention a sale or expense, the backend writes it straight into SQLite in one step.",
    stepsHeading: "From question to answer in three beats",
    useCasesHeading: "One smart brain.",
    useCasesAccent: "Any topic.",
    useCasesSub: "From morning news and weather to cashbook and GST entries.",
    kpiPair: [
      { value: "158 ms", label: "Live LLM TTFB" },
      { value: "30,433", label: "Local KB facts" },
    ],
    useCases: [
      {
        title: "Weather in any city",
        desc: "Pulls live Open-Meteo temp, humidity and wind (cached 180 s so repeat checks stay instant).",
        overlayLabel: "live_weather",
      },
      {
        title: "Crypto prices in INR & USD",
        desc: "Fetches CoinGecko spot rates before replying so numbers match the live market.",
        overlayLabel: "coingecko_fx",
      },
      {
        title: "Today's India news",
        desc: "Reads Google News RSS headlines and boils them down into 2 crisp spoken lines.",
        overlayLabel: "news_rss_in",
      },
      {
        title: "Quick Wikipedia facts",
        desc: "Grabs clean summaries for open-ended questions, cached for 10 minutes.",
        overlayLabel: "wiki_ground",
      },
      {
        title: "Direct ledger & GST logging",
        desc: "Spots sales, expenses, udhaar and tax intent and saves them straight into SQLite.",
        overlayLabel: "khata_router",
      },
    ],
    steps: [
      {
        id: "01",
        title: "Read",
        body: "Figures out if you are logging a bill, checking tax, or asking a live world question in Hinglish.",
        diagramLeft: "Your Question",
        diagramRight: "Clear Intent",
        cardGrad: "linear-gradient(165deg, #3c2618 0%, #1c120d 55%, #090707 100%)",
      },
      {
        id: "02",
        title: "Fetch",
        body: "Grabs fresh Open-Meteo, CoinGecko, Google News, Wikipedia, or local 30K Indic KB data.",
        diagramLeft: "Live APIs + KB",
        diagramRight: "Real Context",
        cardGrad: "linear-gradient(165deg, #2d2018 0%, #17100c 58%, #090707 100%)",
      },
      {
        id: "03",
        title: "Answer",
        body: "Calls sarvam-105b-conversations (/v2/chat/completions) and speaks back a short, direct reply.",
        diagramLeft: "105B Model",
        diagramRight: "Spoken Reply",
        cardGrad: "linear-gradient(165deg, #2a241e 0%, #15120f 58%, #080707 100%)",
      },
    ],
    grid4: [
      { title: "158 ms live reply.", text: "Fast enough that talking back and forth feels natural, not sluggish." },
      { title: "No extra API keys.", text: "Weather, news, crypto and Wiki work right out of the box." },
      { title: "Smart TTL caching.", text: "Repeat lookups return in under 1 ms without hitting rate limits." },
      { title: "Fits any industry.", text: "Swap context smoothly across Retail, Medical, Cafe, Clinic and B2B." },
    ],
    specs: [
      { label: "Endpoint", value: "/v2/chat/completions" },
      { label: "Live TTL Cache", value: "120–600 s LRU" },
      { label: "Knowledge KB", value: "30,433 records" },
      { label: "Measured TTFB", value: "158 ms (live)" },
    ],
    ctaLabel: "Ask Voice Bar",
    target: { focusVoiceBar: true },
  },
  {
    id: "ears-saaras",
    label: "Saaras STT",
    numeral: "III",
    badge: "LIVE",
    orb: "iris",
    subtitle: "saaras:v4 STT: hears real Hinglish in noisy rooms",
    tagline: "Records straight from your browser mic and ignores blank noise clips.",
    cardBlurb:
      "Browser mic speech-to-text built for mixed Hindi-English, shop noise and zero wasted credits.",
    beamCss:
      "radial-gradient(ellipse 90% 85% at 88% 36%, rgba(124,174,176,0.40) 0%, rgba(40,72,78,0.22) 34%, rgba(10,13,15,0.96) 76%)",
    streakBg: makeStreakBg("rgba(108,176,184,0.24)", "#132c31", "#0c1b1e"),
    shareBg: "linear-gradient(125deg, #163b42 0%, #5b9ba3 42%, #d9eff2 44%, #95c6cc 100%)",
    dunesSky:
      "linear-gradient(180deg, #091013 0%, #152b31 34%, #2c5b63 54%, #6ba5ab 66%, #112226 84%, #050809 100%)",
    duneColors: ["#29545c", "#6ea7ad", "#0d1a1e"],
    accentHex: "#b8dad6",
    inputA: "BROWSER MIC AUDIO",
    inputB: "BUSINESS KEYTERMS",
    outputTop: "CLEAN",
    outputBottom: "TRANSCRIPT",
    pillWordA: "Hears Clearly.",
    pillWordB: "Ignores Noise.",
    pillParagraph:
      "Real counters and clinics are never silent. Saaras takes webm/opus audio right from the browser, drops empty noise clips, and boosts real Indian business words.",
    aboutLeft:
      "No plugin or desktop app needed. Click the mic, speak normally in Hindi, English, or a mix of both, and MediaRecorder sends clean webm/opus audio to our saaras:v4 endpoint.",
    aboutRight:
      "A simple silence guard drops blank WhatsApp voice notes before calling downstream LLM or TTS APIs, keeping transcripts accurate and monthly credit spend low.",
    stepsHeading: "From your mic to clean text",
    useCasesHeading: "One pair of ears.",
    useCasesAccent: "Every accent.",
    useCasesSub: "Works in busy shops, clinics and mixed Hindi-English conversations.",
    kpiPair: [
      { value: "webm", label: "Direct browser opus" },
      { value: "0 waste", label: "Blank clips blocked" },
    ],
    useCases: [
      {
        title: "Mixed Hindi-English speech",
        desc: "Understands how people actually talk, switching languages mid-sentence without breaking.",
        overlayLabel: "saaras_code_sw",
      },
      {
        title: "Blocks blank voice notes",
        desc: "Rejects silence and accidental mic taps before spending extra LLM or TTS credits.",
        overlayLabel: "silence_guard",
      },
      {
        title: "Knows real business words",
        desc: "Keyterm hints boost names like Swiggy, Zomato, Blinkit, Razorpay, OPD, GST and udhaar.",
        overlayLabel: "smb_keyterms",
      },
      {
        title: "Clean mic cleanup",
        desc: "Closes MediaRecorder tracks right when you switch tabs so the browser mic never gets stuck.",
        overlayLabel: "mic_lifecycle",
      },
    ],
    steps: [
      {
        id: "01",
        title: "Record",
        body: "Captures native webm/opus audio straight from your browser mic and releases it cleanly afterward.",
        diagramLeft: "Browser Mic",
        diagramRight: "webm / opus",
        cardGrad: "linear-gradient(165deg, #1b2f33 0%, #0f1a1d 55%, #070a0b 100%)",
      },
      {
        id: "02",
        title: "Check",
        body: "Skips empty clips, accidental taps, and background hiss before hitting paid models.",
        diagramLeft: "Raw Clip",
        diagramRight: "Clean Audio",
        cardGrad: "linear-gradient(165deg, #1f2a2d 0%, #11181a 58%, #070a0b 100%)",
      },
      {
        id: "03",
        title: "Write",
        body: "Turns speech into accurate text using business keyterms and sends it straight to Bridge or Ledger.",
        diagramLeft: "saaras:v4",
        diagramRight: "Clean Text",
        cardGrad: "linear-gradient(165deg, #212e2b 0%, #111817 58%, #070909 100%)",
      },
    ],
    grid4: [
      { title: "Runs in the browser.", text: "Zero installs. Native MediaRecorder handles capture cleanly." },
      { title: "Natural code-switching.", text: "Handles everyday Hindi + English sentences smoothly." },
      { title: "Protects your credits.", text: "Silence guard drops blank WhatsApp notes before extra API calls." },
      { title: "Ready for Bridge.", text: "Feeds clean text right into Mayura translation and voice reply." },
    ],
    specs: [
      { label: "Input Format", value: "webm / opus / wav" },
      { label: "Code-Switch", value: "Hindi + EN + Indic" },
      { label: "Keyterms", value: "Multi-sector SMB" },
      { label: "Credit Guard", value: "Noise filter on" },
    ],
    ctaLabel: "Try Live Interpreter",
    target: { tab: "sarvam", mode: "translate" },
  },
  {
    id: "bridge-mayura",
    label: "Mayura Bridge",
    numeral: "IV",
    badge: "LIVE",
    orb: "sage",
    subtitle: "mayura:v1 Translation: speak one language, hear another",
    tagline: "Live voice-to-voice translation plus one-tap UPI Software Soundbox alerts.",
    cardBlurb:
      "Instant Indian language translator and hardware-free UPI payment announcer in one screen.",
    beamCss:
      "radial-gradient(ellipse 90% 85% at 88% 36%, rgba(126,184,158,0.40) 0%, rgba(36,74,58,0.22) 34%, rgba(10,14,12,0.96) 76%)",
    streakBg: makeStreakBg("rgba(108,184,148,0.24)", "#122c20", "#0b1b14"),
    shareBg: "linear-gradient(125deg, #143d2b 0%, #569d7c 42%, #daf2e6 44%, #93cfb2 100%)",
    dunesSky:
      "linear-gradient(180deg, #08110d 0%, #142c21 34%, #295d46 54%, #6aa88b 66%, #10231a 84%, #050907 100%)",
    duneColors: ["#265640", "#6ba98d", "#0c1b14"],
    accentHex: "#b8dfd0",
    inputA: "SPEECH OR TEXT",
    inputB: "TARGET LANGUAGE",
    outputTop: "SPOKEN",
    outputBottom: "TRANSLATION",
    pillWordA: "Speak Local.",
    pillWordB: "Reach Everyone.",
    pillParagraph:
      "Talk in Hindi and let your customer hear Tamil, Bengali, Marathi, or Odia in under two seconds. Or tap a Software Soundbox preset to announce incoming UPI payments without buying hardware.",
    aboutLeft:
      "Mayura Bridge chains saaras:v4 speech-to-text, mayura:v1 translation, and Sarvam's latest TTS model behind one button so people speaking different Indian languages can talk naturally.",
    aboutRight:
      "Our built-in Software Soundbox turns any phone or laptop into a multilingual payment speaker, reading exact rupee values and order numbers clearly.",
    stepsHeading: "Speak once, heard in any Indian language",
    useCasesHeading: "One bridge.",
    useCasesAccent: "All of Bharat.",
    useCasesSub: "From countertop UPI alerts to live bilingual conversations.",
    kpiPair: [
      { value: "1,951 ms", label: "Live HTTP 200 test" },
      { value: "3-in-1", label: "STT + Mayura + TTS" },
    ],
    useCases: [
      {
        title: "Live Voice-to-Voice Interpreter",
        desc: "Speak into your mic in Hindi and play the translated voice in Tamil, Bengali, or Odia right away.",
        overlayLabel: "mayura_v2v",
      },
      {
        title: "Software Soundbox UPI alerts",
        desc: "Announce payments in your cashier's or customer's language with zero countertop hardware.",
        overlayLabel: "soundbox_upi",
      },
      {
        title: "Keeps numbers exact",
        desc: "Rupee amounts, phone numbers and order IDs stay intact when scripts change.",
        overlayLabel: "entity_lock",
      },
      {
        title: "Matches the right voice",
        desc: "Automatically picks the native speaker ID for whichever target language you choose.",
        overlayLabel: "lang_cast_map",
      },
    ],
    steps: [
      {
        id: "01",
        title: "Listen",
        body: "Takes typed text, a live mic clip, or a one-tap UPI payment alert inside Bharat Bridge.",
        diagramLeft: "Hindi / English",
        diagramRight: "Source Line",
        cardGrad: "linear-gradient(165deg, #1b3126 0%, #0f1b15 55%, #070a08 100%)",
      },
      {
        id: "02",
        title: "Translate",
        body: "Uses mayura:v1 to keep natural tone, names and numbers across Indian scripts.",
        diagramLeft: "mayura:v1",
        diagramRight: "Target Script",
        cardGrad: "linear-gradient(165deg, #21302a 0%, #111a16 58%, #070a09 100%)",
      },
      {
        id: "03",
        title: "Speak",
        body: "Reads the translated line aloud in the matched regional voice inside the waveform player.",
        diagramLeft: "Regional Voice",
        diagramRight: "Live Audio",
        cardGrad: "linear-gradient(165deg, #263022 0%, #131911 58%, #080907 100%)",
      },
    ],
    grid4: [
      { title: "One-tap voice pipeline.", text: "Chains STT, Translate and TTS end to end from one clean button." },
      { title: "No Soundbox hardware.", text: "Runs multilingual UPI announcements directly in the browser." },
      { title: "Measured at 1.9 s.", text: "Live HTTP 200 translation verified end to end." },
      { title: "Safe with money figures.", text: "Amounts and reference IDs stay accurate across scripts." },
    ],
    specs: [
      { label: "Direction", value: "Bidirectional Indic" },
      { label: "Chain", value: "STT → Translate → TTS" },
      { label: "Soundbox", value: "Instant UPI presets" },
      { label: "Measured TTFB", value: "1951 ms (live)" },
    ],
    ctaLabel: "Open Bharat Bridge",
    target: { tab: "sarvam", mode: "translate" },
  },
  {
    id: "shield-eval",
    label: "Eval & Shield",
    numeral: "V",
    badge: "BETA",
    orb: "crimson",
    subtitle: "Eval Lab + Scam Shield: real tests and fraud drills",
    tagline: "Catch TTS glitches, rehearse scam calls, and audit payouts from 8 platforms.",
    cardBlurb:
      "Real edge-case QA lab, live UPI/KYC scam coach, and payout reconciliation for 8 platforms.",
    beamCss:
      "radial-gradient(ellipse 90% 85% at 88% 36%, rgba(208,82,92,0.40) 0%, rgba(92,28,36,0.24) 34%, rgba(14,10,11,0.96) 76%)",
    streakBg: makeStreakBg("rgba(214,82,96,0.24)", "#361217", "#1e0b0e"),
    shareBg: "linear-gradient(125deg, #4f141c 0%, #b84a58 42%, #f7d9dc 44%, #e29199 100%)",
    dunesSky:
      "linear-gradient(180deg, #14090c 0%, #33141b 34%, #6f2732 54%, #be5b67 66%, #240d11 84%, #090506 100%)",
    duneColors: ["#68242f", "#bd5f6a", "#190a0d"],
    accentHex: "#f2a6ac",
    inputA: "EDGE-CASE TESTS",
    inputB: "SCAM & PAYOUT LOGS",
    outputTop: "VERIFIED",
    outputBottom: "QA REPORT",
    pillWordA: "Test Real.",
    pillWordB: "Stay Safe.",
    pillParagraph:
      "Demos are easy. Real business audio breaks on invoice codes, rushed scammers, and silent fee deductions. We test all three in one place and export plain proof.",
    aboutLeft:
      "Beta Eval Lab runs the tricky cases we actually hit: #204 invoice symbols, HSN 1006 digits, GSTR-3B pauses, and Odia/Tamil/Marathi clips. Rate each result and export a clean markdown report.",
    aboutRight:
      "Scam Shield lets anyone practice UPI collect, KYC block, and digital-arrest calls with a live coach that steps in before a mistake. Payout Sync checks CSVs and webhooks from 8 apps for surprise commissions.",
    stepsHeading: "Catch bugs and scams before they cost money",
    useCasesHeading: "One safety lab.",
    useCasesAccent: "Real proof.",
    useCasesSub: "Test voice accuracy, practice fraud calls, and spot hidden fees.",
    kpiPair: [
      { value: "8 apps", label: "Payouts checked" },
      { value: "3 scams", label: "Live call drills" },
    ],
    useCases: [
      {
        title: "Before/after voice QA clips",
        desc: "Catches #204, HSN 1006 and GSTR-3B bugs across Hindi, Tamil, Bengali, Marathi and Odia.",
        overlayLabel: "eval_lab_qa",
      },
      {
        title: "Practice UPI & KYC scam calls",
        desc: "Interactive roleplay steps in the moment you slip up and estimates money saved.",
        overlayLabel: "scam_coach",
      },
      {
        title: "8-platform payout audit",
        desc: "Reads CSV uploads or webhooks from Swiggy, Zomato, Blinkit, Zepto, Amazon, Flipkart, Razorpay and PhonePe.",
        overlayLabel: "payout_audit",
      },
      {
        title: "One-click markdown report",
        desc: "Exports shareable QA notes cleanly with zero secrets or made-up scores.",
        overlayLabel: "report_export",
      },
    ],
    steps: [
      {
        id: "01",
        title: "Test",
        body: "Runs tricky invoice/tax prompts or puts you on a realistic fake scam call.",
        diagramLeft: "Prompt / Scam",
        diagramRight: "Live Audio",
        cardGrad: "linear-gradient(165deg, #3b171d 0%, #1d0c0f 55%, #0a0607 100%)",
      },
      {
        id: "02",
        title: "Flag",
        body: "Scores whether numbers came out right, or interrupts an unsafe reply during a fraud drill.",
        diagramLeft: "Checker",
        diagramRight: "Pass / Flag",
        cardGrad: "linear-gradient(165deg, #2f1a1d 0%, #170e10 58%, #090607 100%)",
      },
      {
        id: "03",
        title: "Export",
        body: "Downloads a clean markdown report while keeping local WAV test clips safely gitignored.",
        diagramLeft: "Your Notes",
        diagramRight: "Report + WAV",
        cardGrad: "linear-gradient(165deg, #2c2020 0%, #161010 58%, #090707 100%)",
      },
    ],
    grid4: [
      { title: "Real before/after clips.", text: "Fixes for #204, HSN 1006 and GSTR-3B verified by ear on actual WAVs." },
      { title: "Live fraud coach.", text: "Interrupts bad moves during UPI, KYC and digital-arrest call drills." },
      { title: "8-app payout sync.", text: "Checks Swiggy, Zomato, Blinkit, Zepto, Amazon, Flipkart, Razorpay & PhonePe." },
      { title: "Honest markdown export.", text: "Shares clean pass/fail findings with zero leaked keys or fluff." },
    ],
    specs: [
      { label: "Eval Scenarios", value: "GST, HSN, Multi-lang" },
      { label: "Scam Modes", value: "UPI, KYC, Arrest" },
      { label: "Payout Sync", value: "8-platform CSV/hook" },
      { label: "Report Export", value: "Markdown + WAV" },
    ],
    ctaLabel: "Open Beta Eval Lab",
    target: { tab: "sarvam", mode: "eval" },
  },
];

function MiniWaveIcon({ accent }: { accent: string }) {
  const heights = [40, 75, 50, 95, 60, 100, 70, 88, 45, 78, 52];
  return (
    <span className="inline-flex h-5 items-center gap-[3px]" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          style={{
            height: `${h}%`,
            backgroundColor: i % 3 === 0 ? accent : "rgba(255,255,255,0.88)",
            animationDelay: `${i * 0.08}s`,
          }}
          className="voice-eq-bar w-[2px] rounded-full"
        />
      ))}
    </span>
  );
}

interface FullPageShowcaseProps {
  model: ModelSpec;
  onSelectModel: (m: ModelSpec) => void;
  onClose: () => void;
  onLaunch: (m: ModelSpec) => void;
}

function ModelFullPage({ model, onSelectModel, onClose, onLaunch }: FullPageShowcaseProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const heroTrackRef = useRef<HTMLElement | null>(null);
  const [useCaseIdx, setUseCaseIdx] = useState(0);
  const [spotIdx, setSpotIdx] = useState(1);
  const [copiedCode, setCopiedCode] = useState(false);
  const [capsuleOpen, setCapsuleOpen] = useState(false);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("voicekhata:showcase-open", { detail: { open: true } }));
    return () => {
      window.dispatchEvent(new CustomEvent("voicekhata:showcase-open", { detail: { open: false } }));
    };
  }, []);

  useEffect(() => {
    setUseCaseIdx(0);
    setSpotIdx(1);
    setCopiedCode(false);
    setCapsuleOpen(false);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    const raf = requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    });
    return () => cancelAnimationFrame(raf);
  }, [model.id]);

  // GPU-accelerated scroll-expanding stadium capsule driven by overlay container
  const { scrollYProgress: heroScroll } = useScroll({
    container: scrollRef,
    target: heroTrackRef,
    offset: ["start start", "end end"],
  });
  const capsuleClip = useTransform(
    heroScroll,
    [0, 0.52],
    ["inset(47% 28% 2% 28% round 220px)", "inset(0% 0% 0% 0% round 24px)"]
  );
  const orbScale = useTransform(heroScroll, [0, 0.52], [0.88, 1.18]);
  const orbX = useTransform(heroScroll, [0.1, 0.52], ["0vw", "16vw"]);
  const orbY = useTransform(heroScroll, [0, 0.52], ["19vh", "0vh"]);
  const titleOpacity = useTransform(heroScroll, [0, 0.26], [1, 0]);
  const titleY = useTransform(heroScroll, [0, 0.3], [0, -36]);
  useMotionValueEvent(heroScroll, "change", (v) => {
    const next = v >= 0.38;
    setCapsuleOpen((prev) => (prev === next ? prev : next));
  });

  const activeUseCase = model.useCases[useCaseIdx] || model.useCases[0];
  const currentIndex = SARVAM_MODELS.findIndex((m) => m.id === model.id);
  const nextModel = SARVAM_MODELS[(currentIndex + 1) % SARVAM_MODELS.length];

  return (
    <motion.div
      ref={scrollRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${model.label} full page showcase`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[80] overflow-y-auto overflow-x-hidden bg-[#050507] text-[#f5f2eb] [contain:layout_style]"
    >
      {/* Floating dual-cluster pill header matching Flamapp flagship rhythm */}
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#050507]/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="ghost-pill inline-flex shrink-0 items-center gap-1.5 bg-white/[0.03] px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-zinc-200 hover:text-white"
          >
            <ArrowLeft className="h-3 w-3 text-[#d6c3a5]" aria-hidden="true" />
            <span className="hidden sm:inline">Back to Studio</span>
            <span className="sm:hidden">Back</span>
          </button>

          <nav
            aria-label="Switch model page"
            className="flex items-center gap-1 overflow-x-auto px-1"
          >
            {SARVAM_MODELS.map((m) => {
              const active = m.id === model.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectModel(m)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] tracking-[0.12em] transition ${
                    active
                      ? "border-[#d6c3a5]/65 bg-[#d6c3a5]/14 text-[#f4ead8]"
                      : "border-transparent text-zinc-400 hover:border-white/15 hover:text-white"
                  }`}
                >
                  <Orb3D variant={m.orb} size={13} speed={0.65} interactive={false} />
                  <span>{m.label}</span>
                  <span className="font-serif text-[11px] opacity-75">{m.numeral}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => onLaunch(model)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#d6c3a5] px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#050507] transition hover:bg-[#e5d5bc]"
          >
            <span className="hidden md:inline">{model.ctaLabel}</span>
            <span className="md:hidden">Live</span>
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* 1. Volumetric Beam Hero + Scroll-Expanding Stadium Capsule */}
      <section ref={heroTrackRef} className="relative h-[165vh] w-full">
        <div className="sticky top-[54px] flex h-[calc(100vh-54px)] w-full flex-col overflow-hidden px-3 pb-4 pt-3 sm:px-6 sm:pb-6">
          <div
            className="relative flex flex-1 flex-col items-center justify-start overflow-hidden rounded-3xl border border-white/[0.08] pt-10 sm:pt-14"
            style={{ background: model.beamCss }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(122deg, transparent 36%, rgba(255,255,255,0.06) 52%, transparent 68%)",
              }}
            />

            <motion.div
              style={{ opacity: titleOpacity, y: titleY }}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex flex-col items-center px-4 text-center"
            >
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.22em] backdrop-blur-md">
                <span style={{ color: model.accentHex }}>{model.subtitle.split(":")[0]}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[8px] ${
                    model.badge === "BETA"
                      ? "border border-[#d6c3a5]/45 bg-[#d6c3a5]/15 text-[#f4ead8]"
                      : "border border-emerald-400/35 bg-emerald-400/15 text-emerald-300"
                  }`}
                >
                  {model.badge}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7">
                <Orb3D variant={model.orb} size={96} speed={0.85} />
                <h1 className="bg-gradient-to-r from-white via-[#f5f2eb] to-[#d6c3a5] bg-clip-text font-serif text-[clamp(3.1rem,8.4vw,6.9rem)] font-light leading-[0.95] tracking-tight text-transparent">
                  {model.label} <span className="opacity-65">{model.numeral}</span>
                </h1>
              </div>

              <p className="mt-3 max-w-2xl text-sm font-light text-zinc-200/85 sm:text-base">
                {model.tagline}
              </p>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.28em] text-zinc-300/60">
                Scroll to explore ↓
              </p>
            </motion.div>

            {/* Protruding Scroll-Expanding Stadium Capsule */}
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <motion.div
                className="relative flex h-full w-full items-center justify-center overflow-hidden border border-white/[0.1] shadow-2xl"
                style={{
                  backgroundImage: "radial-gradient(rgba(214,195,165,0.11) 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                  backgroundColor: "#08080b",
                  clipPath: capsuleClip,
                  WebkitClipPath: capsuleClip,
                }}
              >
                <div
                  className={`absolute left-6 top-1/2 z-20 max-w-md -translate-y-1/2 pr-6 transition-all duration-300 sm:left-12 ${
                    capsuleOpen
                      ? "pointer-events-auto translate-x-0 opacity-100"
                      : "pointer-events-none -translate-x-5 opacity-0"
                  }`}
                >
                  <span
                    className="font-mono text-[10px] uppercase tracking-[0.24em]"
                    style={{ color: model.accentHex }}
                  >
                    Verified Numbers
                  </span>
                  <h2 className="mt-2 bg-gradient-to-r from-white to-[#d6c3a5] bg-clip-text font-serif text-3xl font-light text-transparent sm:text-5xl">
                    {model.pillWordA} {model.pillWordB}
                  </h2>
                  <p className="mt-3 hidden text-sm font-light leading-relaxed text-zinc-300/80 sm:block">
                    {model.aboutLeft}
                  </p>
                  {/* Flamapp minimal hairline-separated KPI pair */}
                  <div className="mt-6 flex items-center gap-6">
                    <div>
                      <div className="font-mono text-xl font-light text-[#f4ead8]">
                        {model.kpiPair[0].value}
                      </div>
                      <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                        {model.kpiPair[0].label}
                      </div>
                    </div>
                    <div className="h-9 w-px bg-white/15" aria-hidden="true" />
                    <div>
                      <div className="font-mono text-xl font-light text-[#f4ead8]">
                        {model.kpiPair[1].value}
                      </div>
                      <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                        {model.kpiPair[1].label}
                      </div>
                    </div>
                  </div>
                </div>

                <motion.div
                  style={{ scale: orbScale, x: orbX, y: orbY }}
                  className="pointer-events-auto relative flex items-center justify-center"
                >
                  <div className="absolute h-[196px] w-[196px] rounded-full border border-white/[0.09]" />
                  <div className="absolute h-[236px] w-[236px] rounded-full border border-dashed border-white/[0.06]" />
                  <Orb3D variant={model.orb} size={146} speed={1.05} shadow />
                </motion.div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Flamapp Signature "OUR FAMILY OF MODELS" — 5 Borderless Glass Cards on Diagonal Champagne Streaks */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mb-10 text-center">
          <div className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#d6c3a5]/85">
            Our Family of Models
          </div>
          <h2 className="mt-3 bg-gradient-to-r from-white via-[#f5f2eb] to-[#d6c3a5] bg-clip-text font-serif text-[clamp(2.3rem,4.6vw,3.8rem)] font-light tracking-tight text-transparent">
            Five engines. One voice stack.
          </h2>
        </div>

        <div
          style={{ backgroundImage: model.streakBg }}
          className="overflow-hidden rounded-3xl p-4 sm:p-6"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SARVAM_MODELS.map((m) => {
              const isCurrent = m.id === model.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectModel(m)}
                  className={`group flex min-h-[218px] flex-col justify-between rounded-2xl p-5 text-left transition duration-300 ${
                    isCurrent
                      ? "bg-[#050507]/78 ring-1 ring-[#d6c3a5]/55"
                      : "bg-[#050507]/58 ring-1 ring-white/[0.06] hover:bg-[#050507]/72 hover:ring-white/20"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Orb3D variant={m.orb} size={42} speed={0.75} interactive={false} />
                    <ArrowUpRight
                      className={`h-4 w-4 transition ${
                        isCurrent
                          ? "text-[#d6c3a5]"
                          : "text-zinc-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white"
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-8">
                    <div className="flex items-center gap-2">
                      <span className="text-[17px] font-normal tracking-tight text-white">
                        {m.label}{" "}
                        <span className="font-serif font-light text-[#d6c3a5]/85">{m.numeral}</span>
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-3 text-[12px] font-light leading-relaxed text-zinc-300/72">
                      {m.cardBlurb}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Flamapp Finesse-Style 3-Step Tall Portrait Orb Medallion Cards */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="mb-10 text-center bg-gradient-to-r from-white via-[#f5f2eb] to-[#d6c3a5] bg-clip-text font-serif text-[clamp(2.3rem,4.6vw,3.8rem)] font-light tracking-tight text-transparent">
          {model.stepsHeading}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {model.steps.map((s) => (
            <div
              key={s.id}
              style={{ background: s.cardGrad }}
              className="group flex min-h-[340px] flex-col justify-between rounded-3xl border border-white/[0.08] p-7 transition duration-300 hover:-translate-y-1 hover:border-[#d6c3a5]/30"
            >
              <div className="flex items-start justify-between">
                <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-white/20 bg-white/[0.06] backdrop-blur-md">
                  <Orb3D variant={model.orb} size={52} speed={0.85} interactive={false} />
                </div>
                <span className="font-mono text-[11px] tracking-[0.2em] text-white/40">
                  {s.id}
                </span>
              </div>
              <div className="mt-16">
                <h3 className="font-serif text-3xl font-light tracking-tight text-white">
                  {s.title}
                </h3>
                <p className="mt-2.5 text-[13px] font-light leading-relaxed text-zinc-300/78">
                  {s.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Flamapp Signature Split Hairline Progress-Bar Use-Case Accordion */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid grid-cols-1 gap-8 rounded-3xl border border-white/[0.09] bg-[#09090d]/90 p-6 sm:p-10 lg:grid-cols-[1.05fr_1fr] lg:items-stretch">
          <div className="flex flex-col justify-center">
            <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-light leading-tight tracking-tight text-white">
              {model.useCasesHeading}{" "}
              <span className="text-[#d6c3a5]">{model.useCasesAccent}</span>
            </h2>
            <p className="mt-2.5 text-sm font-light text-zinc-400">{model.useCasesSub}</p>

            <div className="mt-8">
              {model.useCases.map((uc, idx) => {
                const active = idx === useCaseIdx;
                return (
                  <button
                    key={uc.title}
                    type="button"
                    onClick={() => setUseCaseIdx(idx)}
                    className="relative block w-full py-4 text-left"
                  >
                    {/* Hairline top rule with active champagne sweep */}
                    <span className="absolute inset-x-0 top-0 h-px bg-white/[0.12]" />
                    {active && (
                      <motion.span
                        layoutId={`vk-uc-rule-${model.id}`}
                        transition={{ type: "spring", stiffness: 280, damping: 32 }}
                        className="absolute left-0 top-0 h-[1.5px] w-3/4 bg-gradient-to-r from-white via-[#f4ead8] to-[#d6c3a5]"
                      />
                    )}
                    <div
                      className={`text-[15px] font-normal transition ${
                        active ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                      }`}
                    >
                      {uc.title}
                    </div>
                    <AnimatePresence initial={false}>
                      {active && (
                        <motion.p
                          initial={{ opacity: 0, height: 0, marginTop: 0 }}
                          animate={{ opacity: 1, height: "auto", marginTop: 6 }}
                          exit={{ opacity: 0, height: 0, marginTop: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden text-[13px] font-light leading-relaxed text-zinc-300/78"
                        >
                          {uc.desc}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right atmospheric glass stage with floating [waveform] voice_id overlay */}
          <div
            style={{ background: model.beamCss }}
            className="relative flex min-h-[380px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 p-6"
          >
            <Orb3D variant={model.orb} size={150} speed={0.95} shadow />
            <motion.div
              key={activeUseCase.overlayLabel}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="mt-8 inline-flex items-center gap-3.5 rounded-2xl border border-white/20 bg-black/45 px-5 py-3 backdrop-blur-xl"
            >
              <MiniWaveIcon accent={model.accentHex} />
              <span className="font-mono text-xs tracking-[0.06em] text-white">
                {activeUseCase.overlayLabel}
              </span>
            </motion.div>
            <div className="mt-5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-300/70">
              <span>{activeUseCase.title}</span>
            </div>
            <button
              type="button"
              onClick={() => onLaunch(model)}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#d6c3a5] px-5 py-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[#050507] transition hover:bg-[#e5d5bc]"
            >
              <span>{model.ctaLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 5. Flamapp 3x2 Borderless Glass Language & Platform Matrix */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <div className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#d6c3a5]/85">
            Coverage Across Bharat
          </div>
          <h2 className="mt-3 bg-gradient-to-r from-white via-[#f5f2eb] to-[#d6c3a5] bg-clip-text font-serif text-[clamp(2.2rem,4.4vw,3.5rem)] font-light tracking-tight text-transparent">
            Built for every script &amp; business stack
          </h2>
        </div>

        <div style={{ backgroundImage: model.streakBg }} className="rounded-3xl p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LANGUAGE_MATRIX.map((cell) => (
              <div
                key={cell.region}
                className="rounded-2xl bg-[#050507]/68 p-5 ring-1 ring-white/[0.07]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-normal text-white">{cell.region}</span>
                  <span className="font-mono text-[11px] text-[#d6c3a5]/80">{cell.count}</span>
                </div>
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {cell.chips.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-md bg-white/[0.08] px-2.5 py-1 text-[11px] font-light text-zinc-200 ring-1 ring-white/[0.06]"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. 2-into-1 Bezier Architecture Node Card (Dot Grid Canvas) */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <h2 className="bg-gradient-to-r from-white via-[#f5f2eb] to-[#d6c3a5] bg-clip-text font-serif text-[clamp(2.2rem,4.4vw,3.5rem)] font-light tracking-tight text-transparent">
            Prompt-powered flow
          </h2>
        </div>

        <div
          style={DOT_MATRIX_BG}
          className="grid grid-cols-1 items-center gap-8 rounded-3xl border border-white/[0.1] p-7 sm:p-12 lg:grid-cols-[240px_1fr_280px]"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-black/50 p-5 text-center">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                {model.inputA} •
              </span>
              <div className="mt-3">
                <Orb3D variant={model.orb} size={62} speed={0.6} interactive={false} />
              </div>
            </div>
            <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-black/50 p-5 text-center">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                {model.inputB} •
              </span>
              <div className="mt-3">
                <Orb3D variant="pearl" size={62} speed={0.5} interactive={false} />
              </div>
            </div>
          </div>

          <svg
            viewBox="0 0 260 220"
            preserveAspectRatio="none"
            className="hidden h-56 w-full lg:block"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`vkArchSilver-${model.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.14)" />
              </linearGradient>
              <linearGradient id={`vkArchGold-${model.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={model.accentHex} stopOpacity="0.85" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.14)" />
              </linearGradient>
            </defs>
            <path
              d="M 0 55 C 120 55, 130 110, 260 110"
              fill="none"
              stroke={`url(#vkArchSilver-${model.id})`}
              strokeWidth="1.4"
            />
            <path
              d="M 0 165 C 120 165, 130 110, 260 110"
              fill="none"
              stroke={`url(#vkArchGold-${model.id})`}
              strokeWidth="1.4"
            />
          </svg>

          <div className="flex flex-col items-center text-center">
            <Orb3D variant={model.orb} size={172} speed={1.0} shadow />
            <div className="mt-5 font-serif text-3xl font-light leading-none tracking-tight text-white">
              {model.outputTop}
            </div>
            <div className="mt-1 font-serif text-2xl font-light leading-none tracking-tight text-white/45">
              {model.outputBottom}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Flamapp Interactive 3-Card Distribution Spotlight */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <div className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#d6c3a5]/85">
            Ship Everywhere
          </div>
          <h2 className="mt-3 bg-gradient-to-r from-white via-[#f5f2eb] to-[#d6c3a5] bg-clip-text font-serif text-[clamp(2.2rem,4.4vw,3.6rem)] font-light tracking-tight text-transparent">
            Embed, share, or speak live in one tap
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[
            {
              key: "api",
              title: "One-Line API Integration",
              desc: "Drop our REST endpoint into any app, WhatsApp bot, or dashboard with automatic fallback.",
              icon: Code2,
              visual: (
                <div className="relative h-full w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0d0c0e] p-4 font-mono text-[11px] leading-relaxed text-zinc-300">
                  <div className="mb-3 flex items-center justify-between border-b border-white/[0.08] pb-2 text-[9px] uppercase tracking-[0.18em] text-zinc-500">
                    <span>POST /api/tts</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void navigator.clipboard?.writeText(
                          `curl -X POST $API_URL/api/tts -d '{"text":"Namaste","persona_id":"Riya"}'`
                        );
                        setCopiedCode(true);
                        window.setTimeout(() => setCopiedCode(false), 1600);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2 py-0.5 text-zinc-200 hover:border-[#d6c3a5]/50"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-2.5 w-2.5 text-emerald-300" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-2.5 w-2.5 text-[#d6c3a5]" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="text-[#d6c3a5]">{"{"}</div>
                  <div className="pl-3">
                    <span className="text-zinc-400">&quot;text&quot;</span>: &quot;Namaste! Invoice #204&quot;,
                  </div>
                  <div className="pl-3">
                    <span className="text-zinc-400">&quot;language&quot;</span>: &quot;hi-IN&quot;,
                  </div>
                  <div className="pl-3">
                    <span className="text-zinc-400">&quot;sample_rate&quot;</span>: 24000
                  </div>
                  <div className="text-[#d6c3a5]">{"}"}</div>
                </div>
              ),
            },
            {
              key: "link",
              title: "Access via Shareable Modes",
              desc: "Deep-link straight into Voice Studio, Bharat Bridge, Scam Shield, or Beta Eval Lab.",
              icon: Link2,
              visual: (
                <div
                  className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 p-5"
                  style={{
                    background: model.shareBg,
                  }}
                >
                  <div className="flex w-full max-w-[300px] items-center gap-2.5 rounded-full border border-white/55 bg-black/35 px-4 py-3 text-white shadow-xl backdrop-blur-xl">
                    <Link2 className="h-4 w-4 shrink-0 text-[#f4ead8]" aria-hidden="true" />
                    <span className="truncate font-mono text-[11px] tracking-wide">
                      voicekhata.app/?mode={model.target.mode || "studio"}
                    </span>
                  </div>
                </div>
              ),
            },
            {
              key: "stage",
              title: "Live 3D Avatar Stage",
              desc: "Lip-synced 3D personas with gesture cues, waveform playback & instant Indian voices.",
              icon: Sparkles,
              visual: (
                <div
                  style={{ background: model.beamCss }}
                  className="relative flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-white/10 p-4"
                >
                  <Orb3D variant={model.orb} size={64} speed={0.95} interactive={false} shadow />
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/45 px-3.5 py-1.5 backdrop-blur-md">
                    <MiniWaveIcon accent={model.accentHex} />
                    <span className="font-mono text-[10px] text-[#f4ead8]">
                      {model.label} · {model.badge}
                    </span>
                  </div>
                </div>
              ),
            },
          ].map((card, i) => {
            const active = i === spotIdx;
            return (
              <div
                key={card.key}
                role="button"
                tabIndex={0}
                onMouseEnter={() => setSpotIdx(i)}
                onFocus={() => setSpotIdx(i)}
                onClick={() => setSpotIdx(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setSpotIdx(i);
                }}
                style={DOT_MATRIX_BG}
                className={`group relative flex min-h-[340px] cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border p-6 text-left transition duration-300 ${
                  active
                    ? "border-[#d6c3a5]/45 opacity-100 shadow-[0_24px_80px_-24px_rgba(214,195,165,0.28)]"
                    : "border-white/[0.08] opacity-45 hover:opacity-80"
                }`}
              >
                {active && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "radial-gradient(circle at 12% 10%, rgba(214,195,165,0.16) 0%, transparent 48%)",
                    }}
                  />
                )}
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-2xl font-light tracking-tight text-white sm:text-[27px]">
                      {card.title}
                    </h3>
                    <card.icon
                      className={`h-4 w-4 shrink-0 transition ${
                        active ? "text-[#d6c3a5]" : "text-zinc-500"
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2.5 text-[13px] font-light leading-relaxed text-zinc-400">
                    {card.desc}
                  </p>
                </div>
                <div className="relative z-10 mt-6 h-[156px] w-full">{card.visual}</div>
              </div>
            );
          })}
        </div>

        {/* Clean compact verified specs + proof strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {model.specs.map((sp) => (
            <div
              key={sp.label}
              className="rounded-2xl border border-white/[0.08] bg-white/[0.025] px-5 py-3.5"
            >
              <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-zinc-500">
                {sp.label}
              </div>
              <div className="mt-1 font-mono text-sm text-[#f4ead8]">{sp.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Flamapp Signature Full-Bleed Dusk Dunes Hero CTA + Floating Rounded-Top Glass Footer */}
      <footer className="relative mt-16 px-3 pb-4 sm:px-6 sm:pb-6">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] border border-white/[0.1] bg-[#16100f]">
          {/* Atmospheric dusk sky & layered desert dunes horizon (zero external image bloat) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: model.dunesSky,
            }}
          />
          <svg
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[68%] w-full"
          >
            <defs>
              <linearGradient id={`duneFar-${model.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={model.duneColors[0]} stopOpacity="0.88" />
                <stop offset="100%" stopColor="#0f0a0b" stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id={`duneMid-${model.id}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={model.duneColors[1]} stopOpacity="0.52" />
                <stop offset="45%" stopColor={model.duneColors[2]} stopOpacity="0.96" />
                <stop offset="100%" stopColor="#070607" stopOpacity="1" />
              </linearGradient>
              <linearGradient id={`duneNear-${model.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={model.duneColors[2]} stopOpacity="0.98" />
                <stop offset="100%" stopColor="#050507" stopOpacity="1" />
              </linearGradient>
            </defs>
            <path
              d="M0,180 C240,120 420,210 680,155 C940,100 1180,175 1440,120 L1440,420 L0,420 Z"
              fill={`url(#duneFar-${model.id})`}
            />
            <path
              d="M0,245 C310,165 560,295 860,210 C1120,138 1290,235 1440,200 L1440,420 L0,420 Z"
              fill={`url(#duneMid-${model.id})`}
            />
            <path
              d="M0,310 C290,250 610,360 980,295 C1210,255 1350,305 1440,285 L1440,420 L0,420 Z"
              fill={`url(#duneNear-${model.id})`}
            />
          </svg>

          {/* Centered Big CTA over dunes */}
          <div className="relative z-10 px-6 pb-20 pt-20 text-center sm:px-10 sm:pb-24 sm:pt-24">
            <h2 className="bg-gradient-to-b from-white via-[#f5f2eb] to-[#d6c3a5]/85 bg-clip-text font-serif text-[clamp(3rem,7.2vw,5.8rem)] font-light leading-[0.98] tracking-tight text-transparent">
              Experience {model.label} {model.numeral}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm font-light text-[#f4ead8]/75 sm:text-base">
              {model.tagline}
            </p>

            {/* Sleek centered frosted pill launcher (Flamapp Get Demo pattern) */}
            <div className="mx-auto mt-8 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-white/25 bg-black/35 p-1.5 pl-5 shadow-2xl backdrop-blur-xl">
              <span className="inline-flex items-center gap-2 pr-2 font-mono text-[11px] text-[#f4ead8]">
                <Orb3D variant={model.orb} size={18} speed={0.8} interactive={false} />
                <span>{model.subtitle.split(":")[0]}</span>
              </span>
              <button
                type="button"
                onClick={() => onLaunch(model)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#d6c3a5] px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#050507] transition hover:bg-[#e5d5bc]"
              >
                <span>{model.ctaLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Floating Rounded-Top Glass Footer resting directly on top of dusk dunes */}
          <div className="relative z-10 mx-3 sm:mx-6">
            <div className="rounded-t-[26px] border-x border-t border-white/[0.18] bg-[#0b0808]/84 px-6 pb-7 pt-9 backdrop-blur-md sm:px-10 sm:pt-11">
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
                <div>
                  <div className="bg-gradient-to-r from-white via-[#f5f2eb] to-[#d6c3a5] bg-clip-text font-serif text-3xl font-light leading-tight text-transparent sm:text-4xl">
                    Voice OS
                    <br />
                    for Bharat
                  </div>
                  <p className="mt-3 max-w-xs text-xs font-light leading-relaxed text-zinc-200/80">
                    Indian voices, live web answers, instant translation, and 3D avatars built on
                    Sarvam AI.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectModel(nextModel)}
                    className="group mt-5 inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.04] py-1.5 pl-2 pr-3.5 text-[11px] text-zinc-200 transition hover:border-[#d6c3a5]/50 hover:text-white"
                  >
                    <Orb3D variant={nextModel.orb} size={18} speed={0.8} interactive={false} />
                    <span>
                      Next: {nextModel.label} {nextModel.numeral}
                    </span>
                    <ArrowRight className="h-3 w-3 text-[#d6c3a5] transition group-hover:translate-x-0.5" aria-hidden="true" />
                  </button>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#f4ead8]/70">
                    Models
                  </div>
                  <ul className="mt-4 space-y-2.5 text-xs font-light text-zinc-300">
                    {SARVAM_MODELS.map((m) => (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => onSelectModel(m)}
                          className={`inline-flex items-center gap-2 transition hover:text-white ${
                            m.id === model.id ? "text-[#d6c3a5]" : ""
                          }`}
                        >
                          <span>
                            {m.label} {m.numeral}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#f4ead8]/70">
                    Live Suite
                  </div>
                  <ul className="mt-4 space-y-2.5 text-xs font-light text-zinc-300">
                    {(
                      [
                        { label: "Voice Studio", mode: "studio" },
                        { label: "Bharat Bridge", mode: "translate" },
                        { label: "Payout Sync", mode: "payouts" },
                        { label: "Scam Shield", mode: "scam" },
                        { label: "Beta Eval Lab", mode: "eval" },
                      ] as const
                    ).map((item) => (
                      <li key={item.mode}>
                        <button
                          type="button"
                          onClick={() => {
                            onLaunch({
                              ...model,
                              target: { tab: "sarvam", mode: item.mode },
                            });
                          }}
                          className="transition hover:text-white"
                        >
                          {item.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#f4ead8]/70">
                    Architecture
                  </div>
                  <ul className="mt-4 space-y-2.5 text-xs font-light text-zinc-200/85">
                    <li>3D Avatar Stage</li>
                    <li>Sarvam AI Stack</li>
                    <li>Bounded LRU Caches</li>
                    <li>SQLite WAL Ledger</li>
                    <li>
                      <button
                        type="button"
                        onClick={onClose}
                        className="text-[#d6c3a5] transition hover:text-white"
                      >
                        ← Return to Studio
                      </button>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-5">
                <div className="flex items-center gap-4">
                  {SOCIAL_LINKS.map((s) =>
                    s.href ? (
                      <a
                        key={s.id}
                        href={s.href}
                        target={s.href.startsWith("mailto:") ? undefined : "_blank"}
                        rel={s.href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
                        aria-label={s.label}
                        title={s.label}
                        className="text-zinc-200/85 transition hover:scale-110 hover:text-white"
                      >
                        <SocialIcon id={s.id} />
                      </a>
                    ) : (
                      <span
                        key={s.id}
                        aria-label={`${s.label} (link pending)`}
                        title={`${s.label} (link pending)`}
                        className="cursor-default text-zinc-400/70 transition hover:text-zinc-200"
                      >
                        <SocialIcon id={s.id} />
                      </span>
                    )
                  )}
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                  © 2026 VOICEKHATA · Sarvam AI Hackathon
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </motion.div>
  );
}

interface ModelsShowcaseProps {
  onOpenModelTarget?: (target: ModelTarget) => void;
}

export function ModelsShowcase({ onOpenModelTarget }: ModelsShowcaseProps) {
  const [open, setOpen] = useState(false);
  const [activeModel, setActiveModel] = useState<ModelSpec | null>(null);
  const [mounted, setMounted] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const openedByHoverAtRef = useRef<number>(0);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setActiveModel(null);
      }
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const openHover = () => {
    if (activeModel) return;
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setOpen((prev) => {
      if (!prev) openedByHoverAtRef.current = Date.now();
      return true;
    });
  };

  const scheduleClose = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 180);
  };

  const toggleClick = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setOpen((prev) => {
      if (prev && Date.now() - openedByHoverAtRef.current < 400) return true;
      return !prev;
    });
  };

  const handleLaunch = (model: ModelSpec) => {
    setActiveModel(null);
    setOpen(false);
    onOpenModelTarget?.(model.target);
  };

  return (
    <>
      <div
        ref={wrapRef}
        className="relative"
        onMouseEnter={openHover}
        onMouseLeave={scheduleClose}
      >
        <button
          type="button"
          onClick={toggleClick}
          aria-expanded={open}
          aria-haspopup="menu"
          className={`ghost-pill inline-flex items-center gap-1.5 bg-black/45 px-2.5 py-1 text-[10px] font-light uppercase tracking-[0.16em] backdrop-blur-xl sm:px-3 sm:py-1.5 sm:tracking-[0.2em] ${
            open ? "border-[#d6c3a5]/60 text-[#f4ead8]" : ""
          }`}
        >
          <Orb3D variant="pearl" size={14} speed={0.85} interactive={false} />
          <span>Models</span>
          <ChevronDown
            className={`h-3 w-3 text-[#d6c3a5] transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              role="menu"
              aria-label="Sarvam VoiceKhata Models"
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="atelier-glass-strong absolute left-0 top-full z-40 mt-2 w-[min(90vw,312px)] overflow-hidden rounded-2xl border border-white/15 p-1.5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] px-3 py-2">
                <span className="text-[9px] uppercase tracking-[0.24em] text-[#d6c3a5]">
                  Model Stack
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[9px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  LIVE
                </span>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {SARVAM_MODELS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      setActiveModel(m);
                    }}
                    className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-white/[0.06]"
                  >
                    <Orb3D variant={m.orb} size={28} speed={0.75} interactive={false} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium tracking-wide text-white">
                          {m.label}{" "}
                          <span className="font-serif font-light text-[#d6c3a5]/85">{m.numeral}</span>
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[8px] tracking-[0.14em] ${
                            m.badge === "BETA"
                              ? "border border-[#d6c3a5]/35 bg-[#d6c3a5]/10 text-[#f4ead8]"
                              : "border border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
                          }`}
                        >
                          {m.badge}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] font-light text-zinc-400">
                        {m.tagline}
                      </p>
                    </div>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-zinc-500 transition group-hover:translate-x-0.5 group-hover:text-[#d6c3a5]"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {activeModel && (
              <ModelFullPage
                model={activeModel}
                onSelectModel={(m) => setActiveModel(m)}
                onClose={() => {
                  setActiveModel(null);
                  setOpen(false);
                }}
                onLaunch={handleLaunch}
              />
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
