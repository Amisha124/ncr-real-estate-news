"use client";

import { MapPin } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { NCR_LOCATIONS, NcrLocation } from "@/types/news";

interface LocationFiltersProps {
  selected: NcrLocation | "All";
  onSelect: (location: NcrLocation | "All") => void;
  counts?: Partial<Record<NcrLocation | "All", number>>;
  layout?: "wrap" | "scroll";
}

export function LocationFilters({
  selected,
  onSelect,
  counts,
  layout = "wrap",
}: LocationFiltersProps) {
  const { t } = usePreferences();

  const items: (NcrLocation | "All")[] = ["All", ...NCR_LOCATIONS];

  return (
    <div
      className={
        layout === "scroll"
          ? "flex items-center gap-2 overflow-x-auto pb-1.5"
          : "flex flex-wrap items-center gap-2"
      }
      role="tablist"
      aria-label="NCR Locations"
    >
      {items.map((loc) => {
        const isActive = selected === loc;
        const label = loc === "All" ? t.labels.allLocations : t.locations[loc];
        const count = counts?.[loc];

        return (
          <button
            key={loc}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(loc)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
              isActive
                ? "bg-[var(--accent-primary)] text-white border-transparent shadow-xs"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
            }`}
          >
            {loc !== "All" && (
              <MapPin
                className={`w-3 h-3 ${
                  isActive ? "text-white/90" : "text-[var(--accent-primary)]"
                }`}
              />
            )}
            <span>{label}</span>
            {typeof count === "number" && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-[var(--bg-surface-alt)] text-[var(--text-secondary)]"
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
