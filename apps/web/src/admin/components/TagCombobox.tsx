'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AdminBadge } from '@repo/ui/admin';
import { useAdminAuth } from '../auth/AdminAuthProvider';
import type { TagListing } from '../editorial/tags-store';

const TAGS_CACHE_TTL_MS = 60_000;
let cachedTags: { readonly items: TagListing[]; readonly expiresAt: number } | null = null;
let inFlightTags: Promise<TagListing[] | null> | null = null;
let tagsCacheGeneration = 0;

function invalidateTagsCache(): void {
  tagsCacheGeneration += 1;
  cachedTags = null;
  inFlightTags = null;
}

async function loadTagsCached(
  getIdToken: () => Promise<string | null>,
): Promise<TagListing[] | null> {
  if (cachedTags && cachedTags.expiresAt > Date.now()) {
    return cachedTags.items;
  }
  if (inFlightTags) {
    return inFlightTags;
  }
  const generation = tagsCacheGeneration;
  const request = (async (): Promise<TagListing[] | null> => {
    const token = await getIdToken();
    if (!token) return null;
    const res = await fetch('/admin/api/tags', {
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => null);
    if (!res?.ok) return null;
    const data = (await res.json().catch(() => null)) as { items?: TagListing[] } | null;
    if (!Array.isArray(data?.items)) return null;
    if (generation === tagsCacheGeneration) {
      cachedTags = { items: data.items, expiresAt: Date.now() + TAGS_CACHE_TTL_MS };
    }
    return data.items;
  })().finally(() => {
    if (inFlightTags === request) {
      inFlightTags = null;
    }
  });
  inFlightTags = request;
  return request;
}

function slugifyLocal(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export type TagComboboxProps = {
  readonly label?: string;
  readonly hint?: string;
  readonly placeholder?: string;
  readonly availableTags?: readonly TagListing[];
  readonly selectedIds: readonly string[];
  readonly onChange: (nextIds: string[]) => void;
  readonly onTagCreated?: (tag: TagListing) => void;
  readonly disabled?: boolean;
  readonly allowCreate?: boolean;
  readonly maxTags?: number;
};

export function TagCombobox({
  label = 'Tags',
  hint,
  placeholder = 'Search tags by name, slug, or alias...',
  availableTags,
  selectedIds,
  onChange,
  onTagCreated,
  disabled = false,
  allowCreate = true,
  maxTags = 20,
}: TagComboboxProps) {
  const inputId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const { getIdToken } = useAdminAuth();

  const [fetchedTags, setFetchedTags] = useState<TagListing[]>([]);
  const [createdTags, setCreatedTags] = useState<TagListing[]>([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (availableTags !== undefined) return;
    let cancelled = false;
    void loadTagsCached(getIdToken).then((items) => {
      if (!cancelled && items) setFetchedTags(items);
    });
    return () => {
      cancelled = true;
    };
  }, [availableTags, getIdToken]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const allTags = useMemo(() => {
    const map = new Map<string, TagListing>();
    for (const tag of availableTags ?? fetchedTags) map.set(tag.id, tag);
    for (const tag of createdTags) map.set(tag.id, tag);
    return [...map.values()];
  }, [availableTags, fetchedTags, createdTags]);

  const tagById = useMemo(() => new Map(allTags.map((t) => [t.id, t] as const)), [allTags]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedTags = useMemo(
    () => selectedIds.map((id) => tagById.get(id)).filter((t): t is TagListing => Boolean(t)),
    [selectedIds, tagById],
  );

  const trimmed = query.trim();
  const needle = trimmed.toLowerCase();
  const candidateSlug = slugifyLocal(trimmed);

  const matches = useMemo(() => {
    const unselected = allTags.filter((tag) => !selectedSet.has(tag.id));
    if (!needle) return unselected.slice(0, 12);
    return unselected
      .filter(
        (tag) =>
          tag.label.toLowerCase().includes(needle) ||
          tag.slug.toLowerCase().includes(needle) ||
          tag.aliases.some((alias) => alias.toLowerCase().includes(needle)),
      )
      .slice(0, 12);
  }, [allTags, selectedSet, needle]);

  const exactExists = useMemo(() => {
    if (!candidateSlug) return true;
    return allTags.some(
      (tag) =>
        tag.slug === candidateSlug ||
        tag.label.toLowerCase() === needle ||
        tag.aliases.some((alias) => alias.toLowerCase() === needle),
    );
  }, [allTags, candidateSlug, needle]);

  const atLimit = selectedIds.length >= maxTags;
  const canCreate =
    allowCreate && !disabled && !atLimit && candidateSlug.length > 0 && !exactExists;

  function addTag(id: string) {
    if (disabled || atLimit || selectedSet.has(id)) return;
    onChange([...selectedIds, id]);
    setQuery('');
    setError(null);
  }

  function removeTag(id: string) {
    if (disabled) return;
    onChange(selectedIds.filter((value) => value !== id));
  }

  async function createTag() {
    if (!canCreate || creating) return;
    setCreating(true);
    setError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/admin/api/tags', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tag: {
            slug: candidateSlug,
            label: trimmed.slice(0, 80),
            description: '',
            category: 'subject',
            aliases: [],
            featured: false,
          },
          reason: `Create canonical tag "${trimmed.slice(0, 80)}"`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        slug?: string;
        error?: string;
      };
      if (!res.ok || !data.id || !data.slug) {
        throw new Error(data.error || 'Could not create tag.');
      }
      const created: TagListing = {
        id: data.id,
        slug: data.slug,
        label: trimmed.slice(0, 80),
        description: '',
        category: 'subject',
        aliases: [],
        featured: false,
        archivedAt: null,
        usage: { stories: 0, entities: 0, media: 0, sources: 0, collections: 0, contributors: 0 },
      };
      invalidateTagsCache();
      setCreatedTags((prev) => [...prev, created]);
      onTagCreated?.(created);
      onChange([...selectedIds, created.id]);
      setQuery('');
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create tag.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="ds-adm-field" ref={rootRef}>
      <label className="ds-adm-field__label" htmlFor={inputId}>
        {label}
      </label>

      {selectedTags.length > 0 ? (
        <div className="ds-adm-chip-list" aria-label={`Selected ${label.toLowerCase()}`}>
          {selectedTags.map((tag) => (
            <span key={tag.id} className="ds-adm-chip">
              <span>{tag.label}</span>
              {!disabled ? (
                <button
                  type="button"
                  className="ds-adm-chip__remove"
                  aria-label={`Remove ${tag.label}`}
                  onClick={() => removeTag(tag.id)}
                >
                  ×
                </button>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}

      <div className="ds-adm-combo">
        <input
          id={inputId}
          type="text"
          className="ds-adm-input"
          value={query}
          disabled={disabled || atLimit}
          placeholder={atLimit ? `Limit of ${maxTags} tags reached` : placeholder}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setOpen(false);
            } else if (event.key === 'Enter') {
              event.preventDefault();
              if (matches[0]) {
                addTag(matches[0].id);
              } else if (canCreate) {
                void createTag();
              }
            }
          }}
          aria-expanded={open}
          aria-autocomplete="list"
          role="combobox"
          aria-controls={`${inputId}-listbox`}
        />

        {open && !disabled && !atLimit ? (
          <ul className="ds-adm-combo__list" id={`${inputId}-listbox`} role="listbox">
            {matches.map((tag) => (
              <li key={tag.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  className="ds-adm-combo__option"
                  onClick={() => addTag(tag.id)}
                >
                  <span>
                    {tag.label}{' '}
                    <span
                      className="ds-mono"
                      style={{ fontSize: 11, color: 'var(--ds-ink-subtle)' }}
                    >
                      {tag.slug}
                    </span>
                  </span>
                  <AdminBadge tone="muted">{tag.category.replaceAll('_', ' ')}</AdminBadge>
                </button>
              </li>
            ))}
            {matches.length === 0 && !canCreate ? (
              <li style={{ padding: '8px 10px', fontSize: 12.5, color: 'var(--ds-ink-subtle)' }}>
                No matching tags.
              </li>
            ) : null}
            {canCreate ? (
              <li>
                <button
                  type="button"
                  className="ds-adm-combo__option ds-adm-combo__option--create"
                  disabled={creating}
                  onClick={() => void createTag()}
                >
                  <span>
                    {creating ? 'Creating tag...' : `+ Create canonical tag "${trimmed}"`}
                  </span>
                  <span className="ds-mono" style={{ fontSize: 11 }}>
                    {candidateSlug}
                  </span>
                </button>
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>

      {hint ? <p className="ds-adm-field__hint">{hint}</p> : null}
      {error ? (
        <p className="ds-adm-alert ds-adm-alert--error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
