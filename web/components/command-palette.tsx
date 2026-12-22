"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Car, ArrowLeftRight, Compass, CornerDownLeft, X } from "lucide-react";
import { VEHICLE_ROSTER } from "@/data/vehicle-roster";

const OPEN_EVENT = "monocoque:open-command-palette";

export function openCommandPalette(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT));
  }
}

interface PaletteItem {
  id: string;
  group: "VEHICLES" | "MATCHUPS" | "NAVIGATION";
  title: string;
  subtitle: string;
  badge: string;
  href: string;
  keywords: string;
}

const PALETTE_ITEMS: PaletteItem[] = [
  ...VEHICLE_ROSTER.map((car) => ({
    id: `car-${car.slug}`,
    group: "VEHICLES" as const,
    title: `${car.brand} ${car.model}`,
    subtitle: `${car.engineBlockCode} · ${car.output}`,
    badge: `${car.year}`,
    href: `/car/${car.slug}`,
    keywords: `${car.brand} ${car.model} ${car.trim} ${car.slug} ${car.engineBlockCode} ${car.homologationTag} ${car.layout}`,
  })),
  {
    id: "compare-hub",
    group: "MATCHUPS",
    title: "Compare Terminal (M4 CSL vs GT3 RS)",
    subtitle: "Head-to-head telemetry bars & knolling teardown toggle",
    badge: "COMPARE",
    href: "/compare?a=bmw-m4-csl&b=porsche-911-gt3-rs",
    keywords: "compare vs matchup head to head delta terminal bmw m4 csl porsche gt3 rs",
  },
  ...VEHICLE_ROSTER.filter((car) => car.slug !== "bmw-m4-csl").map((car) => ({
    id: `vs-${car.slug}`,
    group: "MATCHUPS" as const,
    title: `BMW M4 CSL vs ${car.brand} ${car.model}`,
    subtitle: `Direct delta matrix & normalized telemetry`,
    badge: "VS",
    href: `/compare?a=bmw-m4-csl&b=${car.slug}`,
    keywords: `compare vs m4 csl bmw ${car.brand} ${car.model} ${car.slug} matchup`,
  })),
  {
    id: "nav-home",
    group: "NAVIGATION",
    title: "Home — MONOCOQUE Terminal",
    subtitle: "Return to hero & engineering dispatch",
    badge: "HOME",
    href: "/",
    keywords: "home index hero start dispatch",
  },
  {
    id: "nav-deck",
    group: "NAVIGATION",
    title: "Vehicle Roster Deck",
    subtitle: "Browse all 6 homologated chassis cards",
    badge: "DECK",
    href: "/#vehicle-cad-deck",
    keywords: "deck roster catalog vehicles search filter",
  },
];

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target.isContentEditable
  );
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!open && isEditableElement(e.target)) return;
        e.preventDefault();
        setOpen((prev) => !prev);
        return;
      }
      if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
      }
    };

    const handleOpenEvent = () => {
      setOpen(true);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener(OPEN_EVENT, handleOpenEvent);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener(OPEN_EVENT, handleOpenEvent);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PALETTE_ITEMS;
    const tokens = q.split(/\s+/).filter(Boolean);
    return PALETTE_ITEMS.filter((item) => {
      const haystack = `${item.title} ${item.subtitle} ${item.keywords} ${item.group}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-palette-idx="${activeIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex]);

  const navigateTo = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredItems.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredItems.length === 0) return;
      setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredItems[activeIndex];
      if (target) navigateTo(target.href);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  if (!open) return null;

  const groups: Array<"VEHICLES" | "MATCHUPS" | "NAVIGATION"> = [
    "VEHICLES",
    "MATCHUPS",
    "NAVIGATION",
  ];

  let flatIdx = -1;

  return (
    <div
      className="print-hide fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="MONOCOQUE Command Palette"
    >
      {/* Solid scrim */}
      <button
        type="button"
        aria-label="Close command palette"
        onClick={() => setOpen(false)}
        className="fixed inset-0 bg-black/75 cursor-default"
      />

      {/* Modal */}
      <div className="relative w-full max-w-xl bg-[#07090E] border border-white/15 rounded-2xl shadow-2xl overflow-hidden font-mono flex flex-col max-h-[72vh]">
        {/* Search bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10 bg-[#0B0F17]">
          <Search className="w-4 h-4 text-[#D2FF00] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to vehicle, matchup, or engine code..."
            className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-slate-500 outline-none font-mono"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded bg-[#0D111A] border border-white/10 text-slate-400 hover:text-white hover:border-[#D2FF00]/50 cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} className="overflow-y-auto py-2 px-2 space-y-3">
          {filteredItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              NO MATCHING CHASSIS OR COMMANDS
            </div>
          ) : (
            groups.map((group) => {
              const itemsInGroup = filteredItems.filter((item) => item.group === group);
              if (itemsInGroup.length === 0) return null;

              const GroupIcon =
                group === "VEHICLES"
                  ? Car
                  : group === "MATCHUPS"
                  ? ArrowLeftRight
                  : Compass;

              return (
                <div key={group} className="space-y-1">
                  <div className="px-2.5 py-1 flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-slate-500 uppercase">
                    <GroupIcon className="w-3 h-3 text-[#D2FF00]/70" />
                    <span>{group}</span>
                  </div>

                  {itemsInGroup.map((item) => {
                    flatIdx += 1;
                    const idx = flatIdx;
                    const isActive = idx === activeIndex;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-palette-idx={idx}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => navigateTo(item.href)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isActive
                            ? "bg-[#0D111A] border-[#D2FF00]/70 text-white"
                            : "bg-transparent border-transparent text-slate-300 hover:bg-[#0D111A]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {isActive && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#D2FF00] shrink-0" />
                            )}
                            <span className="text-xs font-bold truncate">{item.title}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate mt-0.5 tabular-nums">
                            {item.subtitle}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border tabular-nums ${
                              isActive
                                ? "border-[#D2FF00]/50 text-[#D2FF00] bg-[#D2FF00]/10"
                                : "border-white/10 text-slate-400 bg-[#0B0F17]"
                            }`}
                          >
                            {item.badge}
                          </span>
                          {isActive && (
                            <CornerDownLeft className="w-3 h-3 text-[#D2FF00]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2 border-t border-white/10 bg-[#0B0F17] flex items-center justify-between text-[10px] text-slate-500 tabular-nums">
          <div className="flex items-center gap-3">
            <span>↑↓ NAVIGATE</span>
            <span>↵ OPEN</span>
            <span>ESC CLOSE</span>
          </div>
          <span className="text-[#D2FF00]/80 font-bold">MONOCOQUE // CMD+K</span>
        </div>
      </div>
    </div>
  );
}

export default CommandPalette;
