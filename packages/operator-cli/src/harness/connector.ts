import { parseCsvRows } from './csv.js';
import type { HarnessSourceRecord } from '@repo/research-kernel';

export type HarnessRawSubject = HarnessSourceRecord;

export interface ConnectorFetchOptions {
  readonly query?: string;
  readonly limit?: number;
  readonly state?: string;
  readonly county?: string;
}

function parseCoordinate(raw: string | undefined, maxAbs: number): number | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const value = Number(trimmed);
  return Number.isFinite(value) && Math.abs(value) <= maxAbs ? value : undefined;
}

/** Normalizes a supplied NPS Network to Freedom record. */
export function parseNpsNetworkToFreedomRow(row: Record<string, string>): HarnessRawSubject {
  const latitude = parseCoordinate(row.latitude, 90);
  const longitude = parseCoordinate(row.longitude, 180);
  const coords =
    latitude !== undefined && longitude !== undefined ? { latitude, longitude } : undefined;
  const stablePart = (row.id?.trim() || row.name?.trim() || '').trim();
  if (!stablePart) {
    throw new Error('NPS Network to Freedom row requires an id or name');
  }
  const sourceUrl = row.source_url?.trim();
  const cites = sourceUrl && /^https?:\/\//iu.test(sourceUrl) ? [sourceUrl] : [];

  return {
    id: `nps-ntf:${stablePart}`,
    connectorKind: 'nps_network_to_freedom',
    title: row.name?.trim() || 'Untitled NTF Site',
    description: row.abstract || row.description || '',
    ...(coords ? { coordinates: coords } : {}),
    ...(row.address || row.city ? { locationName: row.address || row.city } : {}),
    ...(row.county ? { county: row.county } : {}),
    ...(row.state ? { state: row.state } : {}),
    cites,
    rawRecord: row as unknown as Record<string, unknown>,
  };
}

/** Ingests Network to Freedom items from CSV data. */
export function fetchNpsNetworkToFreedom(
  csvData: string,
  options: ConnectorFetchOptions = {},
): readonly HarnessRawSubject[] {
  const lines = parseCsvRows(csvData);
  const headers = lines[0]?.map((header) => header.trim());
  if (!headers) return [];
  const subjects: HarnessRawSubject[] = [];

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    if (rawLine === undefined) continue;
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      if (header) row[header] = rawLine[idx] || '';
    });

    if (options.state && row.state?.toLowerCase() !== options.state.toLowerCase()) continue;
    if (options.county && row.county?.toLowerCase() !== options.county.toLowerCase()) continue;

    subjects.push(parseNpsNetworkToFreedomRow(row));
    if (options.limit && subjects.length >= options.limit) break;
  }

  return subjects;
}

/** Normalizes supplied DPLA API records; this function does not fetch them. */
export function fetchDplaItems(
  results: readonly Record<string, unknown>[],
  options: ConnectorFetchOptions = {},
): readonly HarnessRawSubject[] {
  const limit = options.limit ?? 100;
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw new Error('DPLA limit must be a positive integer');
  return results
    .map((item) => {
      if (typeof item.id !== 'string' || !item.id.trim())
        throw new Error('DPLA record requires a stable id');
      const sourceResource = (item.sourceResource || {}) as Record<string, unknown>;
      const title = Array.isArray(sourceResource.title)
        ? sourceResource.title[0]
        : sourceResource.title || 'Untitled DPLA Record';
      const description = Array.isArray(sourceResource.description)
        ? sourceResource.description.join(' ')
        : sourceResource.description || '';

      const isShownAt =
        typeof item.isShownAt === 'string' && /^https?:\/\//iu.test(item.isShownAt.trim())
          ? [item.isShownAt.trim()]
          : [];

      return {
        id: `dpla:${item.id}`,
        connectorKind: 'dpla' as const,
        title: String(title),
        description: String(description),
        cites: isShownAt,
        rawRecord: item,
      };
    })
    .filter((subject) => {
      if (options.query) {
        const needle = options.query.toLowerCase();
        return (
          subject.title.toLowerCase().includes(needle) ||
          subject.description.toLowerCase().includes(needle)
        );
      }
      return true;
    })
    .slice(0, limit);
}
