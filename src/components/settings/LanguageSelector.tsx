"use client";

import { Languages } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { LanguageCode } from "@/types/news";

const LANGUAGE_OPTIONS: {
  code: LanguageCode;
  nativeLabel: string;
  englishLabel: string;
  shortCode: string;
}[] = [
  { code: "en", nativeLabel: "English", englishLabel: "English", shortCode: "EN" },
  { code: "hi", nativeLabel: "हिन्दी", englishLabel: "Hindi", shortCode: "हिन्दी" },
];

interface LanguageSelectorProps {
  variant?: "compact" | "pills" | "select" | "header";
}

export function LanguageSelector({
  variant = "compact",
}: LanguageSelectorProps) {
  const { preferences, setLanguage, t } = usePreferences();

  if (variant === "header") {
    return (
      <div
        className="inline-flex items-center rounded-full border border-[#E5AD45]/40 bg-[#002B2B] p-0.5"
        role="group"
        aria-label={t.labels.readingLanguage}
      >
        {LANGUAGE_OPTIONS.map((lang) => {
          const active = preferences.language === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => setLanguage(lang.code)}
              title={`Read in ${lang.englishLabel}`}
              className={`px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50 ${
                active
                  ? "bg-[#FFFDF7] text-[#002B2B]"
                  : "text-[#F8F5EC]/80 hover:text-[#F4D58D]"
              }`}
            >
              {lang.shortCode}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === "pills") {
    return (
      <div
        className="inline-flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label={t.labels.readingLanguage}
      >
        {LANGUAGE_OPTIONS.map((lang) => {
          const active = preferences.language === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => setLanguage(lang.code)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50 ${
                active
                  ? "bg-[#003B3B] text-[#F4D58D] border-[#E5AD45]/50 dark:bg-[#E5AD45] dark:text-[#002B2B]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
              }`}
            >
              {lang.nativeLabel}
              {lang.code !== "en" ? ` (${lang.englishLabel})` : ""}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === "select") {
    return (
      <div className="inline-flex items-center gap-2">
        <Languages className="w-4 h-4 text-[var(--text-secondary)]" />
        <select
          aria-label={t.labels.readingLanguage}
          value={preferences.language}
          onChange={(e) => setLanguage(e.target.value as LanguageCode)}
          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50"
        >
          {LANGUAGE_OPTIONS.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.nativeLabel} ({lang.englishLabel})
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
      role="group"
      aria-label={t.labels.readingLanguage}
    >
      <span className="px-1.5 text-[var(--text-secondary)] hidden md:inline-flex">
        <Languages className="w-3.5 h-3.5" />
      </span>
      {LANGUAGE_OPTIONS.map((lang) => {
        const active = preferences.language === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => setLanguage(lang.code)}
            title={`Read in ${lang.englishLabel}`}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50 ${
              active
                ? "bg-[#003B3B] text-[#F4D58D] dark:bg-[#E5AD45] dark:text-[#002B2B]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {lang.shortCode}
          </button>
        );
      })}
    </div>
  );
}
