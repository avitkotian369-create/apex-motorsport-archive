import React, { Suspense } from "react";
import { Navbar } from "@/components/navbar";
import { CompareTerminal } from "@/components/compare/compare-terminal";

export const metadata = {
  title: "Compare Terminal // MONOCOQUE",
  description:
    "Head-to-head motorsport telemetry bars, power-to-weight deltas, and synchronized knolling teardowns.",
};

export default function ComparePage() {
  return (
    <div className="min-h-screen bg-[#06080E] text-[#E2E8F0] selection:bg-[#D2FF00] selection:text-black bg-cad-grid overflow-x-hidden">
      <Navbar />
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 font-mono text-xs text-slate-400">
            INITIALIZING COMPARE TERMINAL...
          </div>
        }
      >
        <CompareTerminal />
      </Suspense>
    </div>
  );
}
