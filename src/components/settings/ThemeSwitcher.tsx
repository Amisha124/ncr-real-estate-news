"use client";

import { Moon, Sun } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

interface ThemeSwitcherProps {
  variant?: "compact" | "detailed" | "header";
}

export function ThemeSwitcher({ variant = "compact" }: ThemeSwitcherProps) {
  const { preferences, toggleTheme, setTheme } = usePreferences();
  const isDark = preferences.theme === "dark";

  if (variant === "header") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        title={isDark ? "Switch to Warm Cream Light Mode" : "Switch to Deep Teal Dark Mode"}
        className="inline-flex items-center rounded-full border border-[#E5AD45]/40 bg-[#002B2B] p-0.5 focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50"
      >
        <span
          className={`p-1 sm:p-1.5 rounded-full transition-colors ${
            !isDark
              ? "bg-gradient-to-r from-[#F4D58D] to-[#E5AD45] text-[#002B2B]"
              : "text-[#F8F5EC]/60"
          }`}
        >
          <Sun className="w-3.5 h-3.5" />
        </span>
        <span
          className={`p-1 sm:p-1.5 rounded-full transition-colors ${
            isDark
              ? "bg-gradient-to-r from-[#F4D58D] to-[#E5AD45] text-[#002B2B]"
              : "text-[#F8F5EC]/60"
          }`}
        >
          <Moon className="w-3.5 h-3.5" />
        </span>
      </button>
    );
  }

  if (variant === "detailed") {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setTheme("light")}
          className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50 ${
            !isDark
              ? "border-[#003B3B] bg-[#F8F5EC] text-[#102020]"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]"
          }`}
        >
          <div className="p-2.5 rounded-lg bg-[#003B3B] text-[#E5AD45]">
            <Sun className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-sm">Warm Cream &amp; Dark Teal</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Warm cream canvas (#F8F5EC), dark teal &amp; gold accents
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTheme("dark")}
          className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50 ${
            isDark
              ? "border-[#E5AD45] bg-[#0D2626] text-[#F3EFE2]"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]"
          }`}
        >
          <div className="p-2.5 rounded-lg bg-[#041212] border border-[#1D4444] text-[#F4D58D]">
            <Moon className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-sm">Deep Teal Night Mode</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Deep teal canvas (#071919), soft cream text &amp; gold accents
            </div>
          </div>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50"
    >
      {isDark ? (
        <>
          <Sun className="w-4 h-4 text-[#E5AD45]" />
          <span className="hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="w-4 h-4 text-[#003B3B]" />
          <span className="hidden sm:inline">Dark</span>
        </>
      )}
    </button>
  );
}
