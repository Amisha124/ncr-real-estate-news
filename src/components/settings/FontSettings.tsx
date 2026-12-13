"use client";

import { AlignJustify, BookOpenCheck, Layout, RotateCcw, Type } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import {
  FontFamilyOption,
  FontSizeOption,
  LineSpacingOption,
  ReadingModeOption,
} from "@/types/news";

const FONT_SIZE_OPTIONS: { value: FontSizeOption; label: string; sample: string }[] = [
  { value: "sm", label: "Small", sample: "14px" },
  { value: "md", label: "Medium", sample: "16px" },
  { value: "lg", label: "Large", sample: "18px" },
  { value: "xl", label: "Extra Large", sample: "20px" },
];

const FONT_FAMILY_OPTIONS: {
  value: FontFamilyOption;
  label: string;
  subtitle: string;
}[] = [
  { value: "inter", label: "Inter", subtitle: "Clean modern UI & newsroom sans" },
  { value: "roboto", label: "Roboto", subtitle: "Crisp structured editorial grotesque" },
  { value: "noto-sans", label: "Noto Sans", subtitle: "Balanced global & Indic readability" },
  {
    value: "noto-sans-devanagari",
    label: "Noto Sans Devanagari",
    subtitle: "Optimized for Hindi news reading",
  },
];

const LINE_SPACING_OPTIONS: {
  value: LineSpacingOption;
  label: string;
  desc: string;
}[] = [
    { value: "standard", label: "Standard (1.5x)", desc: "Dense briefing density" },
    {
      value: "comfortable",
      label: "Comfortable Line Spacing (1.75x)",
      desc: "Recommended for long-form news reading",
    },
    { value: "relaxed", label: "Relaxed (1.95x)", desc: "Maximum visual breathing room" },
  ];

const READING_MODE_OPTIONS: {
  value: ReadingModeOption;
  label: string;
  desc: string;
}[] = [
    {
      value: "compact",
      label: "Compact Reading Mode",
      desc: "Tighter card spacing and denser dashboard headlines",
    },
    {
      value: "comfortable",
      label: "Comfortable Reading Mode",
      desc: "Generous editorial margins and calm article pacing",
    },
  ];

interface FontSettingsProps {
  compact?: boolean;
}

export function FontSettings({ compact = false }: FontSettingsProps) {
  const {
    preferences,
    setFontSize,
    setFontFamily,
    setLineSpacing,
    setReadingMode,
    setPreferDistractionFree,
    resetPreferences,
  } = usePreferences();

  if (compact) {
    return (
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            Font Size
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {FONT_SIZE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFontSize(opt.value)}
                className={`px-2 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${preferences.fontSize === opt.value
                  ? "bg-[var(--accent-primary)] text-white border-transparent"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                  }`}
              >
                {opt.label === "Extra Large" ? "XL" : opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            Line Spacing
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {LINE_SPACING_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setLineSpacing(opt.value)}
                className={`px-2 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  preferences.lineSpacing === opt.value
                    ? "bg-[var(--accent-primary)] text-white border-transparent"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                {opt.value === "standard"
                  ? "Standard"
                  : opt.value === "comfortable"
                  ? "Comfortable"
                  : "Relaxed"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            Font Family
          </label>
          <select
            value={preferences.fontFamily}
            onChange={(e) => setFontFamily(e.target.value as FontFamilyOption)}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            {FONT_FAMILY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setReadingMode("compact")}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${preferences.readingMode === "compact"
              ? "bg-[var(--accent-primary)] text-white border-transparent"
              : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]"
              }`}
          >
            Compact Mode
          </button>
          <button
            type="button"
            onClick={() => setReadingMode("comfortable")}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${preferences.readingMode === "comfortable"
              ? "bg-[var(--accent-primary)] text-white border-transparent"
              : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]"
              }`}
          >
            Comfortable Mode
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Font Size */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Type className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>Font Size</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {FONT_SIZE_OPTIONS.map((opt) => {
            const active = preferences.fontSize === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFontSize(opt.value)}
                className={`p-3 rounded-xl border text-left transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/50 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]"
                  }`}
              >
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {opt.label}
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Body {opt.sample}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Font Family */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Type className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>Typography Family</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {FONT_FAMILY_OPTIONS.map((opt) => {
            const active = preferences.fontFamily === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFontFamily(opt.value)}
                className={`p-3.5 rounded-xl border text-left transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/50"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)]"
                  }`}
              >
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {opt.label}
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {opt.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Line Spacing */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <AlignJustify className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>Line Spacing</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {LINE_SPACING_OPTIONS.map((opt) => {
            const active = preferences.lineSpacing === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setLineSpacing(opt.value)}
                className={`p-3.5 rounded-xl border text-left transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/50"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)]"
                  }`}
              >
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {opt.label}
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Reading Mode */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Layout className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>Reading Layout Mode</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {READING_MODE_OPTIONS.map((opt) => {
            const active = preferences.readingMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setReadingMode(opt.value)}
                className={`p-3.5 rounded-xl border text-left transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/50"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-alt)]"
                  }`}
              >
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {opt.label}
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Default Distraction-Free Reading Mode Preference */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <BookOpenCheck className="w-4 h-4 text-[var(--accent-primary)] mt-0.5 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Default to Distraction-Free Reading Mode on Articles
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Automatically hide header, ticker, and sidebars when opening any
              news article
            </div>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={preferences.preferDistractionFree}
          onClick={() =>
            setPreferDistractionFree(!preferences.preferDistractionFree)
          }
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors shrink-0 ${
            preferences.preferDistractionFree
              ? "bg-[var(--accent-primary)] text-white border-transparent"
              : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
          }`}
        >
          {preferences.preferDistractionFree ? "Enabled" : "Disabled"}
        </button>
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="button"
          onClick={resetPreferences}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Display Defaults
        </button>
      </div>
    </div>
  );
}
