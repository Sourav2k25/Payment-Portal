import { PaymentPeriod } from '../types/domain';
import { formatPeriodRangeLabel } from './bengali';
import { isValidDateStr } from './validation';

/**
 * Adds a signed integer number of days to a YYYY-MM-DD date string using UTC
 * arithmetic so local DST/timezone offsets never shift dates.
 */
export function addDaysToDateStr(dateStr: string, days: number): string {
  if (!isValidDateStr(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Deterministically assigns a YYYY-MM-DD submission date to AT MOST ONE PaymentPeriod.
 * Supports both disjoint ranges (1-15, 16-30) and consecutive boundary-sharing ranges
 * (e.g., Oct 17 - Oct 30, Oct 30 - Nov 13, Nov 13 - Nov 27, Nov 27 - Dec 11).
 */
export function findPeriodForDate(
  dateStr: string,
  periods: PaymentPeriod[]
): PaymentPeriod | null {
  if (!periods.length || !isValidDateStr(dateStr)) return null;

  const sorted = [...periods].sort((a, b) => {
    if (a.startDate !== b.startDate) return a.startDate.localeCompare(b.startDate);
    return a.endDate.localeCompare(b.endDate);
  });

  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    if (dateStr >= p.startDate && dateStr <= p.endDate) {
      return p;
    }
  }

  const active = sorted.find((p) => p.status === 'active');
  return active ?? null;
}

export function getCurrentActivePeriod(
  periods: PaymentPeriod[],
  todayStr: string
): PaymentPeriod | null {
  if (!periods.length) return null;
  const activeFlagged = periods.find((p) => p.status === 'active');
  if (activeFlagged) return activeFlagged;

  const matchingToday = findPeriodForDate(todayStr, periods);
  if (matchingToday) return matchingToday;

  const sortedDesc = [...periods].sort((a, b) => b.endDate.localeCompare(a.endDate));
  return sortedDesc[0] ?? null;
}

/**
 * Generates consecutive 14-day boundary-touching periods starting from anchorStartDate.
 * Example with anchorStartDate = '2026-11-13' and count = 3:
 *   1. Nov 13 – Nov 27, 2026
 *   2. Nov 27 – Dec 11, 2026
 *   3. Dec 11 – Dec 25, 2026
 */
export function generateBiWeeklySequencePeriods(
  anchorStartDate: string,
  count: number,
  createdBy: string,
  activeDateStr?: string
): Array<Omit<PaymentPeriod, 'createdAt'>> {
  if (!isValidDateStr(anchorStartDate) || count <= 0) return [];

  const raw: Array<{ periodId: string; label: string; startDate: string; endDate: string }> = [];
  let cursor = anchorStartDate;
  for (let i = 0; i < count; i++) {
    const start = cursor;
    const end = addDaysToDateStr(start, 14);
    raw.push({
      periodId: `PER-SEQ-${start}`,
      label: formatPeriodRangeLabel(start, end),
      startDate: start,
      endDate: end,
    });
    cursor = end;
  }

  return assignStatusesForSchedule(raw, createdBy, activeDateStr);
}

/**
 * Returns the standard team bi-weekly sequence matching the requested schedule:
 *   - Oct 17 – Oct 30, 2026
 *   - Oct 30 – Nov 13, 2026
 *   - Nov 13 – Nov 27, 2026
 *   - Nov 27 – Dec 11, 2026
 *   - Dec 11 – Dec 25, 2026
 */
export function getDefaultTeamPaymentSequence(
  createdBy: string,
  activeDateStr?: string
): Array<Omit<PaymentPeriod, 'createdAt'>> {
  const ranges: Array<[string, string, string]> = [
    ['PER-SEQ-2026-10-17', '2026-10-17', '2026-10-30'],
    ['PER-SEQ-2026-10-30', '2026-10-30', '2026-11-13'],
    ['PER-SEQ-2026-11-13', '2026-11-13', '2026-11-27'],
    ['PER-SEQ-2026-11-27', '2026-11-27', '2026-12-11'],
    ['PER-SEQ-2026-12-11', '2026-12-11', '2026-12-25'],
  ];

  const raw = ranges.map(([periodId, startDate, endDate]) => ({
    periodId,
    label: formatPeriodRangeLabel(startDate, endDate),
    startDate,
    endDate,
  }));

  return assignStatusesForSchedule(raw, createdBy, activeDateStr);
}

function assignStatusesForSchedule(
  raw: Array<{ periodId: string; label: string; startDate: string; endDate: string }>,
  createdBy: string,
  activeDateStr?: string
): Array<Omit<PaymentPeriod, 'createdAt'>> {
  const fakePeriods: PaymentPeriod[] = raw.map((r) => ({
    ...r,
    status: 'upcoming',
    createdAt: null,
    createdBy,
  }));
  const matchedActiveId = activeDateStr
    ? findPeriodForDate(activeDateStr, fakePeriods)?.periodId
    : undefined;

  return raw.map((r) => {
    let status: 'active' | 'closed' | 'upcoming' = 'upcoming';
    if (activeDateStr) {
      if (matchedActiveId === r.periodId) {
        status = 'active';
      } else if (activeDateStr >= r.endDate) {
        status = 'closed';
      } else {
        status = 'upcoming';
      }
    }
    return {
      ...r,
      status,
      createdBy,
    };
  });
}

export function generateBiMonthlyPeriods(
  year: number,
  month: number,
  createdBy: string,
  activeDateStr?: string
): Array<Omit<PaymentPeriod, 'createdAt'>> {
  const mm = String(month).padStart(2, '0');
  const lastDay = new Date(year, month, 0).getDate();
  const p1Start = `${year}-${mm}-01`;
  const p1End = `${year}-${mm}-15`;
  const p2Start = `${year}-${mm}-16`;
  const p2End = `${year}-${mm}-${String(lastDay).padStart(2, '0')}`;

  const statusFor = (start: string, end: string): 'active' | 'closed' | 'upcoming' => {
    if (!activeDateStr) return 'upcoming';
    if (activeDateStr >= start && activeDateStr <= end) return 'active';
    if (activeDateStr > end) return 'closed';
    return 'upcoming';
  };

  return [
    {
      periodId: `PER-${year}-${mm}-P1`,
      label: formatPeriodRangeLabel(p1Start, p1End),
      startDate: p1Start,
      endDate: p1End,
      status: statusFor(p1Start, p1End),
      createdBy,
    },
    {
      periodId: `PER-${year}-${mm}-P2`,
      label: formatPeriodRangeLabel(p2Start, p2End),
      startDate: p2Start,
      endDate: p2End,
      status: statusFor(p2Start, p2End),
      createdBy,
    },
  ];
}

export function validateCustomPeriod(
  startDate: string,
  endDate: string,
  existingPeriods: PaymentPeriod[],
  excludePeriodId?: string
): { valid: boolean; error?: string } {
  if (!isValidDateStr(startDate) || !isValidDateStr(endDate)) {
    return { valid: false, error: 'Please select valid start and end dates.' };
  }
  if (startDate > endDate) {
    return { valid: false, error: 'End date cannot be earlier than start date.' };
  }
  for (const existing of existingPeriods) {
    if (excludePeriodId && existing.periodId === excludePeriodId) continue;
    const overlapsInterior = startDate < existing.endDate && endDate > existing.startDate;
    const exactSame = startDate === existing.startDate && endDate === existing.endDate;
    if (overlapsInterior || exactSame) {
      return {
        valid: false,
        error: `This date range overlaps with existing period "${existing.label}".`,
      };
    }
  }
  return { valid: true };
}
