"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Layers, Box, ArrowLeftRight, Search } from "lucide-react";
import { openCommandPalette } from "@/components/command-palette";

interface NavbarProps {
  currentCarSlug?: string;
}

export function Navbar({ currentCarSlug }: NavbarProps) {
  const [shortcutLabel, setShortcutLabel] = useState("CTRL K");

  useEffect(() => {
    if (typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      setShortcutLabel("⌘K");
    }
  }, []);

  return (
    <header className="print-hide sticky top-0 z-50 bg-[#0B0F17]/95 border-b border-[#1A1E29] transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 overflow-visible">
        {/* Brand identity: MONOCOQUE // Automotive Anatomy Archive */}
        <Link href="/" className="flex items-center gap-3 group cursor-pointer shrink-0 overflow-visible select-none">
          <div className="w-9 h-9 shrink-0 rounded-lg bg-[#D2FF00] flex items-center justify-center text-black font-mono font-black text-sm tracking-tighter shadow-[0_0_15px_rgba(210,255,0,0.4)] group-hover:scale-105 transition-transform">
            MQ
          </div>
          <div className="flex flex-col justify-center overflow-visible">
            <div className="flex items-center gap-2 overflow-visible">
              <span className="font-mono font-black tracking-wider text-sm sm:text-base text-white group-hover:text-[#D2FF00] transition-colors leading-none">
                MONOCOQUE
              </span>
              <span className="text-[#3A475C] font-mono text-xs hidden sm:inline leading-none">{"//"}</span>
              <span className="font-mono text-xs text-[#A6B2C4] uppercase tracking-wider hidden lg:inline leading-none">
                Automotive Anatomy Archive
              </span>
            </div>
            <span className="text-[10px] font-mono text-[#637085] hidden md:block mt-1 leading-none">
              Interactive Knolling & Exploded Parts Catalog
            </span>
          </div>
        </Link>

        {/* Navigation & Telemetry Badges */}
        <div className="flex items-center gap-2 text-xs font-mono shrink-0">
          <Link
            href="/"
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#222838] bg-[#0E121B] text-[#A6B2C4] hover:border-[#D2FF00]/50 hover:text-[#D2FF00] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Box className="w-3.5 h-3.5 text-[#D2FF00]" />
            <span>ROSTER</span>
          </Link>

          <Link
            href="/compare"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#222838] bg-[#0E121B] text-[#A6B2C4] hover:border-[#00E5FF]/50 hover:text-[#00E5FF] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#00E5FF]" />
            <span>COMPARE</span>
          </Link>

          <Link
            href={currentCarSlug ? `/car/${currentCarSlug}` : "/car/porsche-911-gt3-rs"}
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#222838] bg-[#0E121B] text-[#A6B2C4] hover:border-[#FF8000]/50 hover:text-[#FF8000] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-[#FF8000]" />
            <span>KNOLLING</span>
          </Link>

          <button
            type="button"
            onClick={openCommandPalette}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#0D111A]/95 text-slate-300 hover:border-[#D2FF00] hover:text-[#D2FF00] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            title="Open command palette (Cmd/Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-[#D2FF00]" />
            <span className="hidden sm:inline">SEARCH</span>
            <span className="text-[10px] text-slate-400">[ {shortcutLabel} ]</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
