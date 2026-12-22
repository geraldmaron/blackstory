'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AdminBadge,
  AdminButton,
  AdminDialog,
  AdminDrawer,
  type AdminBadgeTone,
} from '@repo/ui/admin';
import type { EditorialMediaAsset } from '@repo/schemas';
import { useAdminAuth } from '../auth/AdminAuthProvider';
import { staffRoleHasPermission } from '../auth/staff-permissions';
import { mediaAssetPreviewSrc } from '../components/MediaPickerModal';
import { TagCombobox } from '../components/TagCombobox';
import { StatGrid, StatTile } from '../design-system/ui';
import type { TagListing } from './tags-store';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function rightsTone(status: EditorialMediaAsset['rightsStatus']): AdminBadgeTone {
  if (status === 'public_domain') return 'success';
  if (status === 'licensed') return 'accent';
  return 'warning';
}

function resolveCopyUrl(asset: EditorialMediaAsset): string {
  if (asset.publicUrl) return asset.publicUrl;
  const preview = mediaAssetPreviewSrc(asset);
  if (typeof window !== 'undefined' && preview.startsWith('/')) {
    return `${window.location.origin}${preview}`;
  }
  return preview;
}

export function MediaLibraryDesk({
  initialAssets,
  availableTags,
}: {
  readonly initialAssets: readonly EditorialMediaAsset[];
  readonly availableTags: readonly TagListing[];
}) {
  const router = useRouter();
  const { getIdToken, role } = useAdminAuth();
  const canWrite = role ? staffRoleHasPermission(role, 'research:write') : false;

  const [assets, setAssets] = useState<EditorialMediaAsset[]>([...initialAssets]);
  const [tags, setTags] = useState<TagListing[]>([...availableTags]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'audio'>('all');
  const [tagFilter, setTagFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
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
      setBanner('Could not copy URL to clipboard.');
    }
  }, []);

  const hasFilters = Boolean(search.trim() || typeFilter !== 'all' || tagFilter);

  const clearFilters = useCallback(() => {
    setSearch('');
    setTypeFilter('all');
    setTagFilter('');
  }, []);

  // Selected asset inspector drawer
  const [selected, setSelected] = useState<EditorialMediaAsset | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAlt, setEditAlt] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editCredit, setEditCredit] = useState('');
  const [editRights, setEditRights] = useState<'public_domain' | 'licensed' | 'fair_use'>(
    'public_domain',
  );
  const [editSourceUrl, setEditSourceUrl] = useState('');
  const [editTagIds, setEditTagIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Upload dialog
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadAlt, setUploadAlt] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadCredit, setUploadCredit] = useState('');
  const [uploadRights, setUploadRights] = useState<'public_domain' | 'licensed' | 'fair_use'>(
    'public_domain',
  );
  const [uploadSourceUrl, setUploadSourceUrl] = useState('');
  const [uploadTagIds, setUploadTagIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const tagById = useMemo(() => new Map(tags.map((t) => [t.id, t] as const)), [tags]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((asset) => {
      if (typeFilter === 'image' && !asset.contentType.startsWith('image/')) return false;
      if (typeFilter === 'audio' && !asset.contentType.startsWith('audio/')) return false;
      if (tagFilter && !asset.tagIds.includes(tagFilter)) return false;
      if (!q) return true;
      return (
        asset.title.toLowerCase().includes(q) ||
        asset.altText.toLowerCase().includes(q) ||
        asset.credit.toLowerCase().includes(q) ||
        asset.id.toLowerCase().includes(q)
      );
    });
  }, [assets, search, typeFilter, tagFilter]);

  const summaryStats = useMemo(() => {
    let publicDomain = 0;
    let restricted = 0;
    let privateDrafts = 0;
    let totalBytes = 0;
    for (const asset of assets) {
      totalBytes += asset.byteLength;
      if (asset.rightsStatus === 'public_domain') publicDomain += 1;
      else restricted += 1;
      if (!asset.publicUrl) privateDrafts += 1;
    }
    return { publicDomain, restricted, privateDrafts, totalBytes };
  }, [assets]);

  function openInspector(asset: EditorialMediaAsset) {
    setSelected(asset);
    setEditTitle(asset.title);
    setEditAlt(asset.altText);
    setEditCaption(asset.caption);
    setEditCredit(asset.credit);
    setEditRights(asset.rightsStatus);
    setEditSourceUrl(asset.sourceUrl ?? '');
    setEditTagIds([...asset.tagIds]);
    setEditError(null);
  }

  async function reloadAssets() {
    reloadAbortRef.current?.abort();
    const controller = new AbortController();
    reloadAbortRef.current = controller;
    try {
      const token = await getIdToken();
      const res = await fetch('/admin/api/media?limit=200', {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!res.ok || controller.signal.aborted) return;
      const data = (await res.json().catch(() => null)) as { items?: EditorialMediaAsset[] } | null;
      if (!controller.signal.aborted && Array.isArray(data?.items)) setAssets(data.items);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }

  async function handleUpload() {
    if (!uploadFile || !uploadCredit.trim() || !canWrite) return;
    setUploading(true);
    setUploadError(null);
    try {
      const token = await getIdToken();
      const form = new FormData();
      form.set('file', uploadFile);
      form.set('title', uploadTitle.trim());
      form.set('altText', uploadAlt.trim());
      form.set('caption', uploadCaption.trim());
      form.set('credit', uploadCredit.trim());
      form.set('rightsStatus', uploadRights);
      if (uploadSourceUrl.trim()) form.set('sourceUrl', uploadSourceUrl.trim());
      if (uploadTagIds.length > 0) form.set('tagIds', JSON.stringify(uploadTagIds));

      const res = await fetch('/admin/api/media', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        asset?: EditorialMediaAsset;
        error?: string;
      };
      if (!res.ok || !data.asset) throw new Error(data.error || 'Upload failed.');
      await reloadAssets();
      setUploadOpen(false);
      setUploadFile(null);
      setUploadTitle('');
      setUploadAlt('');
      setUploadCaption('');
      setUploadCredit('');
      setUploadSourceUrl('');
      setUploadTagIds([]);
      setBanner(
        `Uploaded "${data.asset.title || data.asset.credit}" to the Media & Rights Library.`,
      );
      router.refresh();
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveMetadata() {
    if (!selected || !canWrite) return;
    if (!editCredit.trim()) {
      setEditError('Credit is required.');
      return;
    }
    setSaving(true);
    setEditError(null);
    try {
      const token = await getIdToken();
      const res = await fetch(`/admin/api/media/${selected.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          patch: {
            title: editTitle.trim(),
            altText: editAlt.trim(),
            caption: editCaption.trim(),
            credit: editCredit.trim(),
            rightsStatus: editRights,
            sourceUrl: editSourceUrl.trim() || null,
            tagIds: editTagIds,
          },
          reason: `Update media asset "${editTitle.trim() || selected.id}" metadata`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not update asset.');
      await reloadAssets();
      setSelected(null);
      setBanner('Media asset metadata updated.');
      router.refresh();
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Could not update asset.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ds-adm-stack">
      <StatGrid label="Rights and release breakdown">
        <StatTile
          label="Matching filter"
          value={filtered.length.toLocaleString()}
          hint={`of ${assets.length.toLocaleString()} loaded assets`}
        />
        <StatTile
          label="Public domain"
          value={summaryStats.publicDomain.toLocaleString()}
          hint="cleared for archive reuse"
        />
        <StatTile
          label="Licensed or fair use"
          value={summaryStats.restricted.toLocaleString()}
          tone={summaryStats.restricted > 0 ? 'attention' : 'muted'}
          hint="verify rights before release"
        />
        <StatTile
          label="Private drafts"
          value={summaryStats.privateDrafts.toLocaleString()}
          tone={summaryStats.privateDrafts > 0 ? 'default' : 'muted'}
          hint={`${formatBytes(summaryStats.totalBytes)} total storage`}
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
              style={{ maxWidth: 260 }}
              placeholder="Search title, alt text, or credit..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search media assets"
            />
            <select
              className="ds-adm-select"
              style={{ maxWidth: 140 }}
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as 'all' | 'image' | 'audio')}
              aria-label="Filter by media type"
            >
              <option value="all">All types</option>
              <option value="image">Images</option>
              <option value="audio">Audio</option>
            </select>
            <select
              className="ds-adm-select"
              style={{ maxWidth: 200 }}
              value={tagFilter}
              onChange={(event) => setTagFilter(event.target.value)}
              aria-label="Filter by tag"
            >
              <option value="">All tags</option>
              {tags.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  {tag.label}
                </option>
              ))}
            </select>
            {hasFilters ? (
              <AdminButton variant="ghost" size="sm" onClick={clearFilters}>
                Clear search
              </AdminButton>
            ) : null}
          </div>
          <div className="ds-adm-row">
            <span className="ds-mono" style={{ fontSize: 12, color: 'var(--ds-ink-subtle)' }}>
              {filtered.length} of {assets.length}
            </span>
            <AdminButton
              size="sm"
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              onClick={() => setViewMode('grid')}
            >
              Grid
            </AdminButton>
            <AdminButton
              size="sm"
              variant={viewMode === 'table' ? 'secondary' : 'ghost'}
              onClick={() => setViewMode('table')}
            >
              Table
            </AdminButton>
            {canWrite ? (
              <AdminButton
                variant="primary"
                size="sm"
                onClick={() => {
                  setUploadError(null);
                  setUploadOpen(true);
                }}
              >
                + Upload asset
              </AdminButton>
            ) : null}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center' }}>
            <p className="ds-adm-field__hint" style={{ marginBottom: 12 }}>
              No media assets match this filter.
            </p>
            <div className="ds-adm-row" style={{ justifyContent: 'center', gap: 8 }}>
              {hasFilters ? (
                <AdminButton variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </AdminButton>
              ) : null}
              {canWrite ? (
                <AdminButton variant="primary" size="sm" onClick={() => setUploadOpen(true)}>
                  Upload first asset
                </AdminButton>
              ) : null}
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          <div style={{ padding: 16 }}>
            <div className="ds-adm-media-grid">
              {filtered.map((asset) => {
                const isImage = asset.contentType.startsWith('image/');
                const urlCopyKey = `grid:${asset.id}`;
                return (
                  <article key={asset.id} className="ds-adm-media-card">
                    <button
                      type="button"
                      onClick={() => openInspector(asset)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        flex: 1,
                        width: '100%',
                        padding: 0,
                        border: 0,
                        background: 'transparent',
                        color: 'inherit',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <div className="ds-adm-media-card__thumb">
                        {isImage ? (
                          /* eslint-disable-next-line @next/next/no-img-element -- authenticated admin preview route */
                          <img
                            src={mediaAssetPreviewSrc(asset)}
                            alt={asset.altText || asset.title || 'Asset preview'}
                          />
                        ) : (
                          <span>{asset.contentType}</span>
                        )}
                      </div>
                      <div className="ds-adm-media-card__meta">
                        <span className="ds-adm-media-card__title">
                          {asset.title || asset.altText || 'Untitled asset'}
                        </span>
                        <span className="ds-adm-media-card__credit">{asset.credit}</span>
                        <div className="ds-adm-row" style={{ gap: 6, marginTop: 4 }}>
                          <AdminBadge tone={asset.publicUrl ? 'success' : 'default'}>
                            {asset.publicUrl ? 'Released' : 'Private'}
                          </AdminBadge>
                          <AdminBadge tone={rightsTone(asset.rightsStatus)}>
                            {asset.rightsStatus.replaceAll('_', ' ')}
                          </AdminBadge>
                        </div>
                      </div>
                    </button>
                    <div
                      className="ds-adm-row"
                      style={{
                        justifyContent: 'space-between',
                        padding: '6px 10px',
                        borderTop: '1px solid var(--ds-border)',
                      }}
                    >
                      <span
                        className="ds-mono"
                        style={{ fontSize: 11, color: 'var(--ds-ink-subtle)' }}
                      >
                        {formatBytes(asset.byteLength)}
                      </span>
                      <AdminButton
                        variant="ghost"
                        size="sm"
                        onClick={() => void copyValue(urlCopyKey, resolveCopyUrl(asset))}
                        aria-label={`Copy URL for ${asset.title || asset.id}`}
                      >
                        {copiedKey === urlCopyKey ? 'Copied' : 'Copy URL'}
                      </AdminButton>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="ds-adm-table-wrap">
            <table className="ds-adm-table">
              <thead>
                <tr>
                  <th scope="col">Asset</th>
                  <th scope="col">Type</th>
                  <th scope="col">Credit</th>
                  <th scope="col">Rights</th>
                  <th scope="col">Tags</th>
                  <th scope="col">Size</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((asset) => {
                  const urlCopyKey = `table:${asset.id}`;
                  return (
                    <tr
                      key={asset.id}
                      className="ds-adm-table__row--interactive"
                      onClick={() => openInspector(asset)}
                    >
                      <td>
                        <strong>{asset.title || asset.altText || 'Untitled asset'}</strong>
                        <div
                          className="ds-mono"
                          style={{ fontSize: 11.5, color: 'var(--ds-ink-subtle)' }}
                        >
                          {asset.id}
                        </div>
                      </td>
                      <td className="ds-mono">{asset.contentType}</td>
                      <td>{asset.credit}</td>
                      <td>
                        <AdminBadge tone={rightsTone(asset.rightsStatus)}>
                          {asset.rightsStatus.replaceAll('_', ' ')}
                        </AdminBadge>
                      </td>
                      <td>
                        {asset.tagIds.length > 0
                          ? asset.tagIds
                              .map((id) => tagById.get(id)?.label)
                              .filter(Boolean)
                              .join(', ')
                          : 'None'}
                      </td>
                      <td className="ds-mono">{formatBytes(asset.byteLength)}</td>
                      <td>
                        <AdminBadge tone={asset.publicUrl ? 'success' : 'default'}>
                          {asset.publicUrl ? 'Released' : 'Private'}
                        </AdminBadge>
                      </td>
                      <td onClick={(event) => event.stopPropagation()}>
                        <AdminButton
                          variant="ghost"
                          size="sm"
                          onClick={() => void copyValue(urlCopyKey, resolveCopyUrl(asset))}
                          aria-label={`Copy URL for ${asset.title || asset.id}`}
                        >
                          {copiedKey === urlCopyKey ? 'Copied' : 'Copy URL'}
                        </AdminButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AdminDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        side="right"
        width="480px"
        title={selected?.title || selected?.altText || 'Asset details'}
      >
        {selected ? (
          <div className="ds-adm-stack">
            {selected.contentType.startsWith('image/') ? (
              <div
                style={{
                  border: '1px solid var(--ds-border)',
                  borderRadius: 4,
                  overflow: 'hidden',
                  background: 'var(--ds-surface-sunken)',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- authenticated admin preview route */}
                <img
                  src={mediaAssetPreviewSrc(selected)}
                  alt={selected.altText || selected.title || 'Selected asset'}
                  style={{ width: '100%', maxHeight: 260, objectFit: 'contain', display: 'block' }}
                />
              </div>
            ) : (
              <audio controls src={mediaAssetPreviewSrc(selected)} style={{ width: '100%' }} />
            )}

            <div className="ds-adm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <AdminBadge tone={selected.publicUrl ? 'success' : 'default'}>
                {selected.publicUrl ? 'Released' : 'Private draft only'}
              </AdminBadge>
              <AdminBadge tone={rightsTone(selected.rightsStatus)}>
                {selected.rightsStatus.replaceAll('_', ' ')}
              </AdminBadge>
              <AdminBadge tone="muted">{selected.contentType}</AdminBadge>
              <AdminBadge tone="muted">{formatBytes(selected.byteLength)}</AdminBadge>
            </div>

            <div className="ds-adm-row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <AdminButton
                variant="secondary"
                size="sm"
                onClick={() => void copyValue('drawer:url', resolveCopyUrl(selected))}
              >
                {copiedKey === 'drawer:url' ? 'Copied' : 'Copy URL'}
              </AdminButton>
              <AdminButton
                variant="ghost"
                size="sm"
                onClick={() => void copyValue('drawer:id', selected.id)}
              >
                {copiedKey === 'drawer:id' ? 'Copied' : 'Copy ID'}
              </AdminButton>
              {selected.sourceUrl ? (
                <AdminButton
                  variant="ghost"
                  size="sm"
                  onClick={() => void copyValue('drawer:source', selected.sourceUrl ?? '')}
                >
                  {copiedKey === 'drawer:source' ? 'Copied' : 'Copy source URL'}
                </AdminButton>
              ) : null}
            </div>

            {editError ? (
              <p className="ds-adm-alert ds-adm-alert--error" role="alert">
                {editError}
              </p>
            ) : null}

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-edit-title">
                Title
              </label>
              <input
                id="media-edit-title"
                type="text"
                className="ds-adm-input"
                disabled={!canWrite || saving}
                value={editTitle}
                onChange={(event) => setEditTitle(event.target.value)}
              />
            </div>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-edit-credit">
                Credit
              </label>
              <input
                id="media-edit-credit"
                type="text"
                className="ds-adm-input"
                disabled={!canWrite || saving}
                value={editCredit}
                onChange={(event) => setEditCredit(event.target.value)}
              />
            </div>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-edit-rights">
                Rights status
              </label>
              <select
                id="media-edit-rights"
                className="ds-adm-select"
                disabled={!canWrite || saving}
                value={editRights}
                onChange={(event) =>
                  setEditRights(event.target.value as 'public_domain' | 'licensed' | 'fair_use')
                }
              >
                <option value="public_domain">Public domain</option>
                <option value="licensed">Licensed</option>
                <option value="fair_use">Fair use</option>
              </select>
            </div>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-edit-alt">
                Alt text
              </label>
              <input
                id="media-edit-alt"
                type="text"
                className="ds-adm-input"
                disabled={!canWrite || saving}
                value={editAlt}
                onChange={(event) => setEditAlt(event.target.value)}
              />
            </div>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-edit-caption">
                Default caption
              </label>
              <textarea
                id="media-edit-caption"
                className="ds-adm-textarea"
                disabled={!canWrite || saving}
                value={editCaption}
                onChange={(event) => setEditCaption(event.target.value)}
              />
            </div>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-edit-source">
                Source URL
              </label>
              <input
                id="media-edit-source"
                type="url"
                className="ds-adm-input"
                disabled={!canWrite || saving}
                value={editSourceUrl}
                onChange={(event) => setEditSourceUrl(event.target.value)}
              />
            </div>

            <TagCombobox
              label="Asset tags"
              availableTags={tags}
              selectedIds={editTagIds}
              onChange={setEditTagIds}
              onTagCreated={(created) => setTags((prev) => [...prev, created])}
              disabled={!canWrite || saving}
            />

            <div className="ds-adm-field">
              <span className="ds-adm-field__label">Asset ID &amp; digest</span>
              <span className="ds-mono" style={{ fontSize: 11.5, color: 'var(--ds-ink-subtle)' }}>
                {selected.id} · sha256:{selected.contentHash.slice(0, 12)}
              </span>
            </div>

            {canWrite ? (
              <div className="ds-adm-row" style={{ justifyContent: 'flex-end' }}>
                <AdminButton variant="ghost" onClick={() => setSelected(null)} disabled={saving}>
                  Close
                </AdminButton>
                <AdminButton
                  variant="primary"
                  disabled={saving}
                  onClick={() => void handleSaveMetadata()}
                >
                  {saving ? 'Saving...' : 'Save metadata'}
                </AdminButton>
              </div>
            ) : null}
          </div>
        ) : null}
      </AdminDrawer>

      <AdminDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        title="Upload to Media & Rights Library"
        description="Images (PNG, JPEG, WebP up to 5 MB) and audio recordings (MP3, M4A, OGG, WAV up to 25 MB) stay private until promoted in a release."
        width="640px"
        footer={
          <>
            <AdminButton variant="ghost" onClick={() => setUploadOpen(false)} disabled={uploading}>
              Cancel
            </AdminButton>
            <AdminButton
              variant="primary"
              disabled={!uploadFile || !uploadCredit.trim() || uploading}
              onClick={() => void handleUpload()}
            >
              {uploading ? 'Uploading...' : 'Upload asset'}
            </AdminButton>
          </>
        }
      >
        <div className="ds-adm-stack">
          {uploadError ? (
            <p className="ds-adm-alert ds-adm-alert--error" role="alert">
              {uploadError}
            </p>
          ) : null}

          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="media-upload-file">
              File
            </label>
            <input
              id="media-upload-file"
              type="file"
              accept="image/png,image/jpeg,image/webp,audio/mpeg,audio/mp4,audio/ogg,audio/wav"
              className="ds-adm-input"
              onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}
            />
          </div>

          <div className="ds-adm-grid-2">
            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-upload-title">
                Title
              </label>
              <input
                id="media-upload-title"
                type="text"
                className="ds-adm-input"
                value={uploadTitle}
                onChange={(event) => setUploadTitle(event.target.value)}
                placeholder="Portrait or archival plate title"
              />
            </div>
            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-upload-credit">
                Credit (required)
              </label>
              <input
                id="media-upload-credit"
                type="text"
                className="ds-adm-input"
                value={uploadCredit}
                onChange={(event) => setUploadCredit(event.target.value)}
                placeholder="Library of Congress / Photographer"
              />
            </div>
          </div>

          <div className="ds-adm-grid-2">
            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-upload-rights">
                Rights status
              </label>
              <select
                id="media-upload-rights"
                className="ds-adm-select"
                value={uploadRights}
                onChange={(event) =>
                  setUploadRights(event.target.value as 'public_domain' | 'licensed' | 'fair_use')
                }
              >
                <option value="public_domain">Public domain</option>
                <option value="licensed">Licensed</option>
                <option value="fair_use">Fair use</option>
              </select>
            </div>
            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-upload-source">
                Source URL (optional)
              </label>
              <input
                id="media-upload-source"
                type="url"
                className="ds-adm-input"
                value={uploadSourceUrl}
                onChange={(event) => setUploadSourceUrl(event.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="media-upload-alt">
              Alt text
            </label>
            <input
              id="media-upload-alt"
              type="text"
              className="ds-adm-input"
              value={uploadAlt}
              onChange={(event) => setUploadAlt(event.target.value)}
            />
          </div>

          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="media-upload-caption">
              Default caption
            </label>
            <textarea
              id="media-upload-caption"
              className="ds-adm-textarea"
              value={uploadCaption}
              onChange={(event) => setUploadCaption(event.target.value)}
            />
          </div>

          <TagCombobox
            label="Asset tags"
            availableTags={tags}
            selectedIds={uploadTagIds}
            onChange={setUploadTagIds}
            onTagCreated={(created) => setTags((prev) => [...prev, created])}
          />
        </div>
      </AdminDialog>
    </div>
  );
}
