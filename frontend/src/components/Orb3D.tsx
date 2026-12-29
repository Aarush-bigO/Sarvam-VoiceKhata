"use client";

import React, { useEffect, useRef } from "react";

export type OrbVariant = "pearl" | "eclipse" | "iris" | "sage" | "crimson";

interface Palette {
  base: [number, number, number];
  mid: [number, number, number];
  hi: [number, number, number];
  rim: [number, number, number];
  sss: [number, number, number];
  glow: string;
}

const PALETTES: Record<OrbVariant, Palette> = {
  pearl: {
    base: [24, 19, 17],
    mid: [148, 128, 116],
    hi: [252, 246, 236],
    rim: [255, 228, 204],
    sss: [232, 168, 124],
    glow: "rgba(248, 228, 206, 0.42)",
  },
  eclipse: {
    base: [12, 10, 12],
    mid: [110, 82, 68],
    hi: [246, 188, 148],
    rim: [255, 214, 180],
    sss: [220, 118, 66],
    glow: "rgba(232, 162, 122, 0.44)",
  },
  iris: {
    base: [16, 26, 30],
    mid: [108, 144, 148],
    hi: [240, 218, 174],
    rim: [216, 240, 236],
    sss: [134, 182, 168],
    glow: "rgba(182, 216, 214, 0.4)",
  },
  sage: {
    base: [14, 24, 20],
    mid: [120, 162, 146],
    hi: [242, 250, 244],
    rim: [204, 236, 220],
    sss: [122, 192, 158],
    glow: "rgba(188, 218, 204, 0.4)",
  },
  crimson: {
    base: [18, 7, 10],
    mid: [148, 52, 54],
    hi: [252, 198, 182],
    rim: [248, 114, 118],
    sss: [232, 68, 72],
    glow: "rgba(244, 63, 94, 0.42)",
  },
};

/** Precomputed sphere geometry LUT (eliminates per-frame sqrt/atan2/asin/pow inside hot loop). */
interface SphereLUT {
  res: number;
  count: number;
  indices: Int32Array;
  gnx: Float32Array;
  gny: Float32Array;
  gnz: Float32Array;
  lonBase: Float32Array;
  lat: Float32Array;
  fresnel: Float32Array;
  edgeAO: Float32Array;
  alpha: Uint8Array;
}

const LUT_CACHE = new Map<number, SphereLUT>();

function getSphereLUT(res: number): SphereLUT {
  const cached = LUT_CACHE.get(res);
  if (cached) return cached;

  const half = res / 2;
  const radius = res * 0.46;
  const r2 = radius * radius;
  const tmpIdx: number[] = [];
  const tmpGnx: number[] = [];
  const tmpGny: number[] = [];
  const tmpGnz: number[] = [];
  const tmpLon: number[] = [];
  const tmpLat: number[] = [];
  const tmpFre: number[] = [];
  const tmpEdgeAO: number[] = [];
  const tmpAlpha: number[] = [];

  for (let py = 0; py < res; py++) {
    const dy = py - half;
    for (let px = 0; px < res; px++) {
      const dx = px - half;
      const dist2 = dx * dx + dy * dy;
      if (dist2 > r2) continue;

      const gnx = dx / radius;
      const gny = dy / radius;
      const gnz = Math.sqrt(Math.max(0, 1 - gnx * gnx - gny * gny));
      const edgeAlpha = Math.max(0, Math.min(1, (radius - Math.sqrt(dist2)) * 1.45));

      tmpIdx.push((py * res + px) * 4);
      tmpGnx.push(gnx);
      tmpGny.push(gny);
      tmpGnz.push(gnz);
      tmpLon.push(Math.atan2(gnx, gnz));
      tmpLat.push(Math.asin(Math.max(-1, Math.min(1, gny))));
      tmpFre.push(Math.pow(1 - gnz, 2.9));
      tmpEdgeAO.push(0.72 + 0.28 * gnz);
      tmpAlpha.push(Math.round(edgeAlpha * 255));
    }
  }

  const lut: SphereLUT = {
    res,
    count: tmpIdx.length,
    indices: Int32Array.from(tmpIdx),
    gnx: Float32Array.from(tmpGnx),
    gny: Float32Array.from(tmpGny),
    gnz: Float32Array.from(tmpGnz),
    lonBase: Float32Array.from(tmpLon),
    lat: Float32Array.from(tmpLat),
    fresnel: Float32Array.from(tmpFre),
    edgeAO: Float32Array.from(tmpEdgeAO),
    alpha: Uint8Array.from(tmpAlpha),
  };
  LUT_CACHE.set(res, lut);
  return lut;
}

/** Original 4-octave procedural fBM heightfield (identical visual look). */
function fbm(x: number, y: number, t: number): number {
  const o1 = Math.sin(x * 2.1 + t * 0.65) * Math.cos(y * 1.9 - t * 0.42);
  const o2 = Math.sin(x * 4.2 - y * 2.7 + t * 0.85) * 0.5;
  const o3 = Math.cos(x * 8.1 + y * 6.9 - t * 0.55) * 0.28;
  const o4 = Math.sin(x * 14.5 - y * 11.2 + t * 0.35) * 0.14;
  return (o1 + o2 + o3 + o4 + 1.92) / 3.84;
}

/** ACES Filmic tone-mapping approximation. */
function aces(v: number): number {
  const x = v > 0 ? v : 0;
  const res = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  return res > 1 ? 1 : res;
}

// Single shared global ticker across ALL mounted orbs (zero RAF thrash!)
type OrbJob = (now: number) => void;
const ACTIVE_JOBS = new Set<OrbJob>();
let GLOBAL_RAF = 0;

function globalTick(now: number) {
  if (document.hidden || ACTIVE_JOBS.size === 0) {
    GLOBAL_RAF = 0;
    return;
  }
  ACTIVE_JOBS.forEach((job) => job(now));
  GLOBAL_RAF = ACTIVE_JOBS.size > 0 ? requestAnimationFrame(globalTick) : 0;
}

function registerJob(job: OrbJob) {
  ACTIVE_JOBS.add(job);
  if (!GLOBAL_RAF && !document.hidden) {
    GLOBAL_RAF = requestAnimationFrame(globalTick);
  }
}

function unregisterJob(job: OrbJob) {
  ACTIVE_JOBS.delete(job);
  if (ACTIVE_JOBS.size === 0 && GLOBAL_RAF) {
    cancelAnimationFrame(GLOBAL_RAF);
    GLOBAL_RAF = 0;
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (GLOBAL_RAF) {
        cancelAnimationFrame(GLOBAL_RAF);
        GLOBAL_RAF = 0;
      }
    } else if (ACTIVE_JOBS.size > 0 && !GLOBAL_RAF) {
      GLOBAL_RAF = requestAnimationFrame(globalTick);
    }
  });
}

interface Orb3DProps {
  variant: OrbVariant;
  size?: number;
  speed?: number;
  interactive?: boolean;
  shadow?: boolean;
  className?: string;
}

export function Orb3D({
  variant,
  size = 160,
  speed = 1,
  interactive = true,
  shadow = false,
  className = "",
}: Orb3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ tx: 0.52, ty: -0.38 });
  const renderNowRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    // Crisp anti-aliased LUT buffer: sharp on large hero orbs, tiny on small icons!
    const res = size <= 24 ? 24 : size <= 56 ? 48 : size <= 96 ? 96 : 128;
    canvas.width = res;
    canvas.height = res;
    const lut = getSphereLUT(res);
    const img = ctx.createImageData(res, res);
    const data = img.data;
    const pal = PALETTES[variant];
    const bumpStrength = res >= 56 ? 0.46 : 0.28;
    const eps = 0.04;
    const intervalMs = interactive && size >= 64 ? 36 : size <= 28 ? 90 : 65;
    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    const ar0 = pal.base[0] / 255;
    const ag0 = pal.base[1] / 255;
    const ab0 = pal.base[2] / 255;
    const amdR = (pal.mid[0] - pal.base[0]) / 255;
    const amdG = (pal.mid[1] - pal.base[1]) / 255;
    const amdB = (pal.mid[2] - pal.base[2]) / 255;
    const hr = pal.hi[0] / 255;
    const hg = pal.hi[1] / 255;
    const hb = pal.hi[2] / 255;
    const ssr = pal.sss[0] / 255;
    const ssg = pal.sss[1] / 255;
    const ssb = pal.sss[2] / 255;
    const rr = pal.rim[0] / 255;
    const rg = pal.rim[1] / 255;
    const rb = pal.rim[2] / 255;

    const bx = -0.62;
    const by = 0.58;
    const bz = 0.52;

    const start = performance.now();
    let lastDraw = 0;
    let visible = true;

    const renderFrame = (t: number) => {
      const lx = pointerRef.current.tx;
      const ly = pointerRef.current.ty;
      const lz = 0.72;
      const lLen = Math.hypot(lx, ly, lz);
      const nlx = lx / lLen;
      const nly = ly / lLen;
      const nlz = lz / lLen;

      const halfX = nlx;
      const halfY = nly;
      const halfZ = nlz + 1;
      const hLen = Math.hypot(halfX, halfY, halfZ);
      const hnx = halfX / hLen;
      const hny = halfY / hLen;
      const hnz = halfZ / hLen;

      const lonOff = t * 0.36;
      const ft = t * 0.48;
      const { count, indices, gnx, gny, gnz, lonBase, lat, fresnel, edgeAO, alpha } = lut;

      for (let i = 0; i < count; i++) {
        const idx = indices[i];
        const lon = (lonBase[i] + lonOff) * 1.15;
        const la = lat[i] * 1.85;

        const h0 = fbm(lon, la, ft);
        const hx = fbm(lon + eps * 1.15, la, ft);
        const hy = fbm(lon, la + eps * 1.85, ft);
        const dHx = (hx - h0) * bumpStrength * 4.0;
        const dHy = (hy - h0) * bumpStrength * 4.0;

        const pnx = gnx[i];
        const pny = gny[i];
        const pnz = gnz[i];
        let nx = pnx - dHx;
        let ny = pny - dHy;
        let nz = pnz;
        const invN = 1 / (Math.hypot(nx, ny, nz) || 1);
        nx *= invN;
        ny *= invN;
        nz *= invN;

        const roughness = 0.16 + (1 - h0) * 0.48;
        const specPow = 6 + (1 - roughness) * 68;
        const ao = (0.56 + 0.44 * h0) * edgeAO[i];

        const rawNdotL = nx * nlx + ny * nly + nz * nlz;
        const diff = rawNdotL > 0 ? rawNdotL : 0;
        const sssWrap = rawNdotL + 0.48 > 0 ? (rawNdotL + 0.48) / 1.48 : 0;
        const sssBand = Math.pow(sssWrap, 1.8) * (1 - diff * 0.72) * (0.45 + 0.55 * h0);
        const bounceRaw = nx * bx + ny * by + nz * bz;
        const bounce = (bounceRaw > 0 ? bounceRaw : 0) * 0.22;

        const fre = fresnel[i];
        const ndoth = nx * hnx + ny * hny + nz * hnz;
        const spec = ndoth > 0 ? Math.pow(ndoth, specPow) : 0;

        const rx = -nx * 2 * nz;
        const ry = -ny * 2 * nz;
        const sd = Math.hypot((rx - 0.34) * 2.9, (ry + 0.38) * 3.1);
        const sTerm = sd < 1 ? 1 - sd : 0;
        const softbox = sTerm * sTerm * (1 - roughness * 0.6) * 0.36;

        const swRaw = h0 * 1.18 - 0.1;
        const swirl = swRaw < 0 ? 0 : swRaw > 1 ? 1 : swRaw;
        const diffGlow = Math.pow(diff, 1.8) * swirl * 0.65;
        const lit = 0.08 * ao + diff * 1.05 * ao + bounce;
        const specAll = spec * 1.12 + softbox;

        data[idx] = Math.round(
          aces((ar0 + amdR * swirl) * lit + hr * diffGlow + ssr * sssBand * 0.62 + rr * fre * 0.72 + specAll) * 255
        );
        data[idx + 1] = Math.round(
          aces((ag0 + amdG * swirl) * lit + hg * diffGlow + ssg * sssBand * 0.56 + rg * fre * 0.7 + specAll * 0.97) * 255
        );
        data[idx + 2] = Math.round(
          aces((ab0 + amdB * swirl) * lit + hb * diffGlow + ssb * sssBand * 0.48 + rb * fre * 0.68 + specAll * 0.91) * 255
        );
        data[idx + 3] = alpha[i];
      }
      ctx.putImageData(img, 0, 0);
    };

    renderNowRef.current = () => {
      renderFrame(((performance.now() - start) / 1000) * speed);
    };

    const job: OrbJob = (now) => {
      if (!visible) return;
      if (lastDraw && now - lastDraw < intervalMs) return;
      lastDraw = now;
      renderFrame(((now - start) / 1000) * speed);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible && !reducedMotion) {
          registerJob(job);
        } else {
          unregisterJob(job);
        }
      },
      { threshold: 0.01 }
    );
    observer.observe(canvas);

    renderFrame(reducedMotion ? 1.4 : 0);
    if (!reducedMotion) {
      registerJob(job);
    }

    return () => {
      renderNowRef.current = null;
      unregisterJob(job);
      observer.disconnect();
    };
  }, [variant, size, speed, interactive]);

  const updatePointer = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current = { tx: x * 0.9, ty: y * 0.85 };
    renderNowRef.current?.();
  };

  return (
    <div
      className={`relative inline-grid shrink-0 place-items-center ${className}`}
      style={{
        width: size,
        height: size,
        filter:
          size >= 64
            ? `drop-shadow(0 0 ${Math.round(size * 0.24)}px ${PALETTES[variant].glow})`
            : undefined,
      }}
      onMouseMove={updatePointer}
      onMouseDown={updatePointer}
      onMouseLeave={
        interactive
          ? () => {
              pointerRef.current = { tx: 0.52, ty: -0.38 };
              renderNowRef.current?.();
            }
          : undefined
      }
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size, display: "block", borderRadius: "50%" }}
        aria-hidden="true"
      />
      {shadow && (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            bottom: -Math.round(size * 0.08),
            left: "16%",
            right: "16%",
            height: Math.round(size * 0.14),
            borderRadius: "50%",
            background:
              "radial-gradient(ellipse at center, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0) 72%)",
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
}
