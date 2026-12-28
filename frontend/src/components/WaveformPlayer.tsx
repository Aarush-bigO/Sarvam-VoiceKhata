"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Pause, Play } from "lucide-react";

interface WaveformPlayerProps {
  blob: Blob;
  filename?: string;
  label?: string;
  durationHint?: number;
}

const BAR_COUNT = 52;

/** Lightweight, zero-dependency clickable Canvas waveform player (inspired by elevenlabs/ui & wavesurfer). */
export function WaveformPlayer({
  blob,
  filename = "voicekhata-studio.wav",
  label,
  durationHint = 0,
}: WaveformPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const [peaks, setPeaks] = useState<number[]>(() =>
    Array.from({ length: BAR_COUNT }, (_, i) => 0.25 + 0.45 * Math.abs(Math.sin(i * 0.42)))
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationHint);
  const [playbackRate, setPlaybackRate] = useState<0.85 | 1 | 1.25>(1);

  // Decode actual WAV peaks for an authentic visual waveform
  useEffect(() => {
    let cancelled = false;
    const url = URL.createObjectURL(blob);
    urlRef.current = url;
    const audio = new Audio(url);
    audio.playbackRate = playbackRate;
    audioRef.current = audio;

    const onLoaded = () => {
      if (!cancelled && Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onTime = () => {
      if (!cancelled) setCurrentTime(audio.currentTime);
    };
    const onEnded = () => {
      if (!cancelled) {
        setIsPlaying(false);
        setCurrentTime(0);
      }
    };
    audio.addEventListener("loadedmetadata", onLoaded);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnded);

    void (async () => {
      try {
        const ab = await blob.arrayBuffer();
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(ab.slice(0));
        const ch = decoded.getChannelData(0);
        const step = Math.max(1, Math.floor(ch.length / BAR_COUNT));
        const next: number[] = [];
        let maxPeak = 0.01;
        for (let i = 0; i < BAR_COUNT; i++) {
          let sum = 0;
          const start = i * step;
          const end = Math.min(ch.length, start + step);
          for (let j = start; j < end; j++) {
            const v = Math.abs(ch[j]);
            if (v > sum) sum = v;
          }
          if (sum > maxPeak) maxPeak = sum;
          next.push(sum);
        }
        if (!cancelled) {
          setPeaks(next.map((p) => Math.max(0.14, p / maxPeak)));
          if (decoded.duration > 0) setDuration(decoded.duration);
        }
        void ctx.close().catch(() => undefined);
      } catch {
        // Keep graceful fallback bars if decoding isn't available
      }
    })();

    return () => {
      cancelled = true;
      audio.pause();
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnded);
      URL.revokeObjectURL(url);
      audioRef.current = null;
      urlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  // Draw crisp champagne-gold progress bars onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || 260;
    const height = 44;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const barGap = 3;
    const barWidth = Math.max(2, (width - barGap * (BAR_COUNT - 1)) / BAR_COUNT);

    peaks.forEach((p, idx) => {
      const x = idx * (barWidth + barGap);
      const h = Math.max(5, p * (height - 8));
      const y = (height - h) / 2;
      const ratio = idx / BAR_COUNT;
      ctx.fillStyle = ratio <= progress ? "#d6c3a5" : "rgba(255,255,255,0.22)";
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x, y, barWidth, h, 2);
      } else {
        ctx.rect(x, y, barWidth, h);
      }
      ctx.fill();
    });
  }, [peaks, currentTime, duration]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      void audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  };

  const handleScrub = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const audio = audioRef.current;
    const canvas = canvasRef.current;
    if (!audio || !canvas || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = frac * duration;
    setCurrentTime(audio.currentTime);
  };

  const handleDownload = () => {
    if (!urlRef.current) return;
    const a = document.createElement("a");
    a.href = urlRef.current;
    a.download = filename;
    a.click();
  };

  const fmt = (sec: number) => {
    const s = Math.max(0, Math.round(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  return (
    <div className="atelier-glass space-y-2 rounded-2xl p-3.5">
      {label && (
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-zinc-400">
          <span className="truncate text-[#d6c3a5]">{label}</span>
          <span className="font-mono tabular-nums text-zinc-300">
            {fmt(currentTime)} / {fmt(duration)}
          </span>
        </div>
      )}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause audio" : "Play audio"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d6c3a5]/60 bg-[#d6c3a5] text-black transition hover:bg-[#f4ead8]"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />}
        </button>

        <canvas
          ref={canvasRef}
          onClick={handleScrub}
          aria-label="Audio waveform scrubber"
          className="h-11 min-w-0 flex-1 cursor-pointer"
        />

        <button
          type="button"
          onClick={() => setPlaybackRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 0.85 : 1))}
          aria-label="Toggle playback speed"
          className="shrink-0 rounded-full border border-white/15 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-zinc-300 hover:border-[#d6c3a5]/60 hover:text-white"
        >
          {playbackRate}x
        </button>

        <button
          type="button"
          onClick={handleDownload}
          aria-label="Download WAV audio"
          title="Download .WAV"
          className="shrink-0 rounded-full border border-white/15 bg-white/[0.04] p-2 text-zinc-300 hover:border-[#d6c3a5]/60 hover:text-[#f4ead8]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
