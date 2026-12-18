'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AdminBadge,
  AdminButton,
  AdminDataTable,
  AdminDialog,
  AdminDrawer,
  type AdminBadgeTone,
  type AdminTableColumnDef,
} from '@repo/ui/admin';
import type { TagCategory } from '@repo/schemas';
import { useAdminAuth } from '../auth/AdminAuthProvider';
import { staffRoleHasPermission } from '../auth/staff-permissions';
import { StatGrid, StatTile } from '../design-system/ui';
import type { TagListing } from './tags-store';

const TAG_CATEGORY_OPTIONS: readonly TagCategory[] = [
  'subject',
  'era',
  'theme',
  'movement',
  'place_type',
  'format_lens',
];

function categoryTone(category: TagCategory): AdminBadgeTone {
  switch (category) {
    case 'era':
      return 'accent';
    case 'theme':
      return 'success';
    case 'movement':
      return 'warning';
    case 'format_lens':
      return 'muted';
    case 'subject':
    case 'place_type':
    default:
      return 'default';
  }
}

function slugifyTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

type TagDraft = {
  id?: string;
  label: string;
  slug: string;
  slugTouched: boolean;
  category: TagCategory;
  description: string;
  aliasesText: string;
  featured: boolean;
};

const EMPTY_DRAFT: TagDraft = {
  label: '',
  slug: '',
  slugTouched: false,
  category: 'subject',
  description: '',
  aliasesText: '',
  featured: false,
};

function draftFromTag(tag: TagListing): TagDraft {
  return {
    id: tag.id,
    label: tag.label,
    slug: tag.slug,
    slugTouched: true,
    category: tag.category,
    description: tag.description,
    aliasesText: tag.aliases.join(', '),
    featured: tag.featured,
  };
}

export function TagsManagerDesk({
  initialTags,
  initialQuery = '',
  initialCategory = '',
}: {
  readonly initialTags: readonly TagListing[];
  readonly initialQuery?: string;
  readonly initialCategory?: string;
}) {
  const router = useRouter();
  const { getIdToken, role } = useAdminAuth();
  const canWrite = role ? staffRoleHasPermission(role, 'canonical:write') : false;
  const canMerge = role ? staffRoleHasPermission(role, 'canonical:merge') : false;

  const [tags, setTags] = useState<TagListing[]>([...initialTags]);
  const [search, setSearch] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [featuredOnly, setFeaturedOnly] = useState(false);

  // Edit / Create drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState<TagDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  // Merge dialog state
  const [mergeSource, setMergeSource] = useState<TagListing | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [mergeReason, setMergeReason] = useState('');
  const [merging, setMerging] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);

  const [banner, setBanner] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reloadAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      reloadAbortRef.current?.abort();
    };
  }, []);

  const copyValue = useCallback(async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      setBanner(`Could not copy "${value}" to clipboard.`);
    }
  }, []);

  const hasFilters = Boolean(search.trim() || categoryFilter || featuredOnly);

  const clearFilters = useCallback(() => {
    setSearch('');
    setCategoryFilter('');
    setFeaturedOnly(false);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tags.filter((tag) => {
      if (categoryFilter && tag.category !== categoryFilter) return false;
      if (featuredOnly && !tag.featured) return false;
      if (!q) return true;
      return (
        tag.label.toLowerCase().includes(q) ||
        tag.slug.toLowerCase().includes(q) ||
        tag.aliases.some((alias) => alias.toLowerCase().includes(q))
      );
    });
  }, [tags, search, categoryFilter, featuredOnly]);

  const summaryStats = useMemo(() => {
    const categoriesActive = new Set(tags.map((tag) => tag.category)).size;
    const totalAliases = tags.reduce((sum, tag) => sum + tag.aliases.length, 0);
    const unusedCount = tags.filter((tag) => {
      const u = tag.usage;
      return u.stories + u.entities + u.media + u.sources + u.collections + u.contributors === 0;
    }).length;
    return { categoriesActive, totalAliases, unusedCount };
  }, [tags]);

  function openCreate() {
    setDraft(EMPTY_DRAFT);
    setDrawerError(null);
    setDrawerOpen(true);
  }

  function openEdit(tag: TagListing) {
    setDraft(draftFromTag(tag));
    setDrawerError(null);
    setDrawerOpen(true);
  }

  function openMerge(tag: TagListing) {
    setMergeSource(tag);
    setMergeTargetId('');
    setMergeReason(`Merge "${tag.label}" into canonical tag`);
    setMergeError(null);
  }

  async function reloadTags() {
    reloadAbortRef.current?.abort();
    const controller = new AbortController();
    reloadAbortRef.current = controller;
    try {
      const token = await getIdToken();
      const res = await fetch('/admin/api/tags', {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!res.ok || controller.signal.aborted) return;
      const data = (await res.json().catch(() => null)) as { items?: TagListing[] } | null;
      if (!controller.signal.aborted && Array.isArray(data?.items)) setTags(data.items);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }

  async function handleSaveTag() {
    if (!canWrite) return;
    const label = draft.label.trim();
    const slug = (draft.slugTouched ? draft.slug : slugifyTag(label)).trim();
    if (!label || !slug) {
      setDrawerError('Label and slug are required.');
      return;
    }
    setSaving(true);
    setDrawerError(null);
    try {
      const aliases = draft.aliasesText
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      const token = await getIdToken();
      const res = await fetch('/admin/api/tags', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tag: {
            ...(draft.id ? { id: draft.id } : {}),
            slug,
            label,
            description: draft.description.trim(),
            category: draft.category,
            aliases,
            featured: draft.featured,
          },
          reason: draft.id ? `Update canonical tag "${label}"` : `Create canonical tag "${label}"`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not save tag.');
      await reloadTags();
      setDrawerOpen(false);
      setBanner(draft.id ? `Updated tag "${label}".` : `Created canonical tag "${label}".`);
      router.refresh();
    } catch (error) {
      setDrawerError(error instanceof Error ? error.message : 'Could not save tag.');
    } finally {
      setSaving(false);
    }
  }

  async function handleMerge() {
    if (!mergeSource || !mergeTargetId || !canMerge) return;
    setMerging(true);
    setMergeError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/admin/api/tags/merge', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sourceTagId: mergeSource.id,
          targetTagId: mergeTargetId,
          reason: mergeReason.trim() || `Merge "${mergeSource.label}" into canonical tag`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Merge failed.');
      const target = tags.find((t) => t.id === mergeTargetId);
      await reloadTags();
      setMergeSource(null);
      setBanner(
        `Merged "${mergeSource.label}" into "${target?.label ?? 'target tag'}" and preserved its label as an alias.`,
      );
      router.refresh();
    } catch (error) {
      setMergeError(error instanceof Error ? error.message : 'Merge failed.');
    } finally {
      setMerging(false);
    }
  }

  const columns = useMemo<AdminTableColumnDef<TagListing>[]>(
    () => [
      {
        accessorKey: 'label',
        header: 'Tag',
        cell: ({ row }) => {
          const tag = row.original;
          return (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <strong>{tag.label}</strong>
                {tag.featured ? <AdminBadge tone="accent">Featured</AdminBadge> : null}
              </div>
              <div className="ds-mono" style={{ fontSize: 11.5, color: 'var(--ds-ink-subtle)' }}>
                /topics/{tag.slug}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'category',
        header: 'Category',
        cell: ({ row }) => (
          <AdminBadge tone={categoryTone(row.original.category)}>
            {row.original.category.replaceAll('_', ' ')}
          </AdminBadge>
        ),
      },
      {
        id: 'stories',
        accessorFn: (row) => row.usage.stories,
        header: 'Stories',
        cell: ({ row }) => <span className="ds-mono">{row.original.usage.stories}</span>,
      },
      {
        id: 'entities',
        accessorFn: (row) => row.usage.entities,
        header: 'Entities',
        cell: ({ row }) => <span className="ds-mono">{row.original.usage.entities}</span>,
      },
      {
        id: 'media',
        accessorFn: (row) => row.usage.media + row.usage.sources + row.usage.contributors,
        header: 'Other assets',
        cell: ({ row }) => {
          const u = row.original.usage;
          const total = u.media + u.sources + u.collections + u.contributors;
          return <span className="ds-mono">{total}</span>;
        },
      },
      {
        id: 'aliases',
        header: 'Aliases',
        enableSorting: false,
        cell: ({ row }) => (
          <span style={{ color: 'var(--ds-ink-subtle)', fontSize: 12 }}>
            {row.original.aliases.length > 0 ? row.original.aliases.join(', ') : 'None'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: ({ row }) => {
          const tag = row.original;
          const slugCopyKey = `slug:${tag.id}`;
          return (
            <div className="ds-adm-row" style={{ gap: 6 }}>
              <AdminButton
                variant="ghost"
                size="sm"
                onClick={() => void copyValue(slugCopyKey, tag.slug)}
                aria-label={`Copy slug ${tag.slug}`}
              >
                {copiedKey === slugCopyKey ? 'Copied' : 'Copy slug'}
              </AdminButton>
              <Link
                href={`/topics/${tag.slug}`}
                target="_blank"
                rel="noreferrer"
                className="ds-adm-btn ds-adm-btn--ghost ds-adm-btn--sm"
              >
                Hub
              </Link>
              {canWrite ? (
                <AdminButton variant="secondary" size="sm" onClick={() => openEdit(tag)}>
                  Edit
                </AdminButton>
              ) : null}
              {canMerge ? (
                <AdminButton variant="ghost" size="sm" onClick={() => openMerge(tag)}>
                  Merge
                </AdminButton>
              ) : null}
            </div>
          );
        },
      },
    ],
    [canWrite, canMerge, copiedKey, copyValue],
  );

  const mergeCandidates = useMemo(
    () => (mergeSource ? tags.filter((t) => t.id !== mergeSource.id) : []),
    [tags, mergeSource],
  );

  return (
    <div className="ds-adm-stack">
      <StatGrid label="Taxonomy coverage">
        <StatTile
          label="Matching filter"
          value={filtered.length.toLocaleString()}
          hint={`of ${tags.length.toLocaleString()} canonical tags`}
        />
        <StatTile
          label="Categories active"
          value={`${summaryStats.categoriesActive} of ${TAG_CATEGORY_OPTIONS.length}`}
        />
        <StatTile
          label="Aliases"
          value={summaryStats.totalAliases.toLocaleString()}
          hint="resolve to canonical slugs"
        />
        <StatTile
          label="Unused tags"
          value={summaryStats.unusedCount.toLocaleString()}
          tone={summaryStats.unusedCount > 0 ? 'attention' : 'muted'}
          hint="0 stories, entities, or assets"
        />
      </StatGrid>

      {banner ? (
        <p className="ds-adm-alert" role="status">
          {banner}
        </p>
      ) : null}

      <div
        style={{
          border: '1px solid var(--ds-border)',
          borderRadius: 6,
          background: 'var(--ds-surface)',
          overflow: 'hidden',
        }}
      >
        <div className="ds-adm-toolbar">
          <div className="ds-adm-row" style={{ flex: 1 }}>
            <input
              type="search"
              className="ds-adm-input"
              style={{ maxWidth: 280 }}
              placeholder="Filter tags by name, slug, or alias..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Filter canonical tags"
            />
            <select
              className="ds-adm-select"
              style={{ maxWidth: 180 }}
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {TAG_CATEGORY_OPTIONS.map((category) => (
                <option key={category} value={category}>
                  {category.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
            <label className="ds-adm-check">
              <input
                type="checkbox"
                checked={featuredOnly}
                onChange={(event) => setFeaturedOnly(event.target.checked)}
              />
              <span>Featured only</span>
            </label>
            {hasFilters ? (
              <AdminButton variant="ghost" size="sm" onClick={clearFilters}>
                Clear search
              </AdminButton>
            ) : null}
          </div>
          <div className="ds-adm-row">
            <span className="ds-mono" style={{ fontSize: 12, color: 'var(--ds-ink-subtle)' }}>
              {filtered.length} of {tags.length}
            </span>
            {canWrite ? (
              <AdminButton variant="primary" size="sm" onClick={openCreate}>
                + New tag
              </AdminButton>
            ) : null}
          </div>
        </div>

        <AdminDataTable
          data={filtered}
          columns={columns}
          emptyMessage="No canonical tags match this filter."
        />
      </div>

      <AdminDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        side="right"
        width="460px"
        title={draft.id ? `Edit tag: ${draft.label}` : 'New canonical tag'}
      >
        <div className="ds-adm-stack">
          {drawerError ? (
            <p className="ds-adm-alert ds-adm-alert--error" role="alert">
              {drawerError}
            </p>
          ) : null}

          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="tag-label">
              Label
            </label>
            <input
              id="tag-label"
              type="text"
              className="ds-adm-input"
              value={draft.label}
              onChange={(event) => {
                const label = event.target.value;
                setDraft((prev) => ({
                  ...prev,
                  label,
                  slug: prev.slugTouched ? prev.slug : slugifyTag(label),
                }));
              }}
              placeholder="School segregation"
            />
          </div>

          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="tag-slug">
              Canonical slug
            </label>
            <div className="ds-adm-row" style={{ gap: 6 }}>
              <input
                id="tag-slug"
                type="text"
                className="ds-adm-input ds-mono"
                style={{ flex: 1 }}
                value={draft.slug}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    slug: slugifyTag(event.target.value),
                    slugTouched: true,
                  }))
                }
                placeholder="school-segregation"
              />
              {draft.slug ? (
                <AdminButton
                  variant="secondary"
                  size="sm"
                  onClick={() => void copyValue('drawer:slug', draft.slug)}
                >
                  {copiedKey === 'drawer:slug' ? 'Copied' : 'Copy slug'}
                </AdminButton>
              ) : null}
            </div>
            <p className="ds-adm-field__hint">
              Public topic hub URL: /topics/{draft.slug || 'slug'}
            </p>
          </div>

          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="tag-category">
              Category
            </label>
            <select
              id="tag-category"
              className="ds-adm-select"
              value={draft.category}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, category: event.target.value as TagCategory }))
              }
            >
              {TAG_CATEGORY_OPTIONS.map((category) => (
                <option key={category} value={category}>
                  {category.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="tag-description">
              Scope note (shown on /topics/[slug])
            </label>
            <textarea
              id="tag-description"
              className="ds-adm-textarea"
              value={draft.description}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, description: event.target.value }))
              }
              placeholder="Short neutral description of what belongs under this filing label."
            />
          </div>

          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="tag-aliases">
              Aliases (comma-separated)
            </label>
            <input
              id="tag-aliases"
              type="text"
              className="ds-adm-input"
              value={draft.aliasesText}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, aliasesText: event.target.value }))
              }
              placeholder="Jim Crow schools, segregated schools"
            />
            <p className="ds-adm-field__hint">
              Aliases resolve automatically to this canonical tag when authors enter tags on
              stories.
            </p>
          </div>

          <label className="ds-adm-check">
            <input
              type="checkbox"
              checked={draft.featured}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, featured: event.target.checked }))
              }
            />
            <span>Feature this tag in the public topic filter bar</span>
          </label>

          <div className="ds-adm-row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
            <AdminButton variant="ghost" onClick={() => setDrawerOpen(false)} disabled={saving}>
              Cancel
            </AdminButton>
            <AdminButton variant="primary" disabled={saving} onClick={() => void handleSaveTag()}>
              {saving ? 'Saving...' : 'Save tag'}
            </AdminButton>
          </div>
        </div>
      </AdminDrawer>

      <AdminDialog
        open={Boolean(mergeSource)}
        onOpenChange={(open) => {
          if (!open) setMergeSource(null);
        }}
        title={mergeSource ? `Merge "${mergeSource.label}"` : 'Merge tag'}
        description="Re-points every story, entity, media asset, source, collection, and contributor from the retired tag onto the surviving tag in one atomic transaction."
        width="540px"
        footer={
          <>
            <AdminButton variant="ghost" onClick={() => setMergeSource(null)} disabled={merging}>
              Cancel
            </AdminButton>
            <AdminButton
              variant="danger"
              disabled={!mergeTargetId || merging}
              onClick={() => void handleMerge()}
            >
              {merging ? 'Merging...' : 'Merge and archive source tag'}
            </AdminButton>
          </>
        }
      >
        {mergeSource ? (
          <div className="ds-adm-stack">
            {mergeError ? (
              <p className="ds-adm-alert ds-adm-alert--error" role="alert">
                {mergeError}
              </p>
            ) : null}

            <p className="ds-adm-alert">
              Moving <strong>{mergeSource.usage.stories}</strong> stories,{' '}
              <strong>{mergeSource.usage.entities}</strong> entities,{' '}
              <strong>{mergeSource.usage.media}</strong> media assets,{' '}
              <strong>{mergeSource.usage.sources}</strong> sources, and{' '}
              <strong>{mergeSource.usage.contributors}</strong> contributors. &ldquo;
              {mergeSource.label}&rdquo; will be retained as an alias on the surviving tag.
            </p>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="merge-target">
                Surviving canonical tag
              </label>
              <select
                id="merge-target"
                className="ds-adm-select"
                value={mergeTargetId}
                onChange={(event) => setMergeTargetId(event.target.value)}
              >
                <option value="">Select surviving tag...</option>
                {mergeCandidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.label} ({candidate.slug})
                  </option>
                ))}
              </select>
            </div>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="merge-reason">
                Audit reason
              </label>
              <input
                id="merge-reason"
                type="text"
                className="ds-adm-input"
                value={mergeReason}
                onChange={(event) => setMergeReason(event.target.value)}
              />
            </div>
          </div>
        ) : null}
      </AdminDialog>
    </div>
  );
}
