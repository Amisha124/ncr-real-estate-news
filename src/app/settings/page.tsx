"use client";

import { Eye, Languages, Palette, Settings as SettingsIcon } from "lucide-react";
import { NEWS_ARTICLES } from "@/data/newsData";
import { usePreferences } from "@/context/PreferencesContext";
import { getArticleText } from "@/lib/newsHelpers";
import { ThemeSwitcher } from "@/components/settings/ThemeSwitcher";
import { LanguageSelector } from "@/components/settings/LanguageSelector";
import { FontSettings } from "@/components/settings/FontSettings";

export default function SettingsPage() {
  const { preferences, t } = usePreferences();
  const sample = NEWS_ARTICLES[0];
  const sampleText = getArticleText(sample, preferences.language);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <SettingsIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              {t.nav.settings} &amp; Reading Customization
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Personalize theme, reading language, typography, line spacing, and
              layout density across NCR Realty News
            </p>
          </div>
        </div>
      </div>

      {/* Theme Settings */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-[var(--accent-primary)]" />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Editorial Color Theme
          </h2>
        </div>
        <ThemeSwitcher variant="detailed" />
      </section>

      {/* Language Settings */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Languages className="w-4 h-4 text-[var(--accent-primary)]" />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            News Reading Language
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          Switch headlines, summaries, and article editions between English and
          Hindi (हिन्दी). Original source headlines and full original text
          remain preserved on every article page.
        </p>
        <LanguageSelector variant="pills" />
      </section>

      {/* Typography & Reading Mode */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          Typography, Line Spacing &amp; Reading Mode
        </h2>
        <FontSettings />
      </section>

      {/* Live Preview */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Live Reading Preview
            </h2>
          </div>
          <span className="text-xs text-[var(--text-secondary)]">
            Size: {preferences.fontSize.toUpperCase()} • Font:{" "}
            {preferences.fontFamily} • Spacing: {preferences.lineSpacing} • Mode:{" "}
            {preferences.readingMode}
          </span>
        </div>

        <div
          className={`rounded-xl bg-[var(--bg-surface-alt)]/60 border border-[var(--border-subtle)] ${preferences.readingMode === "compact" ? "p-4" : "p-6"
            }`}
        >
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)] mb-1.5">
            {t.locations[sample.location]} • {t.categories[sample.category]}
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] mb-2">
            {sampleText.headline}
          </h3>
          <p className="reading-prose text-[var(--text-secondary)]">
            {sampleText.summary}
          </p>
        </div>
      </section>
    </div>
  );
}
