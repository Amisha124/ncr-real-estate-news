"use client";

import { Building, Home, Percent, TrendingUp, BarChart2 } from "lucide-react";

interface MarketSnapshotCardProps {
  snapshot: {
    avgPropertyPrice: string | null;
    homeLoanRate: string | null;
    newProjectLaunches: string | null;
    rentalIndicator: string | null;
  };
}

export function MarketSnapshotCard({ snapshot }: MarketSnapshotCardProps) {
  const tiles = [
    {
      label: "Avg. Property Price",
      value: snapshot.avgPropertyPrice ?? "Data Unavailable",
      available: Boolean(snapshot.avgPropertyPrice),
      icon: Home,
      iconColor: "text-emerald-700 dark:text-emerald-300",
      iconBg: "bg-emerald-100/80 dark:bg-emerald-950/50",
    },
    {
      label: "Home Loan Rate (RBI)",
      value: snapshot.homeLoanRate ?? "Data Unavailable",
      available: Boolean(snapshot.homeLoanRate),
      icon: Percent,
      iconColor: "text-amber-700 dark:text-amber-300",
      iconBg: "bg-amber-100/80 dark:bg-amber-950/50",
    },
    {
      label: "New Project Launches",
      value: snapshot.newProjectLaunches ?? "Data Unavailable",
      available: Boolean(snapshot.newProjectLaunches),
      icon: Building,
      iconColor: "text-sky-700 dark:text-sky-300",
      iconBg: "bg-sky-100/80 dark:bg-sky-950/50",
    },
    {
      label: "Rental Indicators",
      value: snapshot.rentalIndicator ?? "Data Unavailable",
      available: Boolean(snapshot.rentalIndicator),
      icon: TrendingUp,
      iconColor: "text-violet-700 dark:text-violet-300",
      iconBg: "bg-violet-100/80 dark:bg-violet-950/50",
    },
  ];

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-xs space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-[#003B3B] dark:text-[#E5AD45]" />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            NCR Market Snapshot
          </h2>
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Verified Only
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <div
              key={tile.label}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/60 p-3 flex items-start gap-2.5"
            >
              <div className={`p-2 rounded-lg shrink-0 ${tile.iconBg} ${tile.iconColor}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div
                  className={`text-xs font-bold truncate ${
                    tile.available
                      ? "text-[var(--text-primary)] text-sm"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {tile.value}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  {tile.label}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
