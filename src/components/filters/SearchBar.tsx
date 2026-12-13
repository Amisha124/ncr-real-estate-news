"use client";

import { FormEvent } from "react";
import { Search, X } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  showButton?: boolean;
  compact?: boolean;
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  placeholder,
  showButton = true,
  compact = false,
}: SearchBarProps) {
  const { t } = usePreferences();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 w-full"
      role="search"
    >
      <div className="relative flex-1">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          className={`w-full pl-9 pr-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-[var(--accent-primary)] transition-colors ${
            compact ? "py-1.5 text-xs" : "py-2.5 text-sm"
          }`}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {showButton && (
        <button
          type="submit"
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 shrink-0 ${
            compact ? "px-3 py-1.5 text-xs" : "px-4 py-2.5 text-sm"
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span>{t.searchButton}</span>
        </button>
      )}
    </form>
  );
}
