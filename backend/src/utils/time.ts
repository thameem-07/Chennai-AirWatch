import type { DataStatus } from '../types/api.js';

const IST_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

export function formatIST(isoString: string | null | undefined): string | null {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return `${IST_FORMATTER.format(date)} IST`;
}

export function nowTimestamps(): { utc: string; ist: string } {
  const now = new Date();
  const utc = now.toISOString();
  return {
    utc,
    ist: formatIST(utc) ?? utc,
  };
}

export function calculateAgeMinutes(
  measuredAtUtc: string | null | undefined,
  referenceNow: Date = new Date()
): number | null {
  if (!measuredAtUtc) return null;
  const measuredDate = new Date(measuredAtUtc);
  if (Number.isNaN(measuredDate.getTime())) return null;
  const diffMs = referenceNow.getTime() - measuredDate.getTime();
  // Clamp slightly negative clock skew to 0 minutes
  return Math.max(0, Math.round(diffMs / 60000));
}

export function determineDataStatus(
  value: number | null | undefined,
  measuredAtUtc: string | null | undefined,
  freshnessThresholdMinutes: number,
  referenceNow: Date = new Date()
): { status: DataStatus; ageMinutes: number | null } {
  if (value === null || value === undefined || Number.isNaN(value) || !measuredAtUtc) {
    return { status: 'unavailable', ageMinutes: null };
  }
  const ageMinutes = calculateAgeMinutes(measuredAtUtc, referenceNow);
  if (ageMinutes === null) {
    return { status: 'unavailable', ageMinutes: null };
  }
  if (ageMinutes <= freshnessThresholdMinutes) {
    return { status: 'recent', ageMinutes };
  }
  return { status: 'stale', ageMinutes };
}

export function computeDateRange(range: '24h' | '7d' | '30d', now: Date = new Date()): {
  datetimeFromUtc: string;
  datetimeToUtc: string;
  expectedHours: number;
} {
  const hoursMap: Record<'24h' | '7d' | '30d', number> = {
    '24h': 24,
    '7d': 24 * 7,
    '30d': 24 * 30,
  };
  const expectedHours = hoursMap[range];
  const from = new Date(now.getTime() - expectedHours * 60 * 60 * 1000);
  return {
    datetimeFromUtc: from.toISOString(),
    datetimeToUtc: now.toISOString(),
    expectedHours,
  };
}
