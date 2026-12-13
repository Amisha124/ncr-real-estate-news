"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";

interface CalendarProps {
  selectedDate?: string; // YYYY-MM-DD
  startDate?: string;
  endDate?: string;
  onSelectDate: (dateKey: string) => void;
  onMonthChange?: (year: number, monthIndex: number) => void;
  articleCountsByDate?: Record<string, number>;
  initialYear?: number;
  initialMonth?: number; // 0-indexed (11 = December)
  minYear?: number;
  maxYear?: number;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function Calendar({
  selectedDate,
  startDate,
  endDate,
  onSelectDate,
  onMonthChange,
  articleCountsByDate = {},
  initialYear = 2026,
  initialMonth = 11,
  minYear = 2015,
  maxYear = 2026,
}: CalendarProps) {
  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);

  const yearOptions = useMemo(() => {
    const startY = Math.min(minYear, viewYear);
    const endY = Math.max(maxYear, viewYear);
    const years: number[] = [];
    for (let y = endY; y >= startY; y--) {
      years.push(y);
    }
    return years;
  }, [minYear, maxYear, viewYear]);

  const changeView = (nextY: number, nextM: number) => {
    setViewYear(nextY);
    setViewMonth(nextM);
    onMonthChange?.(nextY, nextM);
  };

  const monthLabel = useMemo(() => {
    const dt = new Date(Date.UTC(viewYear, viewMonth, 1));
    return new Intl.DateTimeFormat("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(dt);
  }, [viewYear, viewMonth]);

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(
      Date.UTC(viewYear, viewMonth + 1, 0)
    ).getUTCDate();

    const cells: ({ day: number; dateKey: string } | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(viewMonth + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ day: d, dateKey: `${viewYear}-${mm}-${dd}` });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      changeView(Math.max(minYear, viewYear - 1), 11);
    } else {
      changeView(viewYear, viewMonth - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      changeView(Math.min(maxYear, viewYear + 1), 0);
    } else {
      changeView(viewYear, viewMonth + 1);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-1.5 min-w-0">
          <CalendarIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
          <select
            aria-label="Select month"
            value={viewMonth}
            onChange={(e) => changeView(viewYear, Number(e.target.value))}
            className="px-1.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-xs font-semibold text-[var(--text-primary)]"
          >
            {MONTH_LABELS.map((label, idx) => (
              <option key={label} value={idx}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Select year"
            value={viewYear}
            onChange={(e) => changeView(Number(e.target.value), viewMonth)}
            className="px-1.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-xs font-semibold text-[var(--text-primary)]"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
          <span className="sr-only">{monthLabel}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Previous month"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Next month"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] py-1"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-9" />;
          }

          const { day, dateKey } = cell;
          const count = articleCountsByDate[dateKey] ?? 0;
          const isSelected =
            selectedDate === dateKey ||
            startDate === dateKey ||
            endDate === dateKey;
          const isInRange =
            Boolean(startDate && endDate) &&
            dateKey > (startDate as string) &&
            dateKey < (endDate as string);

          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => onSelectDate(dateKey)}
              title={
                count > 0
                  ? `${dateKey}: ${count} intelligence report${count > 1 ? "s" : ""}`
                  : dateKey
              }
              className={`relative h-9 rounded-lg flex flex-col items-center justify-center text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                isSelected
                  ? "bg-[var(--accent-primary)] text-white font-semibold"
                  : isInRange
                  ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  : count > 0
                  ? "bg-[var(--bg-surface-alt)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]"
              }`}
            >
              <span>{day}</span>
              {count > 0 && (
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                    isSelected ? "bg-white" : "bg-[var(--accent-primary)]"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)] inline-block" />
          Dates with archived coverage
        </span>
        <span>Click date to filter</span>
      </div>
    </div>
  );
}
