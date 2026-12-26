import type { PersonCohortRecord } from './stage-person-cohort.ts';

const TEXT_FIELDS = [
  'id',
  'displayName',
  'summary',
  'historicalContext',
  'city',
  'state',
  'era',
  'canonicalUrl',
  'reviewBasis',
] as const;

/** Validates a drafted person file. Throws on the first record that could not be staged honestly. */
export function parsePersonFile(value: unknown): readonly PersonCohortRecord[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) {
    throw new Error('the person file must be a JSON array of 1 to 20 records');
  }
  return value.map((item: unknown) => {
    const row = (item ?? {}) as Record<string, unknown>;
    for (const field of TEXT_FIELDS) {
      if (typeof row[field] !== 'string' || row[field].trim().length === 0) {
        throw new Error(`${String(row.id)}: ${field} is required`);
      }
    }
    if (!/^[A-Za-z0-9._:-]{3,180}$/u.test(row.id as string)) throw new Error('invalid id');
    if (!Number.isFinite(row.lat) || !Number.isFinite(row.lng)) {
      throw new Error(`${String(row.id)}: lat and lng are required`);
    }
    if (row.livingStatus !== undefined && row.livingStatus !== 'deceased') {
      throw new Error(`${String(row.id)}: only deceased people can be staged from a file`);
    }
    if (!/died/iu.test(row.reviewBasis as string) || !/[0-9]{4}/u.test(row.reviewBasis as string)) {
      throw new Error(`${String(row.id)}: reviewBasis must name the death date`);
    }
    const evidence = Array.isArray(row.evidence) ? (row.evidence as Record<string, unknown>[]) : [];
    const quoted = evidence.every((e) =>
      [e.sourceUrl, e.title, e.quote].every((v) => typeof v === 'string' && v.trim().length > 0),
    );
    if (evidence.length < 2 || !quoted) {
      throw new Error(`${String(row.id)}: at least two quoted sources are required`);
    }
    return row as unknown as PersonCohortRecord;
  });
}
