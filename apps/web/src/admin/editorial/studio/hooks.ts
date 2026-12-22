'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThemeImpactPacketView } from '@repo/domain';
import type { RecordMeta } from './tag-suggestions';
import type { RegistryFigureListing } from '../body/studio-context';

type EditorialCatalogData = {
  readonly packets: readonly ThemeImpactPacketView[];
  readonly figures: readonly RegistryFigureListing[];
};

const EDITORIAL_CATALOG_TTL_MS = 60_000;
let cachedEditorialCatalog: {
  readonly data: EditorialCatalogData;
  readonly expiresAt: number;
} | null = null;
let inFlightEditorialCatalog: Promise<EditorialCatalogData | null> | null = null;

async function loadEditorialCatalogCached(
  getIdToken: () => Promise<string | null>,
): Promise<EditorialCatalogData | null> {
  if (cachedEditorialCatalog && cachedEditorialCatalog.expiresAt > Date.now()) {
    return cachedEditorialCatalog.data;
  }
  if (inFlightEditorialCatalog) {
    return inFlightEditorialCatalog;
  }
  const request = (async (): Promise<EditorialCatalogData | null> => {
    try {
      const token = await getIdToken();
      if (!token) return null;
      const response = await fetch('/admin/api/editorial/packets', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return null;
      const body = (await response.json()) as {
        packets?: ThemeImpactPacketView[];
        figures?: RegistryFigureListing[];
      };
      const data: EditorialCatalogData = {
        packets: Array.isArray(body.packets) ? body.packets : [],
        figures: Array.isArray(body.figures) ? body.figures : [],
      };
      cachedEditorialCatalog = { data, expiresAt: Date.now() + EDITORIAL_CATALOG_TTL_MS };
      return data;
    } catch {
      return null;
    }
  })().finally(() => {
    if (inFlightEditorialCatalog === request) {
      inFlightEditorialCatalog = null;
    }
  });
  inFlightEditorialCatalog = request;
  return request;
}

export function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/** A small value kept in localStorage. Storage may be blocked, so every access is guarded. */
export function useStoredState<T>(key: string, initial: T): [T, (next: T) => void] {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      /* Keep the default. */
    }
    // The key is fixed for a mounted studio.
  }, [key]);
  const set = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* The studio still works for this visit. */
      }
    },
    [key],
  );
  return [value, set];
}

/** The current time, refreshed on an interval so relative times stay honest. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** Facets of the published records a story links to, fetched once per distinct uncached id. */
export function useRecordMeta(
  ids: readonly string[],
  getIdToken: () => Promise<string | null>,
): Record<string, RecordMeta> {
  const [meta, setMeta] = useState<Record<string, RecordMeta>>({});
  const metaRef = useRef<Record<string, RecordMeta>>(meta);
  metaRef.current = meta;
  const key = [...new Set(ids.filter(Boolean))].sort().join(',');
  useEffect(() => {
    if (!key) return;
    const missingIds = key
      .split(',')
      .filter((id) => id.length > 0 && !(id in metaRef.current))
      .slice(0, 100);
    if (missingIds.length === 0) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const stillMissing = missingIds.filter((id) => !(id in metaRef.current));
        if (stillMissing.length === 0 || controller.signal.aborted) return;
        const token = await getIdToken();
        if (!token || controller.signal.aborted) return;
        const response = await fetch(
          `/admin/api/editorial/entities/meta?ids=${encodeURIComponent(stillMissing.join(','))}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        );
        if (!response.ok || controller.signal.aborted) return;
        const data = (await response.json()) as { items: RecordMeta[] };
        if (controller.signal.aborted) return;
        setMeta((previous) => {
          const next = {
            ...previous,
            ...Object.fromEntries(data.items.map((item) => [item.id, item])),
          };
          metaRef.current = next;
          return next;
        });
      } catch {
        /* Suggestions are optional; the studio works without them. */
      }
    }, 800);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, getIdToken]);
  return meta;
}

/** Loads active-release ThemeImpact packets and registry Data Figures, cached for 60s. */
export function useEditorialCatalog(getIdToken: () => Promise<string | null>): {
  readonly packets: readonly ThemeImpactPacketView[];
  readonly figures: readonly RegistryFigureListing[];
} {
  const [packets, setPackets] = useState<readonly ThemeImpactPacketView[]>(() =>
    cachedEditorialCatalog && cachedEditorialCatalog.expiresAt > Date.now()
      ? cachedEditorialCatalog.data.packets
      : [],
  );
  const [figures, setFigures] = useState<readonly RegistryFigureListing[]>(() =>
    cachedEditorialCatalog && cachedEditorialCatalog.expiresAt > Date.now()
      ? cachedEditorialCatalog.data.figures
      : [],
  );
  useEffect(() => {
    let canceled = false;
    void loadEditorialCatalogCached(getIdToken).then((data) => {
      if (canceled || !data) return;
      setPackets(data.packets);
      setFigures(data.figures);
    });
    return () => {
      canceled = true;
    };
  }, [getIdToken]);
  return { packets, figures };
}
