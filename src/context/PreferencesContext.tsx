"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { UI_TRANSLATIONS, UiDictionary } from "@/data/translations";
import {
  FontFamilyOption,
  FontSizeOption,
  LanguageCode,
  LineSpacingOption,
  ReadingModeOption,
  ReadingPreferences,
  ThemeMode,
} from "@/types/news";

const PREFS_STORAGE_KEY = "ncr-realty-intel-prefs-v1";
const BOOKMARKS_STORAGE_KEY = "ncr-realty-intel-bookmarks-v1";
const STORE_EVENT = "ncr-realty-store-change";

const DEFAULT_PREFERENCES: ReadingPreferences = {
  theme: "light",
  language: "en",
  fontSize: "md",
  fontFamily: "inter",
  lineSpacing: "comfortable",
  readingMode: "comfortable",
  preferDistractionFree: false,
};

const DEFAULT_BOOKMARKS: string[] = ["ncr-001", "ncr-002"];
const DEFAULT_PREFS_JSON = JSON.stringify(DEFAULT_PREFERENCES);
const DEFAULT_BOOKMARKS_JSON = JSON.stringify(DEFAULT_BOOKMARKS);

interface PreferencesContextValue {
  preferences: ReadingPreferences;
  t: UiDictionary;
  bookmarks: string[];
  isHydrated: boolean;
  isDistractionFree: boolean;
  setIsDistractionFree: (active: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setLanguage: (language: LanguageCode) => void;
  setFontSize: (fontSize: FontSizeOption) => void;
  setFontFamily: (fontFamily: FontFamilyOption) => void;
  setLineSpacing: (lineSpacing: LineSpacingOption) => void;
  setReadingMode: (readingMode: ReadingModeOption) => void;
  setPreferDistractionFree: (enabled: boolean) => void;
  resetPreferences: () => void;
  toggleBookmark: (articleId: string) => void;
  isBookmarked: (articleId: string) => boolean;
  clearBookmarks: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function applyDomPreferences(prefs: ReadingPreferences) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", prefs.theme);
  root.classList.toggle("dark", prefs.theme === "dark");
  root.setAttribute("data-font-size", prefs.fontSize);
  root.setAttribute("data-font-family", prefs.fontFamily);
  root.setAttribute("data-line-spacing", prefs.lineSpacing);
  root.setAttribute("data-reading-mode", prefs.readingMode);
  root.lang = prefs.language;
}

function subscribeStorage(callback: () => void) {
  if (typeof window === "undefined") return () => { };
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(STORE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(STORE_EVENT, handler);
  };
}

function readStorageSnapshot(key: string, fallbackJson: string): string {
  if (typeof window === "undefined") return fallbackJson;
  try {
    return localStorage.getItem(key) ?? fallbackJson;
  } catch {
    return fallbackJson;
  }
}

function writeStorageSnapshot(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(STORE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

const subscribeHydration = () => () => { };

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );

  const prefsJson = useSyncExternalStore(
    subscribeStorage,
    () => readStorageSnapshot(PREFS_STORAGE_KEY, DEFAULT_PREFS_JSON),
    () => DEFAULT_PREFS_JSON
  );

  const bookmarksJson = useSyncExternalStore(
    subscribeStorage,
    () => readStorageSnapshot(BOOKMARKS_STORAGE_KEY, DEFAULT_BOOKMARKS_JSON),
    () => DEFAULT_BOOKMARKS_JSON
  );

  const [sessionDistractionFree, setSessionDistractionFree] = useState<
    boolean | null
  >(null);

  const preferences = useMemo<ReadingPreferences>(() => {
    try {
      const parsed = JSON.parse(prefsJson) as Partial<ReadingPreferences> & {
        language?: string;
      };
      const normalizedLanguage: LanguageCode =
        parsed.language === "hi" ? "hi" : "en";
      return {
        ...DEFAULT_PREFERENCES,
        ...parsed,
        language: normalizedLanguage,
      };
    } catch {
      return DEFAULT_PREFERENCES;
    }
  }, [prefsJson]);

  const bookmarks = useMemo<string[]>(() => {
    try {
      const parsed = JSON.parse(bookmarksJson);
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === "string")
        : DEFAULT_BOOKMARKS;
    } catch {
      return DEFAULT_BOOKMARKS;
    }
  }, [bookmarksJson]);

  useEffect(() => {
    applyDomPreferences(preferences);
  }, [preferences]);

  const updatePreferences = useCallback(
    (updater: (prev: ReadingPreferences) => ReadingPreferences) => {
      const next = updater(preferences);
      writeStorageSnapshot(PREFS_STORAGE_KEY, next);
    },
    [preferences]
  );

  const setTheme = useCallback(
    (theme: ThemeMode) =>
      updatePreferences((prev) => ({ ...prev, theme })),
    [updatePreferences]
  );

  const toggleTheme = useCallback(
    () =>
      updatePreferences((prev) => ({
        ...prev,
        theme: prev.theme === "light" ? "dark" : "light",
      })),
    [updatePreferences]
  );

  const setLanguage = useCallback(
    (language: LanguageCode) =>
      updatePreferences((prev) => ({ ...prev, language })),
    [updatePreferences]
  );

  const setFontSize = useCallback(
    (fontSize: FontSizeOption) =>
      updatePreferences((prev) => ({ ...prev, fontSize })),
    [updatePreferences]
  );

  const setFontFamily = useCallback(
    (fontFamily: FontFamilyOption) =>
      updatePreferences((prev) => ({ ...prev, fontFamily })),
    [updatePreferences]
  );

  const setLineSpacing = useCallback(
    (lineSpacing: LineSpacingOption) =>
      updatePreferences((prev) => ({ ...prev, lineSpacing })),
    [updatePreferences]
  );

  const setReadingMode = useCallback(
    (readingMode: ReadingModeOption) =>
      updatePreferences((prev) => ({ ...prev, readingMode })),
    [updatePreferences]
  );

  const setPreferDistractionFree = useCallback(
    (preferDistractionFree: boolean) => {
      setSessionDistractionFree(preferDistractionFree);
      updatePreferences((prev) => ({ ...prev, preferDistractionFree }));
    },
    [updatePreferences]
  );

  const resetPreferences = useCallback(() => {
    setSessionDistractionFree(null);
    writeStorageSnapshot(PREFS_STORAGE_KEY, DEFAULT_PREFERENCES);
  }, []);

  const toggleBookmark = useCallback(
    (articleId: string) => {
      const next = bookmarks.includes(articleId)
        ? bookmarks.filter((id) => id !== articleId)
        : [articleId, ...bookmarks];
      writeStorageSnapshot(BOOKMARKS_STORAGE_KEY, next);
    },
    [bookmarks]
  );

  const isBookmarked = useCallback(
    (articleId: string) => bookmarks.includes(articleId),
    [bookmarks]
  );

  const clearBookmarks = useCallback(
    () => writeStorageSnapshot(BOOKMARKS_STORAGE_KEY, []),
    []
  );

  const isDistractionFree =
    sessionDistractionFree !== null
      ? sessionDistractionFree
      : preferences.preferDistractionFree;

  const value = useMemo<PreferencesContextValue>(
    () => ({
      preferences,
      t: UI_TRANSLATIONS[preferences.language],
      bookmarks,
      isHydrated,
      isDistractionFree,
      setIsDistractionFree: setSessionDistractionFree,
      setTheme,
      toggleTheme,
      setLanguage,
      setFontSize,
      setFontFamily,
      setLineSpacing,
      setReadingMode,
      setPreferDistractionFree,
      resetPreferences,
      toggleBookmark,
      isBookmarked,
      clearBookmarks,
    }),
    [
      preferences,
      bookmarks,
      isHydrated,
      isDistractionFree,
      setTheme,
      toggleTheme,
      setLanguage,
      setFontSize,
      setFontFamily,
      setLineSpacing,
      setReadingMode,
      setPreferDistractionFree,
      resetPreferences,
      toggleBookmark,
      isBookmarked,
      clearBookmarks,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return ctx;
}
