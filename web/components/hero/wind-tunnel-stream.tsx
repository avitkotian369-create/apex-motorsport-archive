"use client";

import React from "react";

interface WindTunnelStreamProps {
  paused?: boolean;
}

export function WindTunnelStream({ paused = false }: WindTunnelStreamProps) {
  return (
    <div
      className={`absolute inset-0 pointer-events-none overflow-hidden z-0 select-none ${
        paused ? "wind-stream-paused" : ""
      }`}
    >
      <svg
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full object-cover"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="streamGradLime" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D2FF00" stopOpacity="0.1" />
            <stop offset="35%" stopColor="#D2FF00" stopOpacity="1" />
            <stop offset="75%" stopColor="#D2FF00" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#D2FF00" stopOpacity="0.1" />
          </linearGradient>

          <linearGradient id="streamGradCyan" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.1" />
            <stop offset="35%" stopColor="#00E5FF" stopOpacity="1" />
            <stop offset="75%" stopColor="#00E5FF" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#00E5FF" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        {/* 6 Clean Horizontal Bézier Wind-Tunnel Streamlines (15-24% opacity, CSS stroke-dashoffset) */}
        <g fill="none" strokeLinecap="round">
          <path
            d="M -120 180 C 440 165, 920 155, 1400 170 C 1660 178, 1840 192, 2040 198"
            stroke="url(#streamGradCyan)"
            strokeWidth="1.2"
            opacity="0.16"
            className="animate-wind-stream-1"
          />

          <path
            d="M -120 310 C 520 292, 1000 268, 1440 284 C 1680 292, 1850 278, 2040 286"
            stroke="url(#streamGradLime)"
            strokeWidth="1.4"
            opacity="0.22"
            className="animate-wind-stream-2"
          />

          <path
            d="M -120 465 C 460 452, 940 434, 1380 448 C 1640 456, 1820 468, 2040 460"
            stroke="url(#streamGradCyan)"
            strokeWidth="1.25"
            opacity="0.18"
            className="animate-wind-stream-3"
          />

          <path
            d="M -120 620 C 500 612, 980 598, 1420 610 C 1660 616, 1840 604, 2040 596"
            stroke="url(#streamGradLime)"
            strokeWidth="1.5"
            opacity="0.24"
            className="animate-wind-stream-4"
          />

          <path
            d="M -120 770 C 520 760, 980 752, 1400 738 C 1650 729, 1840 706, 2040 694"
            stroke="url(#streamGradCyan)"
            strokeWidth="1.35"
            opacity="0.20"
            className="animate-wind-stream-5"
          />

          <path
            d="M -120 910 C 480 902, 960 894, 1400 882 C 1660 874, 1840 864, 2040 854"
            stroke="url(#streamGradLime)"
            strokeWidth="1.2"
            opacity="0.15"
            className="animate-wind-stream-6"
          />
        </g>
      </svg>
    </div>
  );
}

export default WindTunnelStream;
