"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Radio, Send, X, AlertTriangle, Clock, Loader2 } from "lucide-react";
import { ApiError, askPitWall, PitWallPartContext } from "@/lib/api";

export interface PitWallDrawerProps {
  open: boolean;
  onClose: () => void;
  carSlug: string;
  carName: string;
  activePart: PitWallPartContext | null;
  onClearPartContext: () => void;
}

interface MessageEntry {
  id: string;
  role: "user" | "engineer" | "status";
  text: string;
  meta?: string;
  tone?: "default" | "warn" | "rate" | "offline";
}

export function PitWallDrawer({
  open,
  onClose,
  carSlug,
  carName,
  activePart,
  onClearPartContext,
}: PitWallDrawerProps) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<MessageEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Clear stale messages when switching vehicles
  useEffect(() => {
    setMessages([]);
    setQuestion("");
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsLoading(false);
  }, [carSlug]);

  // Close on Escape and focus input when opened
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open, onClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const starterPrompts = useMemo(() => {
    if (activePart?.name) {
      const partLabel = activePart.name;
      return [
        `Why is ${activePart.material || "this material"} specified for ${partLabel}?`,
        `Check the fastener and torque specification for ${partLabel} (${activePart.part_number || "selected part"}).`,
        `What aerodynamic, thermal, or cooling role does ${partLabel} serve on track?`,
      ];
    }
    return [
      `Summarize the key lightweight material choices on the ${carName}.`,
      `Which high-load fasteners and torque specs require the strictest inspection on track?`,
      `Explain the primary aero and thermal cooling architecture of the ${carName}.`,
    ];
  }, [activePart, carName]);

  const submitQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (trimmed.length < 3 || isLoading) return;

    const userMsg: MessageEntry = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      meta: activePart?.part_number ? `CTX: ${activePart.part_number}` : "CTX: CHASSIS-WIDE",
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await askPitWall(
        carSlug,
        {
          question: trimmed,
          part_context: activePart || undefined,
        },
        controller.signal
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "engineer",
          text: res.answer,
          meta: `${res.model.toUpperCase()} • ${res.grounded_part_count} DB PARTS GROUNDED`,
        },
      ]);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 503) {
          setMessages((prev) => [
            ...prev,
            {
              id: `s-${Date.now()}`,
              role: "status",
              tone: "warn",
              meta: "HTTP 503 // UNCONFIGURED",
              text: "AI Pit-Wall is not configured on this server (missing GEMINI_API_KEY).",
            },
          ]);
        } else if (err.status === 429) {
          setMessages((prev) => [
            ...prev,
            {
              id: `s-${Date.now()}`,
              role: "status",
              tone: "rate",
              meta: "HTTP 429 // RATE LIMITED",
              text: err.message || "Rate limit reached (max 10 queries/min). Wait a moment before retrying.",
            },
          ]);
        } else if (err.status === 422 || err.status === 404) {
          setMessages((prev) => [
            ...prev,
            {
              id: `s-${Date.now()}`,
              role: "status",
              tone: "warn",
              meta: `HTTP ${err.status}`,
              text: err.message,
            },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: `s-${Date.now()}`,
              role: "status",
              tone: "offline",
              meta: err.status ? `HTTP ${err.status} // UPSTREAM` : "OFFLINE / TIMEOUT",
              text: err.message || "Pit-Wall backend is unreachable or timed out.",
            },
          ]);
        }
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `s-${Date.now()}`,
            role: "status",
            tone: "offline",
            meta: "OFFLINE / TIMEOUT",
            text: "Unable to reach the Pit-Wall backend right now.",
          },
        ]);
      }
    } finally {
      abortRef.current = null;
      setIsLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="print-hide fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="MONOCOQUE AI Pit-Wall Engineering Assistant"
    >
      {/* Lightweight solid scrim (no heavy blur) */}
      <button
        type="button"
        aria-label="Close Pit-Wall drawer"
        onClick={onClose}
        className="flex-1 bg-black/65 cursor-default"
      />

      {/* Slide-over drawer panel */}
      <aside className="relative w-full max-w-md h-full bg-[#07090E] border-l border-white/10 shadow-2xl flex flex-col font-mono">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#0B0F17] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[#D2FF00] text-xs font-black tracking-wider uppercase">
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>AI PIT-WALL // ENGINEER</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate mt-0.5">
              {carName}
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

        {/* Active Context Badge */}
        <div className="px-5 py-3 border-b border-white/10 bg-[#090D15] shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-[10px] tabular-nums">
              {activePart ? (
                <div className="flex items-center gap-2 text-[#00E5FF]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] shrink-0" />
                  <span className="truncate font-bold">
                    ACTIVE CONTEXT: [{activePart.callout_number || "--"}] {activePart.name || "Part"}
                    {activePart.part_number ? ` · ${activePart.part_number}` : ""}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0" />
                  <span>ACTIVE CONTEXT: CHASSIS-WIDE</span>
                </div>
              )}
            </div>

            {activePart && (
              <button
                type="button"
                onClick={onClearPartContext}
                className="text-[10px] px-2 py-0.5 rounded bg-[#0D111A] border border-white/10 text-slate-400 hover:text-[#D2FF00] hover:border-[#D2FF00]/40 transition-colors cursor-pointer shrink-0"
              >
                CLEAR
              </button>
            )}
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 && !isLoading && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#0D111A]/95 border border-white/10 text-xs text-slate-300 font-sans leading-relaxed">
                Ask grounded engineering questions against this chassis&apos;s indexed DB specs, materials, fasteners, and aero architecture.
              </div>

              <div className="space-y-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                  Starter Prompts
                </div>
                {starterPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => submitQuestion(prompt)}
                    className="w-full text-left p-3 rounded-lg bg-[#0D111A]/95 border border-white/10 hover:border-[#D2FF00]/60 text-[11px] text-slate-200 hover:text-[#D2FF00] transition-colors cursor-pointer font-sans leading-snug"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.role === "user") {
              return (
                <div key={msg.id} className="space-y-1 flex flex-col items-end">
                  {msg.meta && (
                    <span className="text-[9px] text-slate-500 tabular-nums">{msg.meta}</span>
                  )}
                  <div className="max-w-[90%] rounded-xl px-3.5 py-2.5 bg-[#D2FF00]/10 border border-[#D2FF00]/35 text-xs text-white font-sans leading-relaxed">
                    {msg.text}
                  </div>
                </div>
              );
            }

            if (msg.role === "status") {
              const Icon = msg.tone === "rate" ? Clock : AlertTriangle;
              const borderColor =
                msg.tone === "warn"
                  ? "border-[#FFB800]/40 bg-[#FFB800]/10 text-[#FFB800]"
                  : msg.tone === "rate"
                  ? "border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF]"
                  : "border-white/15 bg-[#0D111A]/95 text-slate-300";

              return (
                <div key={msg.id} className={`rounded-xl border p-3.5 space-y-1.5 text-xs ${borderColor}`}>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase tabular-nums">
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{msg.meta || "STATUS"}</span>
                  </div>
                  <p className="font-sans leading-relaxed text-[12px] text-slate-200">
                    {msg.text}
                  </p>
                </div>
              );
            }

            return (
              <div key={msg.id} className="space-y-1">
                {msg.meta && (
                  <div className="flex items-center gap-1.5 text-[9px] text-[#D2FF00]/80 tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D2FF00]" />
                    <span>{msg.meta}</span>
                  </div>
                )}
                <div className="rounded-xl px-3.5 py-3 bg-[#0D111A]/95 border border-white/10 text-xs text-slate-200 font-sans leading-relaxed whitespace-pre-wrap">
                  {msg.text}
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="rounded-xl px-3.5 py-3 bg-[#0D111A]/95 border border-[#D2FF00]/30 flex items-center gap-2.5 text-xs text-[#D2FF00] tabular-nums">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>QUERYING ENGINEER...</span>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(question);
          }}
          className="px-5 py-4 border-t border-white/10 bg-[#0B0F17] space-y-2.5 shrink-0"
        >
          <textarea
            ref={inputRef}
            rows={2}
            maxLength={600}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitQuestion(question);
              }
            }}
            placeholder="Ask about material choice, torque spec, or aero role..."
            className="w-full resize-none rounded-xl bg-[#07090E] border border-white/15 focus:border-[#D2FF00] px-3 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 font-sans outline-none transition-colors"
          />

          <div className="flex items-center justify-between gap-2 text-[10px] tabular-nums">
            <span className="text-slate-500 min-w-[54px]">
              {question.trim().length}/600
            </span>

            <button
              type="submit"
              disabled={isLoading || question.trim().length < 3}
              className="px-3.5 py-1.5 rounded-lg bg-[#D2FF00] hover:bg-[#e2ff40] disabled:bg-[#1E2536] disabled:text-slate-500 text-black font-mono font-black text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-3 h-3" />
              <span>[ SEND ]</span>
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

export default PitWallDrawer;
