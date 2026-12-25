"use client";

import { Activity, Cpu, IndianRupee, Zap } from "lucide-react";
import type { TelemetryEntry } from "@/lib/types";

interface TelemetryBarProps {
  entries: TelemetryEntry[];
  apiConfigured: boolean;
}

export function TelemetryBar({ entries, apiConfigured }: TelemetryBarProps) {
  const totalCost = entries.reduce((sum, e) => sum + e.estimatedCostInr, 0);
  const latestFive = entries.slice(-4).reverse();

  return (
    <footer className="border-t border-[#e6dfd5] bg-[#f4efe7] px-4 py-2.5 text-xs text-[#5d554d]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
              apiConfigured
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                apiConfigured ? "bg-emerald-600" : "bg-amber-600"
              }`}
            />
            {apiConfigured ? "Live Sarvam Stack" : "Demo Fallback (Add SARVAM_API_KEY)"}
          </span>

          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#3a342e]">
            <IndianRupee className="h-3 w-3 text-[#d95d24]" />
            Session Spend: ₹{totalCost.toFixed(4)} / ₹100.00 credit
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {latestFive.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 text-[#7a7167]">
              <Cpu className="h-3.5 w-3.5" />
              Ready: Document AI · Mayura · Saaras v4 · Sarvam 105B · Prism · Bulbul v4 Flash
            </span>
          ) : (
            latestFive.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#e0d8cc] bg-white px-2 py-0.5 font-mono text-[11px] text-[#2d2824]"
              >
                {item.model === "sarvam-prism" ? (
                  <Zap className="h-3 w-3 text-[#d95d24]" />
                ) : (
                  <Activity className="h-3 w-3 text-[#7a7167]" />
                )}
                <span>{item.model}</span>
                <span className="text-[#8a8075]">{item.latencyMs}ms</span>
              </span>
            ))
          )}
        </div>
      </div>
    </footer>
  );
}
