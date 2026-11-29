export const SCHEMA_LIMITS = {
  NAME_MIN: 1,
  NAME_MAX: 120,
  EMAIL_MAX: 200,
  TITLE_MIN: 2,
  TITLE_MAX: 200,
  URL_MIN: 8,
  URL_MAX: 500,
  NOTE_MAX: 500,
  EXCLUSION_MIN: 3,
  EXCLUSION_MAX: 300,
  TRX_MAX: 120,
  PHONE_MAX: 40,
} as const;

export function isValidIdFormat(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function isValidDateStr(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function validateVideoUrl(rawUrl: string): { valid: boolean; error?: string; cleanedUrl?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Video link is required.' };
  }
  if (trimmed.length < SCHEMA_LIMITS.URL_MIN || trimmed.length > SCHEMA_LIMITS.URL_MAX) {
    return { valid: false, error: 'Video link must be between 8 and 500 characters.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Please enter a valid http:// or https:// video link.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// or https:// links are allowed.' };
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return { valid: false, error: 'The link domain name is invalid.' };
  }
  return { valid: true, cleanedUrl: parsed.toString() };
}

/**
 * Normalizes a video URL for duplicate submission detection:
 * - lowercases hostname
 * - strips www., trailing slashes, and tracking params (utm_*, si, fbclid)
 * - standardizes youtu.be/<id> to youtube.com/watch?v=<id>
 */
export function normalizeVideoUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id) {
        return `https://youtube.com/watch?v=${id}`;
      }
    }
    const cleanParams = new URLSearchParams();
    for (const [key, val] of parsed.searchParams.entries()) {
      const lower = key.toLowerCase();
      if (lower.startsWith('utm_') || lower === 'si' || lower === 'fbclid' || lower === 'usp') {
        continue;
      }
      cleanParams.append(key, val);
    }
    cleanParams.sort();
    const qs = cleanParams.toString();
    const pathname = parsed.pathname.replace(/\/+$/, '') || '';
    return `https://${host}${pathname}${qs ? `?${qs}` : ''}`;
  } catch {
    return trimmed;
  }
}

export function validateSubmissionInput(input: {
  title: string;
  videoUrl: string;
  workDate: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  if (title.length < SCHEMA_LIMITS.TITLE_MIN || title.length > SCHEMA_LIMITS.TITLE_MAX) {
    errors.title = 'Video title must be between 2 and 200 characters.';
  }
  const urlCheck = validateVideoUrl(input.videoUrl);
  if (!urlCheck.valid) {
    errors.videoUrl = urlCheck.error ?? 'Please enter a valid video link.';
  }
  if (!isValidDateStr(input.workDate)) {
    errors.workDate = 'Please select a valid work date.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= SCHEMA_LIMITS.EMAIL_MAX && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function generateUniqueSubmissionId(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SUB-${y}${m}${d}-${rand}`;
}

export function generateUniqueId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}
