const ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function toBengaliDigits(value: string | number): string {
  return String(value);
}

/**
 * Formats an amount in Bangladeshi Taka (TK) with South Asian comma grouping.
 * E.g. 35000 -> "TK 35,000", 210000 -> "TK 2,10,000". Never uses USD or $.
 */
export function formatTaka(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safe < 0;
  const absVal = Math.abs(safe);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(absVal);
  return `${isNegative ? '-' : ''}TK ${formatted}`;
}

export function formatBengaliCount(count: number, unit = ''): string {
  const n = Math.max(0, Math.round(count));
  return unit ? `${n} ${unit}` : `${n}`;
}

export function formatBengaliNumber(n: number): string {
  const safe = Number.isFinite(n) ? Math.round(n) : 0;
  return new Intl.NumberFormat('en-IN').format(safe);
}

/**
 * Formats YYYY-MM-DD into e.g. "November 27, 2026"
 */
export function formatBengaliDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr || '—';
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const monthName = ENGLISH_MONTHS[(m ?? 1) - 1] ?? '';
  return `${monthName} ${d}, ${y}`;
}

/**
 * Formats startDate and endDate into e.g. "November 13 – November 27, 2026"
 */
export function formatPeriodRangeLabel(startDate: string, endDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return `${startDate} – ${endDate}`;
  }
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const sMonth = ENGLISH_MONTHS[(sm ?? 1) - 1] ?? '';
  const eMonth = ENGLISH_MONTHS[(em ?? 1) - 1] ?? '';
  if (sy === ey) {
    return `${sMonth} ${sd} – ${eMonth} ${ed}, ${ey}`;
  }
  return `${sMonth} ${sd}, ${sy} – ${eMonth} ${ed}, ${ey}`;
}

export function formatBengaliDateTime(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '—';
  const y = date.getFullYear();
  const m = ENGLISH_MONTHS[date.getMonth()] ?? '';
  const d = date.getDate();
  const hours = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${m} ${d}, ${y} · ${h12}:${mins} ${period}`;
}

export function getLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Generates possessive heading e.g. "Tanseen's Payment Information"
 */
export function formatEditorPossessive(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "Editor's";
  return trimmed.endsWith('s') || trimmed.endsWith('S') ? `${trimmed}'` : `${trimmed}'s`;
}
