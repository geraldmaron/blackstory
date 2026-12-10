/**
 * The years a president held office, read from the entry's own `eraLabel` ("1789–1797",
 * "1885–1889, 1893–1897", "2025–present"). One pair per term, in the order written; a label
 * with no four-digit year gives none. A single year is a term inside that year; "present" runs
 * to `currentYear`.
 */
export function termSpans(
  label: string,
  currentYear: number,
): readonly (readonly [number, number])[] {
  const spans: (readonly [number, number])[] = [];
  for (const match of label.matchAll(/(\d{4})(?:\s*[–—-]\s*(\d{4}|present|now))?/gi)) {
    const start = Number(match[1]);
    const to = match[2];
    const end = to === undefined ? start : /^\d/.test(to) ? Number(to) : currentYear;
    if (end >= start) spans.push([start, end]);
  }
  return spans;
}
