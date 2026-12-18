'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AdminBadge,
  AdminButton,
  AdminDataTable,
  AdminDialog,
  AdminMenu,
  type AdminTableColumnDef,
} from '@repo/ui/admin';
import { useAdminAuth } from '@/admin/auth/AdminAuthProvider';
import { staffRoleHasPermission } from '@/admin/auth/staff-permissions';
import { DeskTitleBar } from '../design-system/ui';
import type { StoryListRow } from './store';
import { filterStoryListRows, resolveStoryDriftStatus } from './story-list-logic';
import { getStoryLayoutTemplate, STORY_LAYOUT_TEMPLATES } from './studio/layouts';
import { LayoutWireframe } from './studio/LayoutWireframe';
import './editorial-studio.css';

const DRIFT_BADGE: Record<
  ReturnType<typeof resolveStoryDriftStatus>,
  { readonly label: string; readonly tone: 'success' | 'warning' | 'accent' | 'muted' | 'danger' }
> = {
  live_in_sync: { label: 'Live · in sync', tone: 'success' },
  unpublished_changes: { label: 'Draft ahead of live', tone: 'warning' },
  scheduled: { label: 'Scheduled', tone: 'accent' },
  draft_only: { label: 'Draft only', tone: 'muted' },
  archived: { label: 'Archived', tone: 'danger' },
};

function formatUpdated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function StoryList({ items }: { items: readonly StoryListRow[] }) {
  const router = useRouter();
  const { getIdToken, role } = useAdminAuth();
  const canWrite = role ? staffRoleHasPermission(role, 'research:write') : false;
  const canRetract = role ? staffRoleHasPermission(role, 'publication:retract') : false;

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('active');
  const [layout, setLayout] = useState('all');
  const [contributorId, setContributorId] = useState('all');
  const [tag, setTag] = useState('all');

  const [newOpen, setNewOpen] = useState(false);
  const [selectedLayout, setSelectedLayout] = useState('article');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    readonly tone: 'info' | 'error';
    readonly text: string;
  } | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<StoryListRow | null>(null);
  const [archiveReason, setArchiveReason] = useState('Archive superseded draft');
  const [archiveConfirmLive, setArchiveConfirmLive] = useState(false);

  const contributors = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      for (const c of item.contributors) {
        if (!map.has(c.id)) map.set(c.id, c.name);
      }
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [items]);

  const tags = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      for (const t of item.tags) set.add(t);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [items]);

  const visible = useMemo(
    () =>
      filterStoryListRows(items, {
        query,
        status,
        layout,
        contributorId,
        tag,
      }),
    [items, query, status, layout, contributorId, tag],
  );

  async function handleDuplicate(item: StoryListRow) {
    setBusyId(item.id);
    setNotice(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in again before duplicating a story.');
      const res = await fetch(`/admin/api/stories/${encodeURIComponent(item.id)}/duplicate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not duplicate story.');
      router.push(`/admin/stories/${data.slug}`);
    } catch (error) {
      setNotice({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not duplicate story.',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnarchive(item: StoryListRow) {
    setBusyId(item.id);
    setNotice(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in again to restore a story.');
      const res = await fetch(`/admin/api/stories/${encodeURIComponent(item.id)}/unarchive`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          revision: item.revision,
          reason: 'Restore archived story to editorial workspace',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not restore story.');
      setNotice({ tone: 'info', text: `Restored "${item.title || item.slug}" to draft.` });
      router.refresh();
    } catch (error) {
      setNotice({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not restore story.',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmArchive() {
    if (!archiveTarget) return;
    setBusyId(archiveTarget.id);
    setNotice(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in again to archive a story.');
      const res = await fetch(`/admin/api/stories/${encodeURIComponent(archiveTarget.id)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          revision: archiveTarget.revision,
          publicReleaseId: archiveTarget.active_public_release_id,
          confirmed: archiveTarget.is_live ? archiveConfirmLive : true,
          reason: archiveReason.trim() || 'Archive story',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not archive story.');
      setArchiveTarget(null);
      setArchiveConfirmLive(false);
      setNotice({ tone: 'info', text: `Archived "${archiveTarget.title || archiveTarget.slug}".` });
      router.refresh();
    } catch (error) {
      setNotice({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not archive story.',
      });
    } finally {
      setBusyId(null);
    }
  }

  const columns: AdminTableColumnDef<StoryListRow>[] = [
    {
      id: 'title',
      header: 'Story',
      accessorFn: (row) => row.title || row.slug,
      cell: ({ row }) => {
        const item = row.original;
        const tpl = getStoryLayoutTemplate(item.layout);
        return (
          <div className="ds-studio-title-row">
            <span className="ds-studio-story-thumb" aria-hidden="true">
              {item.hero_image_url ? (
                /* eslint-disable-next-line @next/next/no-img-element -- admin list preview thumbnail */
                <img src={item.hero_image_url} alt="" loading="lazy" />
              ) : (
                <LayoutWireframe layout={tpl.id} compact />
              )}
            </span>
            <div className="ds-studio-title-cell">
              <Link className="ds-studio-title-cell__link" href={`/admin/stories/${item.slug}`}>
                {item.title || 'Untitled story'}
              </Link>
              <span className="ds-studio-title-cell__slug">
                /{item.slug}
                {item.tags.length > 0 ? ` · ${item.tags.slice(0, 3).join(', ')}` : ''}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      id: 'layout',
      header: 'Layout',
      accessorFn: (row) => row.layout,
      cell: ({ row }) => (
        <AdminBadge tone="default">{getStoryLayoutTemplate(row.original.layout).label}</AdminBadge>
      ),
    },
    {
      id: 'contributors',
      header: 'Contributors',
      accessorFn: (row) => row.contributors.map((c) => c.name).join(', '),
      cell: ({ row }) =>
        row.original.contributors.length > 0 ? (
          <span>{row.original.contributors.map((c) => c.name).join(', ')}</span>
        ) : (
          <span className="ds-adm-field__hint">Implicit (Neo)</span>
        ),
    },
    {
      id: 'state',
      header: 'State & Live Sync',
      accessorFn: (row) => row.status,
      cell: ({ row }) => {
        const item = row.original;
        const drift = resolveStoryDriftStatus(item);
        const badge = DRIFT_BADGE[drift];
        return (
          <div className="ds-adm-stack" style={{ gap: 4 }}>
            <div className="ds-adm-row" style={{ gap: 6 }}>
              <AdminBadge tone={badge.tone}>{badge.label}</AdminBadge>
              <span className="ds-adm-field__hint">rev {item.revision}</span>
            </div>
            {drift === 'unpublished_changes' && item.published_revision ? (
              <span className="ds-adm-field__hint">
                Live at rev {item.published_revision}; draft is{' '}
                {item.revision - item.published_revision} rev ahead
              </span>
            ) : item.scheduled_publish_at && item.status !== 'archived' ? (
              <span className="ds-adm-field__hint">
                Scheduled {formatUpdated(item.scheduled_publish_at)}
              </span>
            ) : (
              <span className="ds-adm-field__hint">{item.status.replaceAll('_', ' ')}</span>
            )}
          </div>
        );
      },
    },
    {
      id: 'updated',
      header: 'Updated',
      accessorFn: (row) => row.row_updated_at,
      cell: ({ row }) => <span>{formatUpdated(row.original.row_updated_at)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => {
        const item = row.original;
        const isArchived = item.status === 'archived';
        const isBusy = busyId === item.id;
        return (
          <div className="ds-adm-row" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <AdminButton size="sm" variant="secondary" href={`/admin/stories/${item.slug}`}>
              Edit
            </AdminButton>
            <a
              className="ds-adm-btn ds-adm-btn--ghost ds-adm-btn--sm"
              href={`/admin/stories/${item.slug}/preview?revision=${item.revision}`}
              target="_blank"
              rel="noreferrer"
            >
              Preview
            </a>
            <AdminMenu
              trigger={isBusy ? 'Working…' : 'More'}
              triggerLabel={`Actions for ${item.title || item.slug}`}
              groups={[
                {
                  id: 'story-actions',
                  items: [
                    ...(item.is_live
                      ? [
                          {
                            id: 'view-public',
                            label: 'Open live page',
                            onSelect: () => {
                              window.open(`/stories/${item.slug}`, '_blank', 'noopener,noreferrer');
                            },
                          },
                        ]
                      : []),
                    ...(canWrite
                      ? [
                          {
                            id: 'duplicate',
                            label: 'Duplicate as new draft',
                            onSelect: () => {
                              void handleDuplicate(item);
                            },
                          },
                        ]
                      : []),
                    ...(isArchived && canWrite
                      ? [
                          {
                            id: 'restore',
                            label: 'Restore from archive',
                            onSelect: () => {
                              void handleUnarchive(item);
                            },
                          },
                        ]
                      : []),
                    ...(!isArchived && (!item.is_live ? canWrite : canRetract)
                      ? [
                          {
                            id: 'archive',
                            label: item.is_live ? 'Retract & archive…' : 'Archive draft…',
                            danger: true,
                            onSelect: () => {
                              setArchiveTarget(item);
                              setArchiveConfirmLive(false);
                              setArchiveReason(
                                item.is_live
                                  ? 'Retract story from active release and archive'
                                  : 'Archive superseded draft',
                              );
                            },
                          },
                        ]
                      : []),
                  ],
                },
              ]}
            />
          </div>
        );
      },
    },
  ];

  return (
    <main id="main" className="ds-container ds-page">
      <DeskTitleBar
        eyebrow="Editorial Studio"
        title="Stories"
        description="Write, review, schedule, and publish multi-layout stories anchored to archive evidence."
        actions={
          <div className="ds-adm-row">
            <AdminButton variant="primary" size="md" onClick={() => setNewOpen(true)}>
              + New story
            </AdminButton>
            <AdminButton variant="secondary" size="md" href="/admin/stories/review">
              Research packets
            </AdminButton>
            <AdminButton variant="secondary" size="md" href="/admin/stories/contributors">
              Contributors
            </AdminButton>
            <AdminButton variant="ghost" size="md" href="/admin/tags">
              Tags
            </AdminButton>
            <AdminButton variant="ghost" size="md" href="/admin/media">
              Media
            </AdminButton>
          </div>
        }
      />

      {notice ? (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={notice.tone === 'error' ? 'ds-adm-alert ds-adm-alert--error' : 'ds-adm-alert'}
          style={{ marginBottom: 16 }}
        >
          {notice.text}
        </p>
      ) : null}

      <section aria-label="Story filters" className="ds-studio-list-filters">
        <div className="ds-adm-field">
          <label className="ds-adm-field__label" htmlFor="stories-search">
            Search
          </label>
          <input
            id="stories-search"
            type="search"
            className="ds-adm-input"
            value={query}
            placeholder="Title, slug, author, tag"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="ds-adm-field">
          <label className="ds-adm-field__label" htmlFor="stories-status">
            Status & sync
          </label>
          <select
            id="stories-status"
            className="ds-adm-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="active">Active stories</option>
            <option value="unpublished_changes">Draft ahead of live</option>
            <option value="draft">Draft</option>
            <option value="review">In review</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
            <option value="all">All states</option>
          </select>
        </div>

        <div className="ds-adm-field">
          <label className="ds-adm-field__label" htmlFor="stories-layout">
            Layout template
          </label>
          <select
            id="stories-layout"
            className="ds-adm-select"
            value={layout}
            onChange={(e) => setLayout(e.target.value)}
          >
            <option value="all">All layouts</option>
            {STORY_LAYOUT_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.label}
              </option>
            ))}
          </select>
        </div>

        <div className="ds-adm-field">
          <label className="ds-adm-field__label" htmlFor="stories-author">
            Contributor
          </label>
          <select
            id="stories-author"
            className="ds-adm-select"
            value={contributorId}
            onChange={(e) => setContributorId(e.target.value)}
          >
            <option value="all">All contributors</option>
            {contributors.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="ds-adm-field">
          <label className="ds-adm-field__label" htmlFor="stories-tag">
            Topic tag
          </label>
          <select
            id="stories-tag"
            className="ds-adm-select"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
          >
            <option value="all">All tags</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </section>

      <p role="status" className="ds-adm-field__hint" style={{ marginBottom: 12 }}>
        Showing {visible.length} of {items.length} stories.
      </p>

      <AdminDataTable
        data={visible}
        columns={columns}
        getRowId={(row) => row.id}
        initialSorting={[{ id: 'updated', desc: true }]}
        emptyMessage={
          items.length ? 'No stories match these filters.' : 'Create your first story to begin.'
        }
      />

      <AdminDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="Choose a layout template"
        description="Select how this story opens and frames evidence. You can switch templates later without losing content."
        width="760px"
        footer={
          <>
            <AdminButton variant="ghost" onClick={() => setNewOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton
              variant="primary"
              href={`/admin/stories/new?layout=${encodeURIComponent(selectedLayout)}`}
            >
              Start writing
            </AdminButton>
          </>
        }
      >
        <div
          className="ds-studio-template-grid"
          role="radiogroup"
          aria-label="Story layout templates"
        >
          {STORY_LAYOUT_TEMPLATES.map((tpl) => {
            const active = selectedLayout === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                className="ds-studio-template-card"
                aria-pressed={active}
                onClick={() => setSelectedLayout(tpl.id)}
              >
                <LayoutWireframe layout={tpl.id} />
                <div className="ds-studio-template-card__head">
                  <p className="ds-studio-template-card__title">{tpl.label}</p>
                  <AdminBadge tone={active ? 'accent' : 'muted'}>{tpl.defaultFormat}</AdminBadge>
                </div>
                <p className="ds-studio-template-card__summary">{tpl.summary}</p>
                <p className="ds-studio-template-card__ideal">{tpl.idealFor}</p>
              </button>
            );
          })}
        </div>
      </AdminDialog>

      <AdminDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title={archiveTarget?.is_live ? 'Retract live story & archive' : 'Archive story draft'}
        description={
          archiveTarget
            ? `Archival moves "${archiveTarget.title || archiveTarget.slug}" out of the active stories desk.`
            : ''
        }
        width="520px"
        footer={
          <>
            <AdminButton variant="ghost" onClick={() => setArchiveTarget(null)}>
              Cancel
            </AdminButton>
            <AdminButton
              variant="danger"
              disabled={
                !archiveTarget ||
                busyId === archiveTarget.id ||
                (archiveTarget.is_live && !archiveConfirmLive)
              }
              onClick={() => void confirmArchive()}
            >
              {busyId === archiveTarget?.id ? 'Archiving…' : 'Confirm archive'}
            </AdminButton>
          </>
        }
      >
        <div className="ds-adm-stack">
          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="archive-reason">
              Audit reason
            </label>
            <input
              id="archive-reason"
              type="text"
              className="ds-adm-input"
              value={archiveReason}
              onChange={(e) => setArchiveReason(e.target.value)}
            />
          </div>
          {archiveTarget?.is_live ? (
            <label className="ds-adm-check">
              <input
                type="checkbox"
                checked={archiveConfirmLive}
                onChange={(e) => setArchiveConfirmLive(e.target.checked)}
              />
              <span>
                I confirm removing this live story from the active public catalog release.
              </span>
            </label>
          ) : null}
        </div>
      </AdminDialog>
    </main>
  );
}
