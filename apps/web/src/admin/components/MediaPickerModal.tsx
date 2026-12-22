'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminBadge, AdminButton, AdminDialog } from '@repo/ui/admin';
import type { EditorialMediaAsset } from '@repo/schemas';
import { useAdminAuth } from '../auth/AdminAuthProvider';
import type { TagListing } from '../editorial/tags-store';
import { TagCombobox } from './TagCombobox';

export function mediaAssetPreviewSrc(asset: Pick<EditorialMediaAsset, 'id' | 'publicUrl'>): string {
  return asset.publicUrl || `/admin/media/${asset.id}/file`;
}

export type MediaPickerModalProps = {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSelect: (asset: EditorialMediaAsset) => void;
  readonly accept?: 'image' | 'audio' | 'all';
  readonly title?: string;
  readonly selectedId?: string | null;
  readonly availableTags?: readonly TagListing[];
};

export function MediaPickerModal({
  open,
  onOpenChange,
  onSelect,
  accept = 'image',
  title = 'Choose from Media & Rights Library',
  selectedId,
  availableTags,
}: MediaPickerModalProps) {
  const { getIdToken } = useAdminAuth();
  const [tab, setTab] = useState<'library' | 'upload'>('library');
  const [search, setSearch] = useState('');
  const [assets, setAssets] = useState<EditorialMediaAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Upload state
  const [file, setFile] = useState<File | null>(null);
  const [assetTitle, setAssetTitle] = useState('');
  const [altText, setAltText] = useState('');
  const [caption, setCaption] = useState('');
  const [credit, setCredit] = useState('');
  const [rightsStatus, setRightsStatus] = useState<'public_domain' | 'licensed' | 'fair_use'>(
    'public_domain',
  );
  const [sourceUrl, setSourceUrl] = useState('');
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const loadAssets = useCallback(
    async (query: string) => {
      setLoading(true);
      setError(null);
      try {
        const token = await getIdToken();
        const params = new URLSearchParams({ limit: '80' });
        if (query.trim()) params.set('q', query.trim());
        const res = await fetch(`/admin/api/media?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json().catch(() => ({}))) as {
          items?: EditorialMediaAsset[];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Could not load media library.');
        const raw = data.items ?? [];
        const filtered = raw.filter((item) => {
          if (accept === 'image') return item.contentType.startsWith('image/');
          if (accept === 'audio') return item.contentType.startsWith('audio/');
          return true;
        });
        setAssets(filtered);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load media library.');
      } finally {
        setLoading(false);
      }
    },
    [accept, getIdToken],
  );

  useEffect(() => {
    if (!open || tab !== 'library') return;
    const handle = setTimeout(() => {
      void loadAssets(search);
    }, 180);
    return () => clearTimeout(handle);
  }, [open, tab, search, loadAssets]);

  async function handleUpload() {
    if (!file) {
      setError('Select a file first.');
      return;
    }
    if (!credit.trim()) {
      setError('Credit is required before uploading.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const form = new FormData();
      form.set('file', file);
      form.set('title', assetTitle.trim());
      form.set('altText', altText.trim());
      form.set('caption', caption.trim());
      form.set('credit', credit.trim());
      form.set('rightsStatus', rightsStatus);
      if (sourceUrl.trim()) form.set('sourceUrl', sourceUrl.trim());
      if (tagIds.length > 0) form.set('tagIds', JSON.stringify(tagIds));

      const res = await fetch('/admin/api/media', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        asset?: EditorialMediaAsset;
        error?: string;
      };
      if (!res.ok || !data.asset) {
        throw new Error(data.error || 'Upload failed.');
      }
      setAssets((prev) => [data.asset!, ...prev.filter((a) => a.id !== data.asset!.id)]);
      onSelect(data.asset);
      onOpenChange(false);
      setFile(null);
      setAssetTitle('');
      setAltText('');
      setCaption('');
      setCredit('');
      setSourceUrl('');
      setTagIds([]);
      setTab('library');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  const fileAccept =
    accept === 'image'
      ? 'image/png,image/jpeg,image/webp'
      : accept === 'audio'
        ? 'audio/mpeg,audio/mp4,audio/ogg,audio/wav'
        : 'image/png,image/jpeg,image/webp,audio/mpeg,audio/mp4,audio/ogg,audio/wav';

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description="All assets stay private until promoted through an approved release."
      width="820px"
      footer={
        tab === 'upload' ? (
          <>
            <AdminButton variant="ghost" onClick={() => setTab('library')} disabled={uploading}>
              Back to library
            </AdminButton>
            <AdminButton
              variant="primary"
              disabled={!file || !credit.trim() || uploading}
              onClick={() => void handleUpload()}
            >
              {uploading ? 'Uploading...' : 'Upload and select'}
            </AdminButton>
          </>
        ) : (
          <AdminButton variant="secondary" onClick={() => onOpenChange(false)}>
            Close
          </AdminButton>
        )
      }
    >
      <div className="ds-adm-stack">
        <div className="ds-adm-row" style={{ justifyContent: 'space-between' }}>
          <div className="ds-adm-row">
            <AdminButton
              size="sm"
              variant={tab === 'library' ? 'primary' : 'secondary'}
              onClick={() => {
                setTab('library');
                setError(null);
              }}
            >
              Library ({assets.length})
            </AdminButton>
            <AdminButton
              size="sm"
              variant={tab === 'upload' ? 'primary' : 'secondary'}
              onClick={() => {
                setTab('upload');
                setError(null);
              }}
            >
              Upload new
            </AdminButton>
          </div>
          {tab === 'library' ? (
            <input
              type="search"
              className="ds-adm-input"
              style={{ maxWidth: 280 }}
              placeholder="Search by title, alt text, or credit..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          ) : null}
        </div>

        {error ? (
          <p className="ds-adm-alert ds-adm-alert--error" role="alert">
            {error}
          </p>
        ) : null}

        {tab === 'library' ? (
          loading ? (
            <p className="ds-adm-field__hint">Loading media assets...</p>
          ) : assets.length === 0 ? (
            <div style={{ padding: '24px 0', textAlign: 'center' }}>
              <p className="ds-adm-field__hint" style={{ marginBottom: 12 }}>
                No matching assets found in the library.
              </p>
              <AdminButton variant="primary" size="sm" onClick={() => setTab('upload')}>
                Upload first asset
              </AdminButton>
            </div>
          ) : (
            <div className="ds-adm-media-grid">
              {assets.map((asset) => {
                const isImage = asset.contentType.startsWith('image/');
                return (
                  <button
                    key={asset.id}
                    type="button"
                    className="ds-adm-media-card"
                    aria-pressed={selectedId === asset.id}
                    onClick={() => {
                      onSelect(asset);
                      onOpenChange(false);
                    }}
                  >
                    <div className="ds-adm-media-card__thumb">
                      {isImage ? (
                        /* eslint-disable-next-line @next/next/no-img-element -- authenticated admin preview route */
                        <img
                          src={mediaAssetPreviewSrc(asset)}
                          alt={asset.altText || asset.title || 'Media preview'}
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
                      <div>
                        <AdminBadge tone={asset.publicUrl ? 'success' : 'muted'}>
                          {asset.rightsStatus.replaceAll('_', ' ')}
                        </AdminBadge>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : (
          <div className="ds-adm-stack">
            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-picker-file">
                File
              </label>
              <input
                id="media-picker-file"
                type="file"
                accept={fileAccept}
                className="ds-adm-input"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <p className="ds-adm-field__hint">
                PNG, JPEG, or WebP up to 5 MB; MP3, M4A, OGG, or WAV up to 25 MB.
              </p>
            </div>

            <div className="ds-adm-grid-2">
              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="media-picker-title">
                  Title
                </label>
                <input
                  id="media-picker-title"
                  type="text"
                  className="ds-adm-input"
                  value={assetTitle}
                  onChange={(event) => setAssetTitle(event.target.value)}
                  placeholder="Descriptive archive title"
                />
              </div>
              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="media-picker-credit">
                  Credit (required)
                </label>
                <input
                  id="media-picker-credit"
                  type="text"
                  className="ds-adm-input"
                  value={credit}
                  onChange={(event) => setCredit(event.target.value)}
                  placeholder="Library of Congress / Photographer name"
                />
              </div>
            </div>

            <div className="ds-adm-grid-2">
              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="media-picker-rights">
                  Rights status
                </label>
                <select
                  id="media-picker-rights"
                  className="ds-adm-select"
                  value={rightsStatus}
                  onChange={(event) =>
                    setRightsStatus(event.target.value as 'public_domain' | 'licensed' | 'fair_use')
                  }
                >
                  <option value="public_domain">Public domain</option>
                  <option value="licensed">Licensed</option>
                  <option value="fair_use">Fair use</option>
                </select>
              </div>
              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="media-picker-source">
                  Source URL (optional)
                </label>
                <input
                  id="media-picker-source"
                  type="url"
                  className="ds-adm-input"
                  value={sourceUrl}
                  onChange={(event) => setSourceUrl(event.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-picker-alt">
                Alt text
              </label>
              <input
                id="media-picker-alt"
                type="text"
                className="ds-adm-input"
                value={altText}
                onChange={(event) => setAltText(event.target.value)}
                placeholder="Describe what the image shows for screen readers"
              />
            </div>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="media-picker-caption">
                Default caption (optional)
              </label>
              <textarea
                id="media-picker-caption"
                className="ds-adm-textarea"
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
              />
            </div>

            <TagCombobox
              label="Asset tags"
              {...(availableTags ? { availableTags } : {})}
              selectedIds={tagIds}
              onChange={setTagIds}
              hint="Subject labels help locate this asset across stories and profiles."
            />
          </div>
        )}
      </div>
    </AdminDialog>
  );
}
