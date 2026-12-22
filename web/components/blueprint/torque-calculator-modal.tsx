"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X, Calculator, AlertTriangle, ArrowLeftRight } from "lucide-react";

export interface ThreadOption {
  id: string;
  label: string;
  diameterMm: number;
  pitchMm: number;
}

export const METRIC_THREADS: ThreadOption[] = [
  { id: "M5x0.8", label: "M5 × 0.8 (coarse)", diameterMm: 5, pitchMm: 0.8 },
  { id: "M6x1.0", label: "M6 × 1.0 (coarse)", diameterMm: 6, pitchMm: 1.0 },
  { id: "M8x1.25", label: "M8 × 1.25 (coarse)", diameterMm: 8, pitchMm: 1.25 },
  { id: "M8x1.0", label: "M8 × 1.0 (fine)", diameterMm: 8, pitchMm: 1.0 },
  { id: "M10x1.5", label: "M10 × 1.5 (coarse)", diameterMm: 10, pitchMm: 1.5 },
  { id: "M10x1.25", label: "M10 × 1.25 (fine)", diameterMm: 10, pitchMm: 1.25 },
  { id: "M12x1.75", label: "M12 × 1.75 (coarse)", diameterMm: 12, pitchMm: 1.75 },
  { id: "M12x1.5", label: "M12 × 1.5 (fine)", diameterMm: 12, pitchMm: 1.5 },
  { id: "M14x1.5", label: "M14 × 1.5 (fine)", diameterMm: 14, pitchMm: 1.5 },
  { id: "M16x2.0", label: "M16 × 2.0 (coarse)", diameterMm: 16, pitchMm: 2.0 },
  { id: "M16x1.5", label: "M16 × 1.5 (fine)", diameterMm: 16, pitchMm: 1.5 },
  { id: "M20x2.5", label: "M20 × 2.5 (coarse)", diameterMm: 20, pitchMm: 2.5 },
  { id: "M24x3.0", label: "M24 × 3.0 (coarse)", diameterMm: 24, pitchMm: 3.0 },
];

export type GradeId = "8.8" | "10.9" | "12.9" | "ti64";

interface GradeOption {
  id: GradeId;
  label: string;
  specNote: string;
  getProofStressMpa: (diameterMm: number) => number;
}

const GRADE_OPTIONS: GradeOption[] = [
  {
    id: "8.8",
    label: "Class 8.8",
    specNote: "ISO 898-1: 580 MPa (≤M16) / 600 MPa (>M16)",
    getProofStressMpa: (d) => (d <= 16 ? 580 : 600),
  },
  {
    id: "10.9",
    label: "Class 10.9",
    specNote: "ISO 898-1: 830 MPa proof stress",
    getProofStressMpa: () => 830,
  },
  {
    id: "12.9",
    label: "Class 12.9",
    specNote: "ISO 898-1: 970 MPa proof stress",
    getProofStressMpa: () => 970,
  },
  {
    id: "ti64",
    label: "Ti-6Al-4V Grade 5",
    specNote: "Non-ISO-898-1 typical annealed ~825 MPa estimate",
    getProofStressMpa: () => 825,
  },
];

interface FrictionOption {
  id: "dry" | "oiled" | "moly";
  label: string;
  k: number;
}

const FRICTION_OPTIONS: FrictionOption[] = [
  { id: "dry", label: "Dry / Plain Steel (K = 0.20)", k: 0.20 },
  { id: "oiled", label: "Lightly Oiled (K = 0.15)", k: 0.15 },
  { id: "moly", label: "Moly / Anti-Seize (K = 0.12)", k: 0.12 },
];

const NM_TO_FTLBF = 0.737562;
const NM_TO_INLBF = 8.85075;

export interface TorqueCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  initialThreadId?: string | null;
  initialGradeId?: GradeId | null;
  initialReferenceNm?: number | null;
  contextPartLabel?: string | null;
}

export function TorqueCalculatorModal({
  open,
  onClose,
  initialThreadId,
  initialGradeId,
  initialReferenceNm,
  contextPartLabel,
}: TorqueCalculatorModalProps) {
  const [activeTab, setActiveTab] = useState<"estimator" | "converter">("estimator");
  const [threadId, setThreadId] = useState<string>("M10x1.5");
  const [gradeId, setGradeId] = useState<GradeId>("10.9");
  const [frictionId, setFrictionId] = useState<FrictionOption["id"]>("dry");
  const [preloadPct, setPreloadPct] = useState<number>(75);

  // Bidirectional converter state stored as strings for clean typing
  const [nmInput, setNmInput] = useState<string>("72.2");
  const [ftLbfInput, setFtLbfInput] = useState<string>("53.2");
  const [inLbfInput, setInLbfInput] = useState<string>("639.0");

  // Sync incoming prefill when modal opens
  useEffect(() => {
    if (!open) return;
    if (initialThreadId && METRIC_THREADS.some((t) => t.id === initialThreadId)) {
      setThreadId(initialThreadId);
    }
    if (initialGradeId && GRADE_OPTIONS.some((g) => g.id === initialGradeId)) {
      setGradeId(initialGradeId);
    }
    if (initialReferenceNm && Number.isFinite(initialReferenceNm) && initialReferenceNm > 0) {
      setNmInput(initialReferenceNm.toFixed(1));
      setFtLbfInput((initialReferenceNm * NM_TO_FTLBF).toFixed(1));
      setInLbfInput((initialReferenceNm * NM_TO_INLBF).toFixed(1));
    }
  }, [open, initialThreadId, initialGradeId, initialReferenceNm]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const thread = useMemo(
    () => METRIC_THREADS.find((t) => t.id === threadId) || METRIC_THREADS[4],
    [threadId]
  );
  const grade = useMemo(
    () => GRADE_OPTIONS.find((g) => g.id === gradeId) || GRADE_OPTIONS[1],
    [gradeId]
  );
  const friction = useMemo(
    () => FRICTION_OPTIONS.find((f) => f.id === frictionId) || FRICTION_OPTIONS[0],
    [frictionId]
  );

  const calc = useMemo(() => {
    const d = thread.diameterMm;
    const p = thread.pitchMm;
    const stressAreaMm2 = (Math.PI / 4) * Math.pow(d - 0.9382 * p, 2);
    const proofStressMpa = grade.getProofStressMpa(d);
    const clampForceKn = ((preloadPct / 100) * proofStressMpa * stressAreaMm2) / 1000;
    const torqueNm = friction.k * (clampForceKn * 1000) * (d / 1000);
    return {
      stressAreaMm2,
      proofStressMpa,
      clampForceKn,
      torqueNm,
      torqueFtLbf: torqueNm * NM_TO_FTLBF,
      torqueInLbf: torqueNm * NM_TO_INLBF,
    };
  }, [thread, grade, friction, preloadPct]);

  const handleNmChange = (raw: string) => {
    setNmInput(raw);
    const n = Number.parseFloat(raw);
    if (!Number.isFinite(n)) return;
    setFtLbfInput((n * NM_TO_FTLBF).toFixed(1));
    setInLbfInput((n * NM_TO_INLBF).toFixed(1));
  };

  const handleFtLbfChange = (raw: string) => {
    setFtLbfInput(raw);
    const f = Number.parseFloat(raw);
    if (!Number.isFinite(f)) return;
    const nm = f / NM_TO_FTLBF;
    setNmInput(nm.toFixed(1));
    setInLbfInput((nm * NM_TO_INLBF).toFixed(1));
  };

  const handleInLbfChange = (raw: string) => {
    setInLbfInput(raw);
    const i = Number.parseFloat(raw);
    if (!Number.isFinite(i)) return;
    const nm = i / NM_TO_INLBF;
    setNmInput(nm.toFixed(1));
    setFtLbfInput((nm * NM_TO_FTLBF).toFixed(1));
  };

  const syncCalculatedToConverter = () => {
    handleNmChange(calc.torqueNm.toFixed(1));
    setActiveTab("converter");
  };

  if (!open) return null;

  return (
    <div
      className="print-hide fixed inset-0 z-[90] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="MONOCOQUE Fastener Torque & Unit Calculator"
    >
      {/* Solid scrim */}
      <button
        type="button"
        aria-label="Close torque calculator"
        onClick={onClose}
        className="fixed inset-0 bg-black/75 cursor-default"
      />

      <div className="relative w-full max-w-xl bg-[#07090E] border border-white/15 rounded-2xl shadow-2xl overflow-hidden font-mono flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#0B0F17] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[#D2FF00] text-xs font-black tracking-wider uppercase">
              <Calculator className="w-3.5 h-3.5 shrink-0" />
              <span>FASTENER TORQUE &amp; UNIT CALCULATOR</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 truncate">
              {contextPartLabel
                ? `PREFILLED FROM: ${contextPartLabel}`
                : "ISO 898-1 REFERENCE ESTIMATOR • METRIC M5–M24"}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#0D111A] border border-white/10 text-slate-400 hover:text-white hover:border-[#D2FF00]/50 transition-colors cursor-pointer shrink-0"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-5 pt-3 pb-2 bg-[#090D15] border-b border-white/10 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("estimator")}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
              activeTab === "estimator"
                ? "bg-[#D2FF00] text-black"
                : "bg-[#0D111A] border border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            TORQUE ESTIMATOR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("converter")}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === "converter"
                ? "bg-[#D2FF00] text-black"
                : "bg-[#0D111A] border border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            <ArrowLeftRight className="w-3 h-3" />
            <span>UNIT CONVERTER</span>
          </button>

          {initialReferenceNm && Number.isFinite(initialReferenceNm) && (
            <span className="ml-auto px-2 py-0.5 rounded bg-[#00E5FF]/10 border border-[#00E5FF]/35 text-[#00E5FF] text-[10px] font-bold tabular-nums">
              OEM REF: {initialReferenceNm.toFixed(1)} Nm
            </span>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {activeTab === "estimator" ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Metric Thread &amp; Pitch
                  </span>
                  <select
                    value={threadId}
                    onChange={(e) => setThreadId(e.target.value)}
                    className="w-full rounded-xl bg-[#0D111A] border border-white/15 focus:border-[#D2FF00] px-3 py-2 text-xs text-white outline-none cursor-pointer"
                  >
                    {METRIC_THREADS.map((t) => (
                      <option key={t.id} value={t.id} className="bg-[#07090E] text-white">
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Tensile Class / Material
                  </span>
                  <select
                    value={gradeId}
                    onChange={(e) => setGradeId(e.target.value as GradeId)}
                    className="w-full rounded-xl bg-[#0D111A] border border-white/15 focus:border-[#D2FF00] px-3 py-2 text-xs text-white outline-none cursor-pointer"
                  >
                    {GRADE_OPTIONS.map((g) => (
                      <option key={g.id} value={g.id} className="bg-[#07090E] text-white">
                        {g.label}
                      </option>
                    ))}
                  </select>
                  <span className="block text-[9px] text-slate-500">{grade.specNote}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <label className="space-y-1.5">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Lubrication / Friction (K)
                  </span>
                  <select
                    value={frictionId}
                    onChange={(e) => setFrictionId(e.target.value as FrictionOption["id"])}
                    className="w-full rounded-xl bg-[#0D111A] border border-white/15 focus:border-[#D2FF00] px-3 py-2 text-xs text-white outline-none cursor-pointer"
                  >
                    {FRICTION_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id} className="bg-[#07090E] text-white">
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider tabular-nums">
                    <span className="text-slate-400">Target Preload</span>
                    <span className="text-[#D2FF00]">{preloadPct}% Proof Load</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={85}
                    step={1}
                    value={preloadPct}
                    onChange={(e) => setPreloadPct(Number.parseInt(e.target.value, 10))}
                    className="w-full accent-[#D2FF00] cursor-pointer mt-2"
                  />
                  <div className="flex justify-between text-[9px] text-slate-500 tabular-nums">
                    <span>50%</span>
                    <span>75% std</span>
                    <span>85%</span>
                  </div>
                </label>
              </div>

              {/* Moly / Anti-Seize Inline Warning */}
              {frictionId === "moly" && (
                <div className="rounded-lg border border-[#FFB800]/50 bg-[#FFB800]/10 px-3 py-2 text-[11px] text-[#FFB800] font-sans leading-snug">
                  <strong>Anti-seize warning:</strong> Lower friction (K = 0.12) raises actual clamp load sharply compared with dry specs — applying dry torque to a lubricated thread can yield or snap the fastener.
                </div>
              )}

              {/* Results Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1 tabular-nums">
                <div className="p-3 rounded-xl bg-[#0D111A]/95 border border-[#D2FF00]/40 col-span-2 sm:col-span-1">
                  <div className="text-[9px] text-slate-400 uppercase font-bold">
                    Est. Torque
                  </div>
                  <div className="text-xl font-black text-[#D2FF00] mt-1">
                    {calc.torqueNm.toFixed(1)} Nm
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {calc.torqueFtLbf.toFixed(1)} ft·lbf
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#0D111A]/95 border border-white/10">
                  <div className="text-[9px] text-slate-400 uppercase font-bold">
                    Clamp Force
                  </div>
                  <div className="text-lg font-black text-[#00E5FF] mt-1">
                    {calc.clampForceKn.toFixed(2)} kN
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    Sp {calc.proofStressMpa} MPa
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#0D111A]/95 border border-white/10">
                  <div className="text-[9px] text-slate-400 uppercase font-bold">
                    Stress Area (As)
                  </div>
                  <div className="text-lg font-black text-white mt-1">
                    {calc.stressAreaMm2.toFixed(2)} mm²
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {calc.torqueInLbf.toFixed(0)} in·lbf
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={syncCalculatedToConverter}
                className="w-full py-2 rounded-lg bg-[#0D111A] border border-white/10 hover:border-[#D2FF00]/60 text-[11px] font-bold text-slate-300 hover:text-[#D2FF00] transition-colors cursor-pointer"
              >
                [ SEND {calc.torqueNm.toFixed(1)} Nm TO UNIT CONVERTER → ]
              </button>
            </>
          ) : (
            <div className="space-y-3 tabular-nums">
              <div className="p-3 rounded-xl bg-[#0D111A]/95 border border-white/10 text-[11px] text-slate-300 font-sans">
                Type into any field below for instant bidirectional torque conversion.
              </div>

              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-[#D2FF00]">
                  Newton-Meters (Nm)
                </span>
                <input
                  type="number"
                  step="any"
                  value={nmInput}
                  onChange={(e) => handleNmChange(e.target.value)}
                  className="w-full rounded-xl bg-[#0D111A] border border-white/15 focus:border-[#D2FF00] px-3 py-2.5 text-sm font-bold text-white outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-[#00E5FF]">
                  Foot-Pounds (ft·lbf)
                </span>
                <input
                  type="number"
                  step="any"
                  value={ftLbfInput}
                  onChange={(e) => handleFtLbfChange(e.target.value)}
                  className="w-full rounded-xl bg-[#0D111A] border border-white/15 focus:border-[#00E5FF] px-3 py-2.5 text-sm font-bold text-white outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-300">
                  Inch-Pounds (in·lbf)
                </span>
                <input
                  type="number"
                  step="any"
                  value={inLbfInput}
                  onChange={(e) => handleInLbfChange(e.target.value)}
                  className="w-full rounded-xl bg-[#0D111A] border border-white/15 focus:border-[#D2FF00] px-3 py-2.5 text-sm font-bold text-white outline-none"
                />
              </label>
            </div>
          )}

          {/* Mandatory Engineering Advisory Banner */}
          <div className="rounded-xl border border-[#FFB800]/45 bg-[#FFB800]/10 p-3 flex items-start gap-2.5 text-[11px] text-[#FFB800]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="font-sans leading-relaxed text-amber-200/95">
              Reference estimate only — actual torque varies with plating, thread cleanliness, washer friction, and aluminum vs. steel bosses. Always follow the factory workshop manual (and never reuse torque-to-yield stretch bolts).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TorqueCalculatorModal;
