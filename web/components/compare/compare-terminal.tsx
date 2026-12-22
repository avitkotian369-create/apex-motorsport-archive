"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  RotateCcw,
  Layers,
  Car,
  ArrowRight,
  Gauge,
  Zap,
  Scale,
  Flame,
  Ruler,
  Wrench,
} from "lucide-react";
import {
  VEHICLE_ROSTER,
  VehicleRosterItem,
  computeNumericDelta,
  computePowerToWeight,
  formatDeltaChip,
  getVehicleExactBySlug,
} from "@/data/vehicle-roster";

const DEFAULT_SLOT_A = "bmw-m4-csl";
const DEFAULT_SLOT_B = "porsche-911-gt3-rs";

interface TelemetryRowProps {
  label: string;
  icon: React.ReactNode;
  valueA: string;
  valueB: string;
  numA: number | null;
  numB: number | null;
  deltaUnit: string;
  lowerIsBetter?: boolean;
  decimals?: number;
  note?: string;
}

function TelemetryRow({
  label,
  icon,
  valueA,
  valueB,
  numA,
  numB,
  deltaUnit,
  lowerIsBetter = false,
  decimals = 0,
  note,
}: TelemetryRowProps) {
  const isNumericPair =
    numA !== null && numB !== null && Number.isFinite(numA) && Number.isFinite(numB);

  const delta = isNumericPair ? computeNumericDelta(numA, numB) : null;
  const chip = formatDeltaChip(delta, deltaUnit, { lowerIsBetter, decimals });

  const maxVal = isNumericPair ? Math.max(numA, numB, 1) : 1;
  const pctA = isNumericPair ? Math.max(8, Math.round((numA / maxVal) * 100)) : 0;
  const pctB = isNumericPair ? Math.max(8, Math.round((numB / maxVal) * 100)) : 0;

  const aWins =
    isNumericPair &&
    numA !== numB &&
    (lowerIsBetter ? numA < numB : numA > numB);
  const bWins =
    isNumericPair &&
    numA !== numB &&
    (lowerIsBetter ? numB < numA : numB > numA);

  return (
    <div className="p-4 sm:px-5 sm:py-4 border-b border-white/10 last:border-b-0 space-y-2.5 bg-[#0B0F17]/90">
      {/* Top line: metric label + delta chip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-mono font-bold tracking-wider uppercase text-slate-300">
          {icon}
          <span>{label}</span>
          {note && (
            <span className="text-[9px] text-slate-500 font-normal normal-case tracking-normal">
              ({note})
            </span>
          )}
        </div>

        <span
          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border tabular-nums ${
            !isNumericPair
              ? "border-white/10 bg-[#0D111A] text-slate-400"
              : chip.tone === "positive"
              ? "border-[#D2FF00]/50 bg-[#D2FF00]/10 text-[#D2FF00]"
              : chip.tone === "negative"
              ? "border-[#FFB800]/40 bg-[#FFB800]/10 text-[#FFB800]"
              : "border-white/15 bg-[#0D111A] text-slate-300"
          }`}
        >
          {isNumericPair ? `B vs A: ${chip.text}` : "QUALITATIVE"}
        </span>
      </div>

      {/* Values & normalized bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono tabular-nums">
        {/* Slot A */}
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[10px] text-slate-500 font-bold">SLOT A</span>
            <span
              className={`font-bold truncate ${
                aWins ? "text-[#D2FF00]" : "text-white"
              }`}
            >
              {valueA}
            </span>
          </div>
          {isNumericPair && (
            <div className="h-1.5 w-full rounded-full bg-[#151C2B] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#D2FF00] transition-all duration-300"
                style={{ width: `${pctA}%` }}
              />
            </div>
          )}
        </div>

        {/* Slot B */}
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[10px] text-slate-500 font-bold">SLOT B</span>
            <span
              className={`font-bold truncate ${
                bWins ? "text-[#00E5FF]" : "text-white"
              }`}
            >
              {valueB}
            </span>
          </div>
          {isNumericPair && (
            <div className="h-1.5 w-full rounded-full bg-[#151C2B] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#00E5FF] transition-all duration-300"
                style={{ width: `${pctB}%` }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StageCard({
  slotLabel,
  accentClass,
  borderAccentClass,
  car,
  showTeardown,
}: {
  slotLabel: string;
  accentClass: string;
  borderAccentClass: string;
  car: VehicleRosterItem;
  showTeardown: boolean;
}) {
  const imageSrc = showTeardown ? car.knollingTeardownImageUrl : car.cinematicHeroImageUrl;

  return (
    <div
      className={`min-w-0 rounded-2xl bg-[#0D111A]/95 border ${borderAccentClass} overflow-hidden flex flex-col justify-between shadow-2xl`}
    >
      {/* Card Header */}
      <div className="p-4 sm:p-5 border-b border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-black tracking-wider border ${accentClass}`}
          >
            {slotLabel}
          </span>
          <span className="text-[10px] text-slate-400 truncate max-w-[220px] uppercase">
            {car.homologationTag}
          </span>
        </div>

        <div>
          <h2 className="text-xl sm:text-2xl font-black font-sans text-white tracking-tight truncate">
            {car.brand} {car.model}
          </h2>
          <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
            {car.subtitle}
          </p>
        </div>

        {/* Engine ID Plate */}
        <div className="rounded-lg bg-[#07090E] border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-mono">
          <span className="text-[11px] font-bold text-[#D2FF00] truncate">
            {car.engineBlockCode}
          </span>
          <span className="text-[10px] text-slate-400 truncate">{car.layout}</span>
        </div>
      </div>

      {/* Studio / Teardown Viewport */}
      <div className="relative w-full aspect-[16/10] bg-[#06080E] overflow-hidden">
        <div
          className={`absolute inset-0 pointer-events-none z-10 ${
            !showTeardown && car.backdropDim
              ? "bg-[radial-gradient(ellipse_at_center,rgba(6,8,14,0.08)_30%,rgba(4,6,8,0.96)_92%)]"
              : "bg-[radial-gradient(circle_at_center,transparent_45%,rgba(4,6,8,0.88)_100%)]"
          }`}
        />

        <Image
          src={imageSrc}
          alt={
            showTeardown
              ? `${car.brand} ${car.model} Knolling Teardown`
              : `${car.brand} ${car.model} Studio Hero`
          }
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          className={`object-contain p-2 filter ${
            !showTeardown && car.heroImageFilter
              ? car.heroImageFilter
              : "brightness-100 contrast-105"
          }`}
        />

        <div className="absolute bottom-2.5 left-3 z-20 px-2 py-0.5 rounded bg-[#07090E]/90 border border-white/10 text-[9px] font-mono text-slate-300 uppercase">
          {showTeardown ? "KNOLLING TEARDOWN" : "ASSEMBLED STUDIO"}
        </div>
      </div>

      {/* Footer CTA */}
      <div className="p-4 border-t border-white/10 bg-[#07090E] flex items-center justify-between gap-3 font-mono">
        <span className="text-[10px] text-slate-500 tabular-nums">
          MY {car.year}
        </span>
        <Link
          href={`/car/${car.slug}`}
          className="px-3.5 py-2 rounded-lg bg-[#0D111A] hover:bg-[#D2FF00] text-[#D2FF00] hover:text-black border border-[#D2FF00]/40 hover:border-[#D2FF00] text-[11px] font-bold tracking-wider transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <span>[ OPEN CAD TERMINAL</span>
          <ArrowRight className="w-3.5 h-3.5" />
          <span>]</span>
        </Link>
      </div>
    </div>
  );
}

export function CompareTerminal() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const paramA = searchParams.get("a");
  const paramB = searchParams.get("b");

  const carA = useMemo(
    () => getVehicleExactBySlug(paramA) || getVehicleExactBySlug(DEFAULT_SLOT_A) || VEHICLE_ROSTER[0],
    [paramA]
  );
  const carB = useMemo(
    () => getVehicleExactBySlug(paramB) || getVehicleExactBySlug(DEFAULT_SLOT_B) || VEHICLE_ROSTER[1],
    [paramB]
  );

  const [showTeardown, setShowTeardown] = useState(false);

  const updateMatchup = (nextA: string, nextB: string) => {
    router.replace(
      `/compare?a=${encodeURIComponent(nextA)}&b=${encodeURIComponent(nextB)}`,
      { scroll: false }
    );
  };

  const pwrToWeightA = computePowerToWeight(carA);
  const pwrToWeightB = computePowerToWeight(carB);

  const weightBasisNote =
    carA.metrics.weightBasis !== carB.metrics.weightBasis
      ? `${carA.metrics.weightBasis} vs ${carB.metrics.weightBasis}`
      : carA.metrics.weightBasis;

  const bothHaveDownforceKg =
    carA.metrics.downforceKg !== null && carB.metrics.downforceKg !== null;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 overflow-x-hidden">
      {/* Terminal Heading */}
      <section className="space-y-2 border-b border-white/10 pb-6">
        <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold tracking-widest text-[#D2FF00] uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-[#D2FF00]" />
          <span>MONOCOQUE // HEAD-TO-HEAD TELEMETRY MATRIX</span>
        </div>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black font-sans tracking-tight text-white uppercase leading-none">
          CHASSIS COMPARE TERMINAL
        </h1>
        <p className="text-xs sm:text-sm font-mono text-slate-400 max-w-2xl">
          Normalized engineering deltas relative to Slot A baseline. URL query params update live for direct matchup sharing.
        </p>
      </section>

      {/* Selector & View Controls */}
      <section className="rounded-2xl bg-[#0D111A]/95 border border-white/10 p-4 sm:p-5 space-y-4 font-mono">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
          {/* Slot A Selector */}
          <label className="space-y-1.5 min-w-0">
            <span className="block text-[10px] font-bold tracking-wider uppercase text-[#D2FF00]">
              SLOT A // BASELINE
            </span>
            <select
              value={carA.slug}
              onChange={(e) => updateMatchup(e.target.value, carB.slug)}
              className="w-full rounded-xl bg-[#07090E] border border-[#D2FF00]/40 focus:border-[#D2FF00] px-3 py-2.5 text-xs text-white font-mono outline-none cursor-pointer"
            >
              {VEHICLE_ROSTER.map((v) => (
                <option key={v.slug} value={v.slug} className="bg-[#07090E] text-white">
                  {v.brand} {v.model} ({v.year})
                </option>
              ))}
            </select>
          </label>

          {/* Swap Button */}
          <button
            type="button"
            onClick={() => updateMatchup(carB.slug, carA.slug)}
            className="h-[38px] px-3.5 rounded-xl bg-[#07090E] border border-white/15 hover:border-[#D2FF00] text-slate-200 hover:text-[#D2FF00] text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>[ SWAP A ↔ B ]</span>
          </button>

          {/* Slot B Selector */}
          <label className="space-y-1.5 min-w-0">
            <span className="block text-[10px] font-bold tracking-wider uppercase text-[#00E5FF]">
              SLOT B // CHALLENGER
            </span>
            <select
              value={carB.slug}
              onChange={(e) => updateMatchup(carA.slug, e.target.value)}
              className="w-full rounded-xl bg-[#07090E] border border-[#00E5FF]/40 focus:border-[#00E5FF] px-3 py-2.5 text-xs text-white font-mono outline-none cursor-pointer"
            >
              {VEHICLE_ROSTER.map((v) => (
                <option key={v.slug} value={v.slug} className="bg-[#07090E] text-white">
                  {v.brand} {v.model} ({v.year})
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Shared stage toggle + Reset shortcut */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#07090E] border border-white/10 gap-1">
            <button
              type="button"
              onClick={() => setShowTeardown(false)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                !showTeardown
                  ? "bg-[#D2FF00] text-black"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              <span>[ ASSEMBLED ]</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTeardown(true)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                showTeardown
                  ? "bg-[#D2FF00] text-black"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>[ KNOLLING TEARDOWN ]</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => updateMatchup(DEFAULT_SLOT_A, DEFAULT_SLOT_B)}
            className="px-3 py-1.5 rounded-lg bg-[#07090E] border border-white/10 hover:border-[#D2FF00]/60 text-slate-300 hover:text-[#D2FF00] text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>[ RESET TO M4 CSL ]</span>
          </button>
        </div>
      </section>

      {/* 2-Column Visual Comparison Stage */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <StageCard
          slotLabel="SLOT A // BASELINE"
          accentClass="border-[#D2FF00]/50 bg-[#D2FF00]/10 text-[#D2FF00]"
          borderAccentClass="border-[#D2FF00]/30"
          car={carA}
          showTeardown={showTeardown}
        />
        <StageCard
          slotLabel="SLOT B // CHALLENGER"
          accentClass="border-[#00E5FF]/50 bg-[#00E5FF]/10 text-[#00E5FF]"
          borderAccentClass="border-[#00E5FF]/30"
          car={carB}
          showTeardown={showTeardown}
        />
      </section>

      {/* Normalized Telemetry Bars & Delta Matrix */}
      <section className="rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 bg-[#07090E] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 font-mono">
          <span className="text-xs font-black tracking-wider uppercase text-white">
            NORMALIZED TELEMETRY &amp; DELTA MATRIX
          </span>
          <div className="flex items-center gap-4 text-[10px]">
            <span className="flex items-center gap-1.5 text-[#D2FF00]">
              <span className="w-2 h-2 rounded-full bg-[#D2FF00]" />
              <span>A: {carA.model.toUpperCase()}</span>
            </span>
            <span className="flex items-center gap-1.5 text-[#00E5FF]">
              <span className="w-2 h-2 rounded-full bg-[#00E5FF]" />
              <span>B: {carB.model.toUpperCase()}</span>
            </span>
          </div>
        </div>

        <TelemetryRow
          label="Peak Output"
          icon={<Zap className="w-3.5 h-3.5 text-[#D2FF00]" />}
          valueA={carA.output}
          valueB={carB.output}
          numA={carA.metrics.powerPs}
          numB={carB.metrics.powerPs}
          deltaUnit="PS"
        />

        <TelemetryRow
          label="Redline"
          icon={<Gauge className="w-3.5 h-3.5 text-[#00E5FF]" />}
          valueA={carA.redline}
          valueB={carB.redline}
          numA={carA.metrics.redlineRpm}
          numB={carB.metrics.redlineRpm}
          deltaUnit="RPM"
        />

        <TelemetryRow
          label="Curb / Dry Weight"
          note={weightBasisNote}
          icon={<Scale className="w-3.5 h-3.5 text-[#FFB800]" />}
          valueA={carA.weight}
          valueB={carB.weight}
          numA={carA.metrics.weightKg}
          numB={carB.metrics.weightKg}
          deltaUnit="kg"
          lowerIsBetter
        />

        <TelemetryRow
          label="Power-to-Weight"
          note="PS / tonne"
          icon={<Zap className="w-3.5 h-3.5 text-[#D2FF00]" />}
          valueA={pwrToWeightA !== null ? `${pwrToWeightA.toFixed(1)} PS/t` : "N/A"}
          valueB={pwrToWeightB !== null ? `${pwrToWeightB.toFixed(1)} PS/t` : "N/A"}
          numA={pwrToWeightA}
          numB={pwrToWeightB}
          deltaUnit="PS/t"
          decimals={1}
        />

        <TelemetryRow
          label="Overall Length"
          icon={<Ruler className="w-3.5 h-3.5 text-slate-400" />}
          valueA={carA.dimensions.overallLength}
          valueB={carB.dimensions.overallLength}
          numA={carA.metrics.overallLengthMm}
          numB={carB.metrics.overallLengthMm}
          deltaUnit="mm"
          lowerIsBetter
        />

        <TelemetryRow
          label="Wheelbase"
          icon={<Ruler className="w-3.5 h-3.5 text-slate-400" />}
          valueA={carA.dimensions.wheelbase}
          valueB={carB.dimensions.wheelbase}
          numA={carA.metrics.wheelbaseMm}
          numB={carB.metrics.wheelbaseMm}
          deltaUnit="mm"
        />

        <TelemetryRow
          label="Overall Height"
          icon={<Ruler className="w-3.5 h-3.5 text-slate-400" />}
          valueA={carA.dimensions.overallHeight}
          valueB={carB.dimensions.overallHeight}
          numA={carA.metrics.overallHeightMm}
          numB={carB.metrics.overallHeightMm}
          deltaUnit="mm"
          lowerIsBetter
        />

        <TelemetryRow
          label="Front / Rear Track"
          icon={<Ruler className="w-3.5 h-3.5 text-slate-400" />}
          valueA={`${carA.dimensions.trackFront} / ${carA.dimensions.trackRear}`}
          valueB={`${carB.dimensions.trackFront} / ${carB.dimensions.trackRear}`}
          numA={carA.metrics.trackFrontMm}
          numB={carB.metrics.trackFrontMm}
          deltaUnit="mm F"
        />

        <TelemetryRow
          label="Aero / Downforce"
          icon={<Flame className="w-3.5 h-3.5 text-[#FF8000]" />}
          valueA={carA.downforce}
          valueB={carB.downforce}
          numA={bothHaveDownforceKg ? carA.metrics.downforceKg : null}
          numB={bothHaveDownforceKg ? carB.metrics.downforceKg : null}
          deltaUnit="kg"
        />

        <TelemetryRow
          label="Engine Platform & Code"
          icon={<Wrench className="w-3.5 h-3.5 text-slate-400" />}
          valueA={carA.engineBlockCode}
          valueB={carB.engineBlockCode}
          numA={null}
          numB={null}
          deltaUnit=""
        />
      </section>
    </main>
  );
}

export default CompareTerminal;
