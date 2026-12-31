import { format } from "date-fns";

export const formatSeconds = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

// Ceiling to nearest minute — apply per session before summing
export const billableSecs = (s: number): number => Math.ceil(s / 60) * 60;

export const formatHoursMinutes = (seconds: number): string => {
  if (seconds <= 0) return "0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (seconds < 60) return "< 1m";
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
};

export const formatDate = (dateStr: string): string => {
  return format(new Date(dateStr), "dd/MM/yyyy");
};

export const totalSeconds = (durations: number[]): number => {
  return durations.reduce((acc, d) => acc + d, 0);
};

export const calculateAmount = (
  seconds: number,
  hourlyRate: number,
): number => {
  return (seconds / 3600) * hourlyRate;
};

// Rounds a money amount to cents. Invoice lines are rounded individually and
// totals are sums of rounded lines, so printed amounts always add up.
export const roundMoney = (amount: number): number =>
  Math.round((amount + Number.EPSILON) * 100) / 100;

// Returns milliseconds until midnight from a given date.
// Accepts a Date parameter so it can be tested with any time.
export const msUntilMidnight = (now: Date = new Date()): number => {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() - now.getTime();
};

// Local calendar date as "yyyy-MM-dd" (for <input type="date">).
// Never use toISOString() for this: it returns the UTC date, which is
// the previous day between local midnight and the UTC offset.
export const toDateInputValue = (date: Date): string =>
  format(date, "yyyy-MM-dd");
