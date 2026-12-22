"use client";

import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Compass,
  Grid,
  Move
} from "lucide-react";
import { TargetCallout, AssemblyTier } from "@/lib/pins-data";
import { CarDetail } from "@/lib/api";
import { parseLengthMm } from "@/lib/export-dossier";

export interface BenchmarkCarMeta {
  name: string;
  badge: string;
  engine: string;
  power: string;
  redline: string;
  dryWeight: string;
  aeroBalance: string;
  defaultCutaway: string;
  cinematicHeroImageUrl?: string;
  knollingTeardownImageUrl?: string;
  subtitle?: string;
  engineSubtext?: string;
  dimensions: {
    wheelbase: string;
    trackFront: string;
    trackRear: string;
    overallLength: string;
    overallHeight: string;
  };
}

export type SubAssemblyStage = "chassis" | "powertrain" | "suspension";
export type KnollingTierFilter = "all" | AssemblyTier;

export interface BlueprintCanvasProps {
  carKey?: string;
  carInfo?: BenchmarkCarMeta;
  activeTier?: KnollingTierFilter;
  onTierChange?: (tier: KnollingTierFilter) => void;
  // Backward compatibility
  assemblyStage?: SubAssemblyStage;
  onAssemblyStageChange?: (stage: SubAssemblyStage) => void;
  pins?: TargetCallout[];
  selectedPinId?: number | null;
  onSelectPin?: (id: number) => void;
  hoveredPinId?: number | null;
  onHoverPin?: (id: number | null) => void;
  activePartId?: string | null;
  onHoverPart?: (id: string | null) => void;
  zoomLevel?: number;
  onZoomChange?: (zoom: number | ((prev: number) => number)) => void;
  panOffset?: { x: number; y: number };
  onPanChange?: (offset: { x: number; y: number } | ((prev: { x: number; y: number }) => { x: number; y: number })) => void;
  showGrid?: boolean;
  onToggleGrid?: () => void;
  caliperMeasurement?: boolean;
  onToggleCaliper?: () => void;
  glowColor?: "lime" | "papaya";
  // Backward compatibility
  carDetail?: CarDetail | null;
  selectedFastenerId?: number | null;
  onSelectFastener?: (id: number) => void;
}

const DEFAULT_CAR_META: BenchmarkCarMeta = {
  name: "PORSCHE 911 GT3 RS",
  subtitle: "992.1 Weissach Package Track Homologation",
  badge: "WEISSACH TRACK HOMOLOGATION",
  engine: "MA1.77 // 4.0L FLAT-6",
  engineSubtext: "Naturally Aspirated Direct Injection • Dry Sump",
  power: "525 PS (386 kW)",
  redline: "9,000 RPM",
  dryWeight: "1,450 kg (DIN)",
  aeroBalance: "860 kg @ 285 km/h",
  defaultCutaway: "/assets/porsche-gt3rs-knolling-teardown.jpg",
  cinematicHeroImageUrl: "/assets/porsche-gt3rs-hero.jpg",
  knollingTeardownImageUrl: "/assets/porsche-gt3rs-knolling-teardown.jpg",
  dimensions: {
    wheelbase: "2,457 mm",
    trackFront: "1,630 mm",
    trackRear: "1,580 mm",
    overallLength: "4,572 mm",
    overallHeight: "1,322 mm"
  }
};

export const LAYER_PILLS: { id: KnollingTierFilter; label: string }[] = [
  { id: "all", label: "[ALL PARTS]" },
  { id: "aero", label: "[AERO SHELL]" },
  { id: "monocoque", label: "[MONOCOQUE]" },
  { id: "powertrain", label: "[POWERTRAIN]" },
  { id: "brakes_gear", label: "[BRAKES & GEAR]" },
  { id: "hardware", label: "[HARDWARE]" },
];

export function BlueprintCanvas({
  carKey = "porsche-911-gt3-rs",
  carInfo = DEFAULT_CAR_META,
  activeTier: propActiveTier,
  onTierChange,
  onAssemblyStageChange,
  pins = [],
  selectedPinId = null,
  onSelectPin,
  hoveredPinId = null,
  onHoverPin,
  activePartId,
  onHoverPart,
  zoomLevel: propZoom,
  onZoomChange,
  panOffset: propPan,
  onPanChange,
  showGrid: propGrid,
  onToggleGrid,
  caliperMeasurement: propCaliper,
  onToggleCaliper,
  glowColor = "lime",
  selectedFastenerId,
  onSelectFastener,
}: BlueprintCanvasProps) {
  // Internal state
  const [internalTier, setInternalTier] = useState<KnollingTierFilter>("all");
  const [internalZoom, setInternalZoom] = useState(1);
  const [internalPan, setInternalPan] = useState({ x: 0, y: 0 });
  const [internalGrid, setInternalGrid] = useState(true);
  const [internalCaliper, setInternalCaliper] = useState(false);
  const [internalSelectedId, setInternalSelectedId] = useState<number | null>(null);

  const activeTier = propActiveTier !== undefined ? propActiveTier : internalTier;
  const setTier = (tier: KnollingTierFilter) => {
    if (onTierChange) onTierChange(tier);
    else setInternalTier(tier);

    // Map tier back to legacy assemblyStage if handler provided
    if (onAssemblyStageChange) {
      if (tier === "powertrain") onAssemblyStageChange("powertrain");
      else if (tier === "brakes_gear") onAssemblyStageChange("suspension");
      else onAssemblyStageChange("chassis");
    }
  };

  const zoom = propZoom !== undefined ? propZoom : internalZoom;
  const setZoom = onZoomChange || setInternalZoom;

  const pan = propPan !== undefined ? propPan : internalPan;
  const setPan = onPanChange || setInternalPan;

  const isGridOn = propGrid !== undefined ? propGrid : internalGrid;
  const toggleGrid = onToggleGrid || (() => setInternalGrid((g) => !g));

  const isCaliperOn = propCaliper !== undefined ? propCaliper : internalCaliper;
  const toggleCaliper = onToggleCaliper || (() => setInternalCaliper((c) => !c));

  const activeSelectedId = selectedPinId !== undefined ? selectedPinId : (selectedFastenerId || internalSelectedId);
  const handleSelect = (id: number) => {
    if (onSelectPin) onSelectPin(id);
    else if (onSelectFastener) onSelectFastener(id);
    else setInternalSelectedId(id);
  };

  // Draggable Datum Caliper handles (coordinates are % of the rendered image box)
  const [datumPoints, setDatumPoints] = useState<{ p1: { x: number; y: number }; p2: { x: number; y: number } }>({
    p1: { x: 22, y: 72 },
    p2: { x: 78, y: 72 }
  });
  const [draggingDatum, setDraggingDatum] = useState<"p1" | "p2" | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);

  // Pan dragging & viewport focus state
  const [isPanning, setIsPanning] = useState(false);
  const [isViewportFocused, setIsViewportFocused] = useState(false);
  const isViewportFocusedRef = useRef(false);
  const activePanPointerIdRef = useRef<number | null>(null);
  const panStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const imageFrameRef = useRef<HTMLDivElement>(null);
  const renderedImageRef = useRef<HTMLDivElement>(null);

  // rAF throttling refs for pointer move
  const rafIdRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<{
    clientX: number;
    clientY: number;
    mode: "hover" | "pan" | "datum";
    datumKey?: "p1" | "p2";
  } | null>(null);

  // Rendered image dimensions (object-contain calibration)
  const [frameSize, setFrameSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [imageNaturalSize, setImageNaturalSize] = useState<{ width: number; height: number }>({
    width: 16,
    height: 9
  });

  useEffect(() => {
    isViewportFocusedRef.current = isViewportFocused;
  }, [isViewportFocused]);

  useEffect(() => {
    const el = imageFrameRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setFrameSize({ width: rect.width, height: rect.height });
    };
    updateSize();

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setFrameSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  // Non-passive wheel zoom: only intercepts Ctrl/Meta+scroll or when viewport is actively focused
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey && !isViewportFocusedRef.current) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      setZoom((prev) => {
        const next = Math.min(3.0, Math.max(0.6, Number((prev + delta).toFixed(2))));
        return next;
      });
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [setZoom]);

  // Vehicle Knolling teardown photo selection
  const primaryKnollingImage = useMemo(() => {
    if (carInfo?.knollingTeardownImageUrl) {
      return carInfo.knollingTeardownImageUrl;
    }
    if (carInfo?.defaultCutaway && carInfo.defaultCutaway.includes("knolling-teardown")) {
      return carInfo.defaultCutaway;
    }
    const key = (carKey || "").toLowerCase();
    if (key.includes("bmw") || key.includes("m4") || key.includes("csl") || key.includes("g82")) {
      return "/assets/bmw-m4-knolling-teardown.jpg";
    }
    if (key.includes("mclaren") || key.includes("f1") || key.includes("xp5")) {
      return "/assets/mclaren-f1-knolling-teardown.jpg";
    }
    if (key.includes("golf") || key.includes("vw") || key.includes("volkswagen")) {
      return "/assets/vw-golfr-knolling-teardown.jpg";
    }
    if (key.includes("ferrari") || key.includes("f40")) {
      return "/assets/ferrari-f40-knolling-teardown.jpg";
    }
    if (key.includes("skyline") || key.includes("r34") || key.includes("gtr") || key.includes("nissan")) {
      return "/assets/skyline-r34-knolling-teardown.jpg";
    }
    // Default: Porsche 911 GT3 RS knolling teardown
    return "/assets/porsche-gt3rs-knolling-teardown.jpg";
  }, [carKey, carInfo?.knollingTeardownImageUrl, carInfo?.defaultCutaway]);

  // Vehicle Assembled Hero photo selection
  const assembledHeroImage = useMemo(() => {
    if (carInfo?.cinematicHeroImageUrl) {
      return carInfo.cinematicHeroImageUrl;
    }
    const key = (carKey || "").toLowerCase();
    if (key.includes("bmw") || key.includes("m4") || key.includes("csl") || key.includes("g82")) {
      return "/assets/bmw-m4-hero.jpg";
    }
    if (key.includes("mclaren") || key.includes("f1") || key.includes("xp5")) {
      return "/assets/mclaren-f1-hero.jpg";
    }
    if (key.includes("golf") || key.includes("vw") || key.includes("volkswagen")) {
      return "/assets/vw-golfr-hero.jpg";
    }
    if (key.includes("ferrari") || key.includes("f40")) {
      return "/assets/ferrari-f40-hero.jpg";
    }
    if (key.includes("skyline") || key.includes("r34") || key.includes("gtr") || key.includes("nissan")) {
      return "/assets/skyline-r34-hero.jpg";
    }
    return "/assets/porsche-gt3rs-hero.jpg";
  }, [carKey, carInfo?.cinematicHeroImageUrl]);

  const [showAssembledChassis, setShowAssembledChassis] = useState(false);
  const [currentKnollingSrc, setCurrentKnollingSrc] = useState<string>(primaryKnollingImage);
  const [currentHeroSrc, setCurrentHeroSrc] = useState<string>(assembledHeroImage);

  useEffect(() => {
    setCurrentKnollingSrc(primaryKnollingImage);
  }, [primaryKnollingImage]);

  useEffect(() => {
    setCurrentHeroSrc(assembledHeroImage);
  }, [assembledHeroImage]);

  const handleImageError = () => {
    if (showAssembledChassis) {
      setCurrentHeroSrc(currentKnollingSrc);
    } else {
      setCurrentKnollingSrc("/assets/bmw-m4-knolling-teardown.jpg");
    }
  };

  const activeDisplaySrc = showAssembledChassis ? currentHeroSrc : currentKnollingSrc;

  // Compute exact rendered image content rect inside object-contain box
  const renderedRect = useMemo(() => {
    const fw = frameSize.width;
    const fh = frameSize.height;
    if (fw <= 0 || fh <= 0) {
      return { width: 1000, height: 562.5, left: 0, top: 0 };
    }
    const frameAspect = fw / fh;
    const imgAspect =
      imageNaturalSize.width > 0 && imageNaturalSize.height > 0
        ? imageNaturalSize.width / imageNaturalSize.height
        : 16 / 9;

    if (imgAspect > frameAspect) {
      const width = fw;
      const height = fw / imgAspect;
      return { width, height, left: 0, top: (fh - height) / 2 };
    }
    const height = fh;
    const width = fh * imgAspect;
    return { width, height, left: (fw - width) / 2, top: 0 };
  }, [frameSize, imageNaturalSize]);

  // Flush rAF-throttled pointer updates
  const flushPointerUpdate = useCallback(() => {
    rafIdRef.current = null;
    const pending = pendingPointerRef.current;
    if (!pending) return;
    pendingPointerRef.current = null;

    if (renderedImageRef.current) {
      const rect = renderedImageRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const x = Math.max(0, Math.min(100, ((pending.clientX - rect.left) / rect.width) * 100));
        const y = Math.max(0, Math.min(100, ((pending.clientY - rect.top) / rect.height) * 100));
        const cur = { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
        setCursorCoords(cur);

        if (pending.mode === "datum" && pending.datumKey) {
          const key = pending.datumKey;
          setDatumPoints((prev) => ({
            ...prev,
            [key]: cur
          }));
          return;
        }
      }
    }

    if (pending.mode === "pan") {
      const dx = pending.clientX - panStartRef.current.x;
      const dy = pending.clientY - panStartRef.current.y;
      panStartRef.current = { x: pending.clientX, y: pending.clientY };
      setPan((prev: { x: number; y: number }) => ({
        x: prev.x + dx,
        y: prev.y + dy
      }));
    }
  }, [setPan]);

  const schedulePointerUpdate = useCallback(
    (clientX: number, clientY: number, mode: "hover" | "pan" | "datum", datumKey?: "p1" | "p2") => {
      pendingPointerRef.current = { clientX, clientY, mode, datumKey };
      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(flushPointerUpdate);
      }
    },
    [flushPointerUpdate]
  );

  // Viewport Pointer Events (pan + cursor readout)
  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (draggingDatum) return;
    setIsViewportFocused(true);
    setIsPanning(true);
    activePanPointerIdRef.current = e.pointerId;
    panStartRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingDatum) {
      schedulePointerUpdate(e.clientX, e.clientY, "datum", draggingDatum);
      return;
    }
    if (isPanning && activePanPointerIdRef.current === e.pointerId) {
      schedulePointerUpdate(e.clientX, e.clientY, "pan");
      return;
    }
    schedulePointerUpdate(e.clientX, e.clientY, "hover");
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePanPointerIdRef.current === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already released
      }
      activePanPointerIdRef.current = null;
    }
    setIsPanning(false);
    if (draggingDatum) setDraggingDatum(null);
  };

  const handleViewportPointerLeave = () => {
    if (!isPanning && !draggingDatum) {
      setCursorCoords(null);
      setIsViewportFocused(false);
    }
  };

  // Datum Handle Pointer Events (mouse, trackpad, touch)
  const handleDatumPointerDown = (key: "p1" | "p2") => (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setDraggingDatum(key);
    setIsPanning(false);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDatumPointerMove = (key: "p1" | "p2") => (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingDatum !== key) return;
    e.stopPropagation();
    schedulePointerUpdate(e.clientX, e.clientY, "datum", key);
  };

  const handleDatumPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }
    setDraggingDatum(null);
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Active vehicle overall length calibration
  const parsedOverallLength = useMemo(
    () => parseLengthMm(carInfo?.dimensions?.overallLength),
    [carInfo?.dimensions?.overallLength]
  );

  // Caliper readout calibrated against actual rendered image bounding box
  const caliperReadout = useMemo(() => {
    const dxPx = ((datumPoints.p2.x - datumPoints.p1.x) / 100) * renderedRect.width;
    const dyPx = ((datumPoints.p2.y - datumPoints.p1.y) / 100) * renderedRect.height;
    const hypotPx = Math.hypot(dxPx, dyPx);
    const ratioOfWidth = renderedRect.width > 0 ? hypotPx / renderedRect.width : 0;

    if (showAssembledChassis) {
      const mm = (ratioOfWidth * parsedOverallLength.mm).toFixed(1);
      const estTag = parsedOverallLength.isEstimated ? " [EST]" : "";
      return `CALIPER SPAN: ${mm} MM (±0.05 MM REF)${estTag}`;
    }

    const pct = (ratioOfWidth * 100).toFixed(1);
    return `CALIPER SPAN: ${pct}% LAYOUT REF`;
  }, [datumPoints, renderedRect, showAssembledChassis, parsedOverallLength]);

  return (
    <div className="relative w-full rounded-2xl border border-[#1E2536] bg-[#090B10] overflow-hidden shadow-2xl flex flex-col select-none">
      {/* 1. TOP TOOLBAR: LAYER ISOLATION PILLS & CAD UTILITIES */}
      <div className="print-hide px-4 sm:px-6 py-3 border-b border-[#1E2536] bg-[#0A0D15]/95 flex flex-wrap items-center justify-between gap-3 font-mono z-30">
        {/* Layer Isolation Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0E131E] border border-[#1E2536] overflow-x-auto scrollbar-none max-w-full">
          {LAYER_PILLS.map((pill) => {
            const isActive = activeTier === pill.id;
            return (
              <button
                key={pill.id}
                onClick={() => setTier(pill.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold tracking-wider transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  isActive
                    ? "bg-[#D2FF00] text-black shadow-[0_0_14px_rgba(210,255,0,0.5)] font-black"
                    : "text-[#8A95A8] hover:text-white hover:bg-[#151D2D]"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* CAD Canvas Tools: Caliper, Grid & Controls */}
        <div className="flex items-center gap-2 text-xs">
          {/* Caliper Toggle */}
          <button
            onClick={toggleCaliper}
            className={`px-3 py-1.5 rounded-lg border font-mono font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
              isCaliperOn
                ? "bg-[#FF8000] text-black border-[#FF8000] shadow-[0_0_15px_rgba(255,128,0,0.4)]"
                : "bg-[#0E131E] border-[#222A3B] text-[#A6B2C4] hover:border-[#FF8000] hover:text-[#FF8000]"
            }`}
            title="Toggle Datum Caliper Measurement"
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CALIPER</span>
            <span>{isCaliperOn ? "[ON]" : "[OFF]"}</span>
          </button>

          {/* Grid Toggle */}
          <button
            onClick={toggleGrid}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] border transition-colors cursor-pointer flex items-center gap-1 ${
              isGridOn ? "bg-[#161D2C] text-[#D2FF00] border-[#D2FF00]/40" : "text-[#637085] border-[#1C2230]"
            }`}
            title="Toggle CAD Grid"
          >
            <Grid className="w-3 h-3" />
            <span className="hidden md:inline">GRID</span>
          </button>

          {/* Smooth Zoom Controls */}
          <div className="flex items-center gap-1 bg-[#0E131E] border border-[#1E2536] p-0.5 rounded-lg">
            <button
              onClick={() => setZoom((z) => Math.min(z + 0.25, 3.0))}
              className="p-1.5 rounded text-[#8A95A8] hover:text-white hover:bg-[#182030] cursor-pointer transition-colors"
              title="Zoom In (+25%)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <span className="px-1 text-[10px] text-[#A6B2C4] font-bold min-w-[42px] text-center tabular-nums font-mono">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.max(z - 0.25, 0.6))}
              className="p-1.5 rounded text-[#8A95A8] hover:text-white hover:bg-[#182030] cursor-pointer transition-colors"
              title="Zoom Out (-25%)"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleResetView}
              className="p-1.5 rounded text-[#8A95A8] hover:text-white hover:bg-[#182030] cursor-pointer transition-colors"
              title="Reset Zoom & Pan"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. EXPLODED ISOMETRIC KNOLLING VIEWPORT */}
      <div
        ref={viewportRef}
        tabIndex={0}
        onFocus={() => setIsViewportFocused(true)}
        onBlur={() => setIsViewportFocused(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setIsViewportFocused(false);
            e.currentTarget.blur();
          }
        }}
        className={`relative w-full aspect-video min-h-[380px] sm:min-h-[500px] max-h-[740px] overflow-hidden bg-[#07090E] flex items-center justify-center cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D2FF00]/60 ${
          isCaliperOn || zoom > 1 || draggingDatum || isPanning ? "touch-none" : "touch-pan-y"
        }`}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
        onPointerLeave={handleViewportPointerLeave}
      >
        {/* Subtle CAD 40px Measurement Grid */}
        {isGridOn && (
          <div
            className="absolute inset-0 pointer-events-none z-10"
            style={{
              backgroundImage: `
                linear-gradient(to right, rgba(148, 163, 184, 0.04) 1px, transparent 1px),
                linear-gradient(to bottom, rgba(148, 163, 184, 0.04) 1px, transparent 1px)
              `,
              backgroundSize: "40px 40px",
            }}
          />
        )}

        {/* Dark-room Radial Vignette */}
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_55%,rgba(4,6,10,0.85)_100%)] z-15" />

        {/* Tier Boundary Guide Badges on Canvas Margin */}
        <div className="absolute left-4 top-0 bottom-0 pointer-events-none z-20 flex flex-col justify-between py-6 font-mono text-[9px] text-[#55647A] tracking-wider select-none">
          <div className="flex items-center gap-1.5 bg-[#090C12]/80 px-2 py-1 rounded border border-[#1A2234]">
            <span className={`w-1.5 h-1.5 rounded-full ${activeTier === "aero" ? "bg-[#D2FF00]" : "bg-[#55647A]"}`} />
            <span>01. AERO SHELL & BODY PANELS</span>
          </div>
          <div className="flex items-center gap-1.5 bg-[#090C12]/80 px-2 py-1 rounded border border-[#1A2234]">
            <span className={`w-1.5 h-1.5 rounded-full ${activeTier === "monocoque" ? "bg-[#D2FF00]" : "bg-[#55647A]"}`} />
            <span>02. STRUCTURAL MONOCOQUE / UNIBODY</span>
          </div>
          <div className="flex items-center gap-1.5 bg-[#090C12]/80 px-2 py-1 rounded border border-[#1A2234]">
            <span className={`w-1.5 h-1.5 rounded-full ${activeTier === "powertrain" ? "bg-[#D2FF00]" : "bg-[#55647A]"}`} />
            <span>03. POWERTRAIN & DRIVETRAIN</span>
          </div>
          <div className="flex items-center gap-1.5 bg-[#090C12]/80 px-2 py-1 rounded border border-[#1A2234]">
            <span className={`w-1.5 h-1.5 rounded-full ${activeTier === "brakes_gear" || activeTier === "hardware" ? "bg-[#D2FF00]" : "bg-[#55647A]"}`} />
            <span>04. SUSPENSION, BRAKES & HARDWARE</span>
          </div>
        </div>

        {/* Floating Preview Pill in Top-Right Corner */}
        <div className="print-hide absolute top-4 right-4 z-30 flex items-center gap-2">
          <button
            onClick={() => setShowAssembledChassis((prev) => !prev)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-2 border shadow-2xl transition-all cursor-pointer ${
              showAssembledChassis
                ? "bg-[#D2FF00] text-black border-[#D2FF00] shadow-[0_0_20px_rgba(210,255,0,0.45)] scale-105"
                : "bg-[#0D111A]/95 hover:bg-[#121824] text-white hover:text-[#D2FF00] border-[#1E2536] hover:border-[#D2FF00]"
            }`}
            title="Toggle between assembled chassis and knolling teardown"
          >
            <span>{showAssembledChassis ? "VIEW KNOLLING TEARDOWN" : "VIEW ASSEMBLED CHASSIS"}</span>
          </button>
        </div>

        {/* Floating Zoom & Reset Overlay Buttons (Bottom Right of Viewport) */}
        <div className="print-hide absolute bottom-4 right-4 z-30 flex items-center gap-1.5 bg-[#0D111A]/95 border border-[#1E2536] p-1.5 rounded-xl shadow-2xl">
          <button
            onClick={() => setZoom((z) => Math.min(Number((z + 0.25).toFixed(2)), 3.0))}
            className="p-1.5 rounded-lg bg-[#141B28] hover:bg-[#D2FF00] hover:text-black text-[#A6B2C4] font-mono text-xs font-bold transition-all cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(Number((z - 0.25).toFixed(2)), 0.6))}
            className="p-1.5 rounded-lg bg-[#141B28] hover:bg-[#D2FF00] hover:text-black text-[#A6B2C4] font-mono text-xs font-bold transition-all cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={handleResetView}
            className="p-1.5 rounded-lg bg-[#141B28] hover:bg-[#D2FF00] hover:text-black text-[#A6B2C4] font-mono text-xs font-bold transition-all cursor-pointer"
            title="Reset View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Pinned Caliper Readout Badge (stays legible while zoomed/panned) */}
        {isCaliperOn && (
          <div className="print-hide absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/95 border border-[#FF8000] text-[#FF8000] font-mono font-bold text-[11px] sm:text-xs shadow-2xl flex items-center gap-2 pointer-events-none whitespace-nowrap tabular-nums">
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>{caliperReadout}</span>
          </div>
        )}

        {/* 3. TRANSFORM CONTAINER: ZOOM & PAN WITH ISOMETRIC TEARDOWN PHOTO */}
        <div
          className="relative w-full h-full flex items-center justify-center transition-transform duration-75 ease-out z-10"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          <div
            ref={imageFrameRef}
            className="relative w-full max-w-5xl aspect-video max-h-full flex items-center justify-center"
          >
            {/* Exploded Teardown Photography / Assembled Hero Photo */}
            <Image
              src={activeDisplaySrc}
              alt={
                showAssembledChassis
                  ? `${carInfo.name} Cinematic Fully Assembled Chassis`
                  : `${carInfo.name} Exploded Mechanical Teardown Knolling`
              }
              fill
              priority
              sizes="(max-width: 1400px) 100vw, 1200px"
              onError={handleImageError}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setImageNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
                }
              }}
              className="object-contain filter drop-shadow-[0_20px_40px_rgba(0,0,0,0.95)] pointer-events-none transition-all duration-300"
            />

            {/* Rendered Image Bounding Box for Caliper Overlay (preserves aspect ratio & tracks zoom/pan) */}
            <div
              ref={renderedImageRef}
              className="absolute pointer-events-none z-25"
              style={{
                left: `${renderedRect.left}px`,
                top: `${renderedRect.top}px`,
                width: `${renderedRect.width}px`,
                height: `${renderedRect.height}px`,
              }}
            >
              {isCaliperOn && (
                <>
                  <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible">
                    <line
                      x1={`${datumPoints.p1.x}%`}
                      y1={`${datumPoints.p1.y}%`}
                      x2={`${datumPoints.p2.x}%`}
                      y2={`${datumPoints.p2.y}%`}
                      stroke="#FF8000"
                      strokeWidth={2 / zoom}
                      strokeDasharray={`${4 / zoom} ${4 / zoom}`}
                      className="opacity-95"
                    />
                  </svg>

                  {/* Datum A Handle (min 32x32 touch hit area) */}
                  <div
                    role="slider"
                    aria-label="Caliper datum point A"
                    aria-valuenow={Math.round(datumPoints.p1.x)}
                    onPointerDown={handleDatumPointerDown("p1")}
                    onPointerMove={handleDatumPointerMove("p1")}
                    onPointerUp={handleDatumPointerUp}
                    onPointerCancel={handleDatumPointerUp}
                    style={{
                      left: `${datumPoints.p1.x}%`,
                      top: `${datumPoints.p1.y}%`,
                      transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                    }}
                    className="absolute min-w-[32px] min-h-[32px] flex items-center justify-center cursor-grab active:cursor-grabbing z-40 pointer-events-auto touch-none"
                  >
                    <div className="w-6 h-6 rounded-full bg-[#D2FF00] text-black flex items-center justify-center shadow-[0_0_15px_#D2FF00] border-2 border-white font-bold text-[9px]">
                      <Move className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Datum B Handle (min 32x32 touch hit area) */}
                  <div
                    role="slider"
                    aria-label="Caliper datum point B"
                    aria-valuenow={Math.round(datumPoints.p2.x)}
                    onPointerDown={handleDatumPointerDown("p2")}
                    onPointerMove={handleDatumPointerMove("p2")}
                    onPointerUp={handleDatumPointerUp}
                    onPointerCancel={handleDatumPointerUp}
                    style={{
                      left: `${datumPoints.p2.x}%`,
                      top: `${datumPoints.p2.y}%`,
                      transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                    }}
                    className="absolute min-w-[32px] min-h-[32px] flex items-center justify-center cursor-grab active:cursor-grabbing z-40 pointer-events-auto touch-none"
                  >
                    <div className="w-6 h-6 rounded-full bg-[#FF8000] text-black flex items-center justify-center shadow-[0_0_15px_#FF8000] border-2 border-white font-bold text-[9px]">
                      <Move className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 4. CLEAN 24PX CIRCULAR NUMBERED BADGES (ZERO TEXT ON CANVAS - HIDDEN IN ASSEMBLED VIEW) */}
            {!showAssembledChassis &&
              pins.map((callout) => {
                const isSelected = activeSelectedId === callout.id;
                const isHovered = hoveredPinId === callout.id;
                const isPartActive =
                  (activePartId !== undefined && activePartId !== null) &&
                  (callout.num === activePartId || String(callout.id) === activePartId);
                const isIlluminated = isSelected || isHovered || isPartActive;

                // Layer Isolation: Dim pins not belonging to active tier
                const isTierMatch = activeTier === "all" || callout.tier === activeTier;

                const isPapaya = glowColor === "papaya" && isSelected;
                const pingColor = isPapaya ? "bg-[#FF8000]" : "bg-[#D2FF00]";
                const activeBorderColor = isPapaya ? "border-[#FF8000]" : "border-[#D2FF00]";
                const shadowGlow = isPapaya
                  ? "shadow-[0_0_20px_#FF8000]"
                  : "shadow-[0_0_20px_#D2FF00]";

                return (
                  <div
                    key={callout.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelect(callout.id);
                    }}
                    onMouseEnter={() => {
                      if (onHoverPart) onHoverPart(callout.num);
                      if (onHoverPin) onHoverPin(callout.id);
                    }}
                    onMouseLeave={() => {
                      if (onHoverPart) onHoverPart(null);
                      if (onHoverPin) onHoverPin(null);
                    }}
                    style={{
                      left: `${callout.x_percent}%`,
                      top: `${callout.y_percent}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group transition-all duration-200 ${
                      isIlluminated ? "z-40 scale-110" : "z-30"
                    } ${
                      isTierMatch
                        ? "opacity-100 scale-100"
                        : "opacity-25 scale-90 pointer-events-none"
                    }`}
                    title={`${callout.num}. ${callout.name}`}
                  >
                    {/* Pulsing Radar Ring on Select, Hover, or Part Active */}
                    <span
                      className={`absolute -inset-2.5 rounded-full pointer-events-none transition-all ${
                        isIlluminated
                          ? `animate-ping opacity-85 ${pingColor}`
                          : `opacity-0 group-hover:opacity-60 group-hover:animate-ping ${pingColor}`
                      }`}
                    />

                    {/* Active Pulsing Halo Ring on Hover/Select/Part Active */}
                    {isIlluminated && (
                      <span
                        className={`absolute -inset-3.5 rounded-full pointer-events-none animate-pulse border-2 ${
                          isPapaya
                            ? "border-[#FF8000] shadow-[0_0_20px_#FF8000]"
                            : "border-[#D2FF00] shadow-[0_0_25px_#D2FF00]"
                        }`}
                      />
                    )}

                    {/* Clean 24px Circular Numbered Badge (Zero text clutter) */}
                    <div
                      className={`relative flex items-center justify-center w-6 h-6 rounded-full transition-all duration-200 ${
                        isIlluminated
                          ? isPapaya
                            ? `bg-[#FF8000] text-black ${shadowGlow} scale-125 border-2 border-white font-black ring-4 ring-[#FF8000]/60`
                            : `bg-[#D2FF00] text-black ${shadowGlow} scale-125 border-2 border-white font-black ring-4 ring-[#D2FF00]/60`
                          : `bg-[#090B10] border ${activeBorderColor} text-[#D2FF00] hover:scale-120 hover:bg-[#D2FF00] hover:text-black font-bold shadow-lg`
                      }`}
                    >
                      <span className="text-[10px] font-mono leading-none select-none font-black">
                        {callout.num}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {/* 5. CANVAS FOOTER STATUS STRIP */}
      <div className="px-5 py-2.5 bg-[#080B10] border-t border-[#1E2536] flex flex-wrap items-center justify-between text-[11px] font-mono text-[#63758D]">
        <div className="flex items-center gap-2">
          <span className={`w-1.5 h-1.5 rounded-full ${showAssembledChassis ? "bg-cyan-400" : "bg-[#D2FF00]"}`} />
          <span className="text-white font-bold">
            {showAssembledChassis
              ? "MONOCOQUE SHOWROOM SPEC // ASSEMBLED CHASSIS"
              : "MONOCOQUE EXPLODED MECHANICAL TEARDOWN"}
          </span>
          <span className="text-[#3A475C]">•</span>
          <span>{showAssembledChassis ? "STUDIO HIGH-RES PHOTOGRAPHY" : "ISO 7200 KNOLLING CAD SPECIFICATION"}</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[10px] tabular-nums font-mono">
          <span>DATUM: <span className="text-cyan-400 font-bold inline-block min-w-[78px]">{cursorCoords ? `${cursorCoords.x.toFixed(1)}%, ${cursorCoords.y.toFixed(1)}%` : "CALIBRATED"}</span></span>
          <span>STAGE: <span className="text-[#D2FF00] font-bold uppercase">{showAssembledChassis ? "SHOWROOM" : activeTier}</span></span>
          <span>PINS: <span className="text-white font-bold">{pins.length}</span></span>
          <span className="hidden lg:inline text-[#4B5B73]">CTRL+SCROLL TO ZOOM</span>
        </div>
      </div>
    </div>
  );
}

export default BlueprintCanvas;
