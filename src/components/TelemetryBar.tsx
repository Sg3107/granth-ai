"use client";

import { Activity, Cpu, IndianRupee, Sparkles, Zap } from "lucide-react";
import type { TelemetryEntry } from "@/lib/types";

interface TelemetryBarProps {
  entries: TelemetryEntry[];
  apiConfigured: boolean;
}

export function TelemetryBar({ entries, apiConfigured }: TelemetryBarProps) {
  const totalCost = entries.reduce((sum, e) => sum + e.estimatedCostInr, 0);
  const latestFive = entries.slice(-4).reverse();
  const has402Fallback = entries.some((e) => e.step.includes("402"));

  return (
    <footer className="border-t border-[#252647] bg-gradient-to-r from-[#0e0f1f] via-[#151632] to-[#0e0f1f] px-4 py-3 text-xs text-[#c2c3de]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
              has402Fallback
                ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                : apiConfigured
                  ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                  : "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                has402Fallback
                  ? "bg-amber-400"
                  : apiConfigured
                    ? "bg-emerald-400 animate-pulse"
                    : "bg-amber-400"
              }`}
            />
            {has402Fallback
              ? "Sarvam Credits Exhausted · Demo Fallback Active"
              : apiConfigured
                ? "Live 6-Product Sarvam Stack"
                : "Interactive Demo Mode"}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-0.5 font-mono text-[11px] text-[#e5ddd1]">
            <IndianRupee className="h-3 w-3 text-[#ff7b3d]" />
            Session: ₹{totalCost.toFixed(4)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {latestFive.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 text-[#9a9086]">
              <Cpu className="h-3.5 w-3.5 text-[#ff7b3d]" />
              Pipeline Ready: Document AI · Mayura · Saaras v4 · Sarvam 105B · Prism · Bulbul v4
            </span>
          ) : (
            latestFive.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[11px] text-[#f3eee7] transition hover:border-[#ff7b3d]/50"
              >
                {item.model === "sarvam-prism" ? (
                  <Zap className="h-3 w-3 text-[#ff7b3d]" />
                ) : item.model.includes("local") ? (
                  <Sparkles className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Activity className="h-3 w-3 text-[#9a9086]" />
                )}
                <span>{item.model}</span>
                <span className="text-[#8e847a]">{item.latencyMs}ms</span>
              </span>
            ))
          )}
        </div>
      </div>
    </footer>
  );
}
