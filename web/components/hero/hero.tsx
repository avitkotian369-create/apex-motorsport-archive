"use client";

import React, { useEffect, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import { WindTunnelStream } from "./wind-tunnel-stream";

interface HeroProps {
  onExploreClick?: () => void;
  onTelemetryClick?: () => void;
  onDispatchClick?: () => void;
}

export function Hero({ onExploreClick, onDispatchClick }: HeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative w-full overflow-hidden bg-[#06080E]"
    >
      {/* Atmospheric Background Layers */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        {/* Layer 0: Overhead Stage Light (Ambient Radial Spotlight) */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 85% 60% at 50% -18%, rgba(210,255,0,0.09) 0%, rgba(10,14,23,0.45) 48%, #06080E 100%)"
          }}
        />

        {/* Layer 1: Fine 48px CAD Coordinate Grid with aligned + intersection ticks */}
        <div className="absolute inset-0 opacity-[0.045]">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <pattern id="monocoqueCadGrid48" width="48" height="48" patternUnits="userSpaceOnUse">
                <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#FFFFFF" strokeWidth="1" />
                <path d="M 0 -4 L 0 4 M -4 0 L 4 0" fill="none" stroke="#D2FF00" strokeWidth="1" />
                <path d="M 48 -4 L 48 4 M 44 0 L 48 0" fill="none" stroke="#D2FF00" strokeWidth="1" />
                <path d="M 0 44 L 0 48 M -4 48 L 4 48" fill="none" stroke="#D2FF00" strokeWidth="1" />
                <path d="M 48 44 L 48 48 M 44 48 L 48 48" fill="none" stroke="#D2FF00" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#monocoqueCadGrid48)" />
          </svg>
        </div>

        {/* Layer 2: Horizontal Bézier Wind-Tunnel Streamlines (GPU CSS stroke-dashoffset) */}
        <WindTunnelStream paused={!isVisible} />

        {/* Corner Telemetry Stamps */}
        <div className="absolute top-4 sm:top-6 left-4 sm:left-8 font-mono text-[10px] sm:text-xs text-[#78859B]/75 tracking-widest uppercase flex items-center gap-2 select-none">
          <span className="text-[#D2FF00]/60">┌</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#D2FF00] animate-pulse shrink-0" />
          <span>[ SYS_CAD // ISO-7200 ]</span>
        </div>

        <div className="absolute top-4 sm:top-6 right-4 sm:right-8 font-mono text-[10px] sm:text-xs text-[#78859B]/75 tracking-widest uppercase hidden sm:flex items-center gap-2 select-none tabular-nums">
          <span>⌖ VELOCITY: 285 KM/H</span>
          <span className="text-[#D2FF00]/60">┐</span>
        </div>
      </div>

      {/* Editorial Hero Content Container */}
      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-10 lg:px-12 pt-20 sm:pt-24 pb-14 sm:pb-18 lg:py-20 flex flex-col items-start justify-center min-h-[min(74vh,640px)]">
        {/* Top Badge */}
        <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#0D111A]/90 border border-[#D2FF00]/30 text-[#D2FF00] font-mono text-[10px] sm:text-[11px] tracking-wider uppercase mb-6 sm:mb-8 shadow-[0_0_15px_rgba(210,255,0,0.12)] max-w-full">
          <span className="w-2 h-2 rounded-full bg-[#D2FF00] animate-pulse shrink-0" />
          <span className="truncate">MONOCOQUE — AUTOMOTIVE ANATOMY &amp; CAD TERMINAL</span>
        </div>

        {/* Headline: Unclipped hierarchy sized cleanly for mobile, 1366x768, and 1080p */}
        <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-[-0.04em] text-white leading-[0.92] mb-5 sm:mb-6 break-words max-w-full">
          DECONSTRUCT<br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-slate-400">
            MOTORSPORT
          </span><br />
          <span className="text-[#D2FF00] drop-shadow-[0_0_32px_rgba(210,255,0,0.32)]">
            ARCHITECTURE.
          </span>
        </h1>

        {/* Concise Engineering Manifesto Subtext */}
        <p className="max-w-2xl text-slate-300/80 text-sm sm:text-base lg:text-lg leading-relaxed font-sans font-normal mb-8 sm:mb-10">
          A dedicated motorsport engineering terminal engineered for track drivers, technical builders, and chassis purists to explore factory CAD schematics, mechanical teardowns, and aerodynamic physics with zero marketing clutter.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-8">
          {/* Primary CTA */}
          <button
            onClick={onExploreClick}
            className="px-5 sm:px-8 py-3.5 rounded-xl bg-[#D2FF00] hover:bg-[#e2ff40] text-black font-black text-xs font-mono uppercase tracking-widest transition-all duration-200 shadow-[0_0_28px_rgba(210,255,0,0.35)] hover:shadow-[0_0_38px_rgba(210,255,0,0.55)] flex items-center gap-2.5 cursor-pointer hover:scale-[1.03] active:scale-[0.98]"
          >
            <span>[ EXPLORE VEHICLE DECK → ]</span>
          </button>

          {/* Secondary CTA */}
          <button
            onClick={onDispatchClick || onExploreClick}
            className="px-5 sm:px-8 py-3.5 rounded-xl border border-white/15 hover:border-[#D2FF00]/45 bg-[#0D111A]/95 hover:bg-[#111722] text-[#C4CDD9] hover:text-white font-mono text-xs uppercase tracking-wider transition-all duration-150 flex items-center gap-2 cursor-pointer shadow-sm hover:shadow-[0_0_20px_rgba(210,255,0,0.12)]"
          >
            <BookOpen className="w-4 h-4 text-[#D2FF00] shrink-0" />
            <span>[ READ TECHNICAL DISPATCH ]</span>
          </button>
        </div>

        {/* 3-Item Proof Bar */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-5 border-t border-white/10 text-[11px] sm:text-xs font-mono text-slate-400 w-full">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D2FF00] shrink-0" />
            <span>6 HOMOLOGATED CHASSIS</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] shrink-0" />
            <span>100+ OEM COMPONENTS</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0" />
            <span>ISO 7200 CLASS-A SPEC</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero;
