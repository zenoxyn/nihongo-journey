export function getLocalDateString(isoUtc: string, timezone: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Timestamp UTC tidak valid: ${isoUtc}`);
  }
  try {
    // en-CA yields YYYY-MM-DD deterministically
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
    return formatted;
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }
}

export function addLocalDaysToDateString(localDate: string, days: number): string {
  const [y, m, d] = localDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getEndOfLocalDayUtc(referenceIsoUtc: string, timezone: string): string {
  const localDate = getLocalDateString(referenceIsoUtc, timezone);
  const [y, m, d] = localDate.split('-').map(Number);
  // Start around local midnight + 24h in UTC and binary-adjust until local date matches target
  let probeMs = Date.UTC(y, m - 1, d, 23, 59, 59, 999);
  // Scan +/- 15 hours in 15-minute steps to handle any IANA offset cleanly, then fine-tune to exact ms
  const baseMs = Date.UTC(y, m - 1, d, 12, 0, 0, 0);
  let lastMatchingMs = baseMs;
  for (let offsetMin = -14 * 60; offsetMin <= 14 * 60; offsetMin += 15) {
    const candidate = baseMs + offsetMin * 60_000;
    if (getLocalDateString(new Date(candidate).toISOString(), timezone) === localDate) {
      if (candidate > lastMatchingMs) lastMatchingMs = candidate;
    }
  }
  // Refine forward to exact millisecond before localDate flips
  let lo = lastMatchingMs;
  let hi = lastMatchingMs + 30 * 60_000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (getLocalDateString(new Date(mid).toISOString(), timezone) === localDate) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  probeMs = lo;
  return new Date(probeMs).toISOString();
}

export function addMinutesUtc(isoUtc: string, minutes: number): string {
  return new Date(new Date(isoUtc).getTime() + minutes * 60_000).toISOString();
}

export function addDaysUtc(isoUtc: string, days: number): string {
  return new Date(new Date(isoUtc).getTime() + days * 86_400_000).toISOString();
}
