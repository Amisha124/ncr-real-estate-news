"use client";

import { useState } from "react";
import { LineChart } from "lucide-react";

interface PricePoint {
  label: string;
  dateKey: string;
  avgPriceSqFt: number;
}

export function PriceTrendCard({ data }: { data: PricePoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [range, setRange] = useState<"6M" | "1Y" | "ALL">("ALL");

  const sliced =
    range === "6M"
      ? data.slice(-6)
      : range === "1Y"
      ? data.slice(-12)
      : data;

  const hasData = sliced.length >= 2;

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LineChart className="w-4 h-4 text-[#003B3B] dark:text-[#E5AD45]" />
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)] leading-tight">
              Price Trend
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              NCR Avg. Residential
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5">
          {(["6M", "1Y", "ALL"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                range === r
                  ? "bg-[#003B3B] text-[#F4D58D] dark:bg-[#E5AD45] dark:text-[#002B2B]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {!hasData ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)]/50 p-5 text-center space-y-1.5">
          <svg
            viewBox="0 0 260 90"
            className="w-full h-24 mx-auto opacity-55"
            aria-hidden="true"
          >
            <line x1="20" y1="75" x2="245" y2="75" stroke="currentColor" strokeOpacity="0.25" />
            <line x1="20" y1="50" x2="245" y2="50" stroke="currentColor" strokeOpacity="0.15" strokeDasharray="4 4" />
            <line x1="20" y1="25" x2="245" y2="25" stroke="currentColor" strokeOpacity="0.15" strokeDasharray="4 4" />
            <line x1="20" y1="15" x2="20" y2="75" stroke="currentColor" strokeOpacity="0.25" />
          </svg>
          <div className="text-xs font-bold text-[var(--text-primary)]">
            Data Unavailable
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            No verified historical property price series available yet.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {(() => {
            const values = sliced.map((d) => d.avgPriceSqFt);
            const minV = Math.min(...values);
            const maxV = Math.max(...values);
            const span = maxV - minV || 1;
            const width = 300;
            const height = 140;
            const padX = 22;
            const padY = 18;

            const coords = sliced.map((d, i) => {
              const x =
                padX +
                (i / Math.max(1, sliced.length - 1)) * (width - padX * 2);
              const y =
                height -
                padY -
                ((d.avgPriceSqFt - minV) / span) * (height - padY * 2);
              return { x, y, ...d };
            });

            const linePath = coords
              .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
              .join(" ");
            const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${
              height - padY
            } L ${coords[0].x} ${height - padY} Z`;

            const activePoint =
              hoveredIdx !== null ? coords[hoveredIdx] : coords[coords.length - 1];

            return (
              <>
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="text-[var(--text-secondary)]">
                    {activePoint.label} ({activePoint.dateKey})
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#003B3B] text-[#F4D58D] font-bold">
                    ₹{activePoint.avgPriceSqFt.toLocaleString("en-IN")} / sq.ft.
                  </span>
                </div>

                <svg
                  viewBox={`0 0 ${width} ${height}`}
                  className="w-full h-36 overflow-visible"
                  role="img"
                  aria-label="Historical NCR property price trend chart"
                >
                  <defs>
                    <linearGradient id="tealArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#006666" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#006666" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  <path d={areaPath} fill="url(#tealArea)" />
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#005B5B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  {coords.map((pt, idx) => (
                    <g key={pt.dateKey}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredIdx === idx ? 5.5 : 3.5}
                        fill={hoveredIdx === idx ? "#E5AD45" : "#003B3B"}
                        stroke="#FFFDF7"
                        strokeWidth="1.5"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                      />
                    </g>
                  ))}
                </svg>
              </>
            );
          })()}
        </div>
      )}
    </section>
  );
}
