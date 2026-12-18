'use client';
/** Interactive inline React NodeViews for all archival, media, and editorial body blocks. */
import { useEffect, useId, useMemo, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCopy,
  faFolderOpen,
  faPlus,
  faTrashCan,
  faUpload,
} from '@fortawesome/free-solid-svg-icons';
import { AdminBadge, AdminButton } from '@repo/ui/admin';
import type {
  EditorialMediaAsset,
  StoryAudioBlockDoc,
  StoryBlockWidth,
  StoryBodyBlockDoc,
  StoryCalloutBlockDoc,
  StoryGalleryBlockDoc,
  StoryImageDoc,
  StoryMediaTextBlockDoc,
} from '@repo/schemas';
import { useAdminAuth } from '../../auth/AdminAuthProvider';
import { MediaPickerModal, mediaAssetPreviewSrc } from '../../components/MediaPickerModal';
import { AdminRecordPicker } from '../../../components/patterns/admin-record-picker';
import { useStudioNodeContext } from './studio-context';

export type UpdateBlockFn = (next: StoryBodyBlockDoc) => void;

type ImageBlockDoc = Extract<StoryBodyBlockDoc, { type: 'image' }>;
type MapInsetBlockDoc = Extract<StoryBodyBlockDoc, { type: 'mapInset' }>;
type FigureBlockDoc = Extract<StoryBodyBlockDoc, { type: 'figure' }>;
type StatBlockDoc = Extract<StoryBodyBlockDoc, { type: 'stat' }>;
type PrimaryDocBlockDoc = Extract<StoryBodyBlockDoc, { type: 'primaryDocument' }>;
type TimelineBlockDoc = Extract<StoryBodyBlockDoc, { type: 'timeline' }>;
type DisputeBlockDoc = Extract<StoryBodyBlockDoc, { type: 'dispute' }>;

export function resolveAssetBlockUrl(asset: EditorialMediaAsset): string {
  const src = mediaAssetPreviewSrc(asset);
  if (src.startsWith('http://') || src.startsWith('https://')) return src;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3048';
  return `${origin}${src}`;
}

export function imageDocFromAsset(asset: EditorialMediaAsset): StoryImageDoc {
  return {
    url: resolveAssetBlockUrl(asset),
    alt: asset.altText || asset.title || 'Archival image',
    credit: asset.credit,
    rightsStatus: asset.rightsStatus,
    ...(asset.width ? { width: asset.width } : {}),
    ...(asset.height ? { height: asset.height } : {}),
    ...(asset.objectPath ? { objectPath: asset.objectPath } : {}),
  };
}

function WidthControl({
  value,
  disabled,
  onChange,
}: {
  readonly value?: StoryBlockWidth | undefined;
  readonly disabled: boolean;
  readonly onChange: (width: StoryBlockWidth) => void;
}) {
  const active = value ?? 'wide';
  return (
    <div className="ds-adm-row" role="group" aria-label="Block track width" style={{ gap: 4 }}>
      {(['prose', 'wide', 'full'] as const).map((option) => (
        <button
          key={option}
          type="button"
          className="rd-btn rd-btn--text"
          aria-pressed={active === option}
          disabled={disabled}
          onClick={() => onChange(option)}
        >
          {option === 'prose' ? 'Measure' : option === 'wide' ? 'Wide' : 'Full'}
        </button>
      ))}
    </div>
  );
}

function RightsSelect({
  value,
  disabled,
  onChange,
}: {
  readonly value: StoryImageDoc['rightsStatus'];
  readonly disabled: boolean;
  readonly onChange: (next: StoryImageDoc['rightsStatus']) => void;
}) {
  return (
    <select
      className="rd-field"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as StoryImageDoc['rightsStatus'])}
    >
      <option value="public_domain">Public domain</option>
      <option value="licensed">Licensed</option>
      <option value="fair_use">Fair use</option>
    </select>
  );
}

export function CalloutNodeView({
  block,
  editable,
  update,
}: {
  readonly block: StoryCalloutBlockDoc;
  readonly editable: boolean;
  readonly update: UpdateBlockFn;
}) {
  return (
    <div className="ds-rd-node-body">
      <div className="ds-rd-node-row ds-rd-node-row--2">
        <label className="rd-label">
          Tone
          <select
            className="rd-field"
            value={block.tone}
            disabled={!editable}
            onChange={(e) =>
              update({ ...block, tone: e.target.value as StoryCalloutBlockDoc['tone'] })
            }
          >
            <option value="context">Historical context</option>
            <option value="note">Editorial note</option>
            <option value="content_note">Content note</option>
            <option value="methodology">Methodology note</option>
          </select>
        </label>
        <label className="rd-label">
          Title (optional)
          <input
            type="text"
            className="rd-field"
            value={block.title ?? ''}
            disabled={!editable}
            placeholder="Heading inside the callout"
            onChange={(e) => {
              const next = { ...block, title: e.target.value };
              if (!next.title) delete (next as { title?: string }).title;
              update(next);
            }}
          />
        </label>
      </div>
      <label className="rd-label">
        Callout text (supports **bold**, _italic_, and [ref:id])
        <textarea
          className="rd-field"
          rows={3}
          value={block.text}
          disabled={!editable}
          placeholder="Provide contextual background, methodology scope, or reading guidance…"
          onChange={(e) => update({ ...block, text: e.target.value })}
        />
      </label>
      <WidthControl
        value={block.width ?? 'prose'}
        disabled={!editable}
        onChange={(width) => update({ ...block, width })}
      />
    </div>
  );
}

export function ImageNodeView({
  block,
  blockIndex,
  editable,
  update,
}: {
  readonly block: ImageBlockDoc;
  readonly blockIndex: number;
  readonly editable: boolean;
  readonly update: UpdateBlockFn;
}) {
  const ctx = useStudioNodeContext();
  const { getIdToken } = useAdminAuth();
  const pendingFile = ctx.pendingFiles[blockIndex];
  const fileInputId = useId();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingFile) {
      setLocalPreview(null);
      return;
    }
    const url = URL.createObjectURL(pendingFile);
    setLocalPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [pendingFile]);

  const effectiveCredit = block.image.credit || ctx.defaultCredit;
  const effectiveRights = block.image.rightsStatus || ctx.defaultRights;

  async function uploadDirectFile(file: File) {
    if (!effectiveCredit.trim()) {
      setUploadError('Enter an attribution credit before uploading to the Media Library.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in again before uploading media.');
      const form = new FormData();
      form.set('file', file);
      form.set('title', block.image.alt || file.name.replace(/\.[^.]+$/, ''));
      form.set('altText', block.image.alt || '');
      form.set('credit', effectiveCredit.trim());
      form.set('rightsStatus', effectiveRights);
      if (block.caption) form.set('caption', block.caption);
      const res = await fetch('/admin/api/media', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = (await res.json()) as { error?: string; asset?: EditorialMediaAsset };
      if (!res.ok || !data.asset) {
        throw new Error(data.error ?? 'Media upload failed.');
      }
      const nextImg = imageDocFromAsset(data.asset);
      const nextCaption = block.caption || data.asset.caption;
      const nextBlock: ImageBlockDoc = {
        ...block,
        image: {
          ...nextImg,
          alt: block.image.alt || nextImg.alt,
          credit: block.image.credit || nextImg.credit,
        },
        ...(nextCaption ? { caption: nextCaption } : {}),
      };
      update(nextBlock);
      ctx.clearPendingFile(blockIndex);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Media upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="ds-rd-node-body">
      <div className="ds-adm-row">
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={!editable || uploading}
          onClick={() => setPickerOpen(true)}
        >
          <FontAwesomeIcon icon={faFolderOpen} aria-hidden="true" /> Choose from Media Library
        </AdminButton>
        <label className="ds-adm-btn ds-adm-btn--ghost ds-adm-btn--sm" htmlFor={fileInputId}>
          <FontAwesomeIcon icon={faUpload} aria-hidden="true" /> Upload file
        </label>
        <input
          id={fileInputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="ds-visually-hidden"
          disabled={!editable || uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void uploadDirectFile(file);
          }}
        />
        <WidthControl
          value={block.width}
          disabled={!editable}
          onChange={(width) => update({ ...block, width })}
        />
      </div>

      {pendingFile && localPreview ? (
        <div className="ds-rd-drop-zone">
          <div className="ds-adm-row" style={{ justifyContent: 'space-between' }}>
            <strong>Staged dropped/pasted image: {pendingFile.name}</strong>
            <div className="ds-adm-row">
              <AdminButton
                size="sm"
                variant="primary"
                disabled={!editable || uploading}
                onClick={() => void uploadDirectFile(pendingFile)}
              >
                {uploading ? 'Uploading…' : 'Upload & attach'}
              </AdminButton>
              <AdminButton
                size="sm"
                variant="ghost"
                disabled={uploading}
                onClick={() => ctx.clearPendingFile(blockIndex)}
              >
                Discard
              </AdminButton>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview prior to upload */}
          <img
            src={localPreview}
            alt={block.image.alt || pendingFile.name}
            style={{ maxHeight: 220, objectFit: 'contain' }}
          />
        </div>
      ) : block.image.url ? (
        <figure className="rd-card__image">
          {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of private or public image */}
          <img src={block.image.url} alt={block.image.alt} loading="lazy" />
        </figure>
      ) : (
        <p className="rd-hint">Pick from Media Library, upload a file, or paste an image.</p>
      )}

      {uploadError ? (
        <p className="rd-problem" role="alert">
          {uploadError}
        </p>
      ) : null}

      <div className="ds-rd-node-row ds-rd-node-row--2">
        <label className="rd-label">
          Alt description (required)
          <input
            type="text"
            className="rd-field"
            value={block.image.alt}
            disabled={!editable}
            placeholder="Describe what the photograph or document shows"
            onChange={(e) => update({ ...block, image: { ...block.image, alt: e.target.value } })}
          />
        </label>
        <label className="rd-label">
          Credit line (required)
          <input
            type="text"
            className="rd-field"
            value={block.image.credit}
            disabled={!editable}
            placeholder="Repository or photographer credit"
            onChange={(e) =>
              update({ ...block, image: { ...block.image, credit: e.target.value } })
            }
          />
        </label>
      </div>

      <div className="ds-rd-node-row ds-rd-node-row--2">
        <label className="rd-label">
          Rights status
          <RightsSelect
            value={block.image.rightsStatus}
            disabled={!editable}
            onChange={(rightsStatus) =>
              update({ ...block, image: { ...block.image, rightsStatus } })
            }
          />
        </label>
        <label className="rd-label">
          Caption (supports [ref:id])
          <input
            type="text"
            className="rd-field"
            value={block.caption ?? ''}
            disabled={!editable}
            placeholder="Optional plate caption"
            onChange={(e) => {
              const next = { ...block, caption: e.target.value };
              if (!next.caption) delete (next as { caption?: string }).caption;
              update(next);
            }}
          />
        </label>
      </div>

      <MediaPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        accept="image"
        availableTags={ctx.availableTags}
        onSelect={(asset) => {
          const picked = imageDocFromAsset(asset);
          const nextCaption = block.caption || asset.caption;
          update({
            ...block,
            image: picked,
            ...(nextCaption ? { caption: nextCaption } : {}),
          });
        }}
      />
    </div>
  );
}

export function GalleryNodeView({
  block,
  editable,
  update,
}: {
  readonly block: StoryGalleryBlockDoc;
  readonly editable: boolean;
  readonly update: UpdateBlockFn;
}) {
  const ctx = useStudioNodeContext();
  const [pickingSlot, setPickingSlot] = useState<number | null>(null);

  return (
    <div className="ds-rd-node-body">
      <div className="ds-rd-node-row ds-rd-node-row--2">
        <label className="rd-label">
          Grid columns
          <select
            className="rd-field"
            value={String(block.columns)}
            disabled={!editable}
            onChange={(e) => update({ ...block, columns: e.target.value === '3' ? 3 : 2 })}
          >
            <option value="2">2-up plates</option>
            <option value="3">3-up plates</option>
          </select>
        </label>
        <label className="rd-label">
          Gallery caption (optional)
          <input
            type="text"
            className="rd-field"
            value={block.caption ?? ''}
            disabled={!editable}
            onChange={(e) => {
              const next = { ...block, caption: e.target.value };
              if (!next.caption) delete (next as { caption?: string }).caption;
              update(next);
            }}
          />
        </label>
      </div>

      <div className="ds-rd-gallery-list">
        {block.items.map((item, idx) => (
          <div key={idx} className="ds-rd-gallery-item">
            <div className="ds-adm-row" style={{ justifyContent: 'space-between' }}>
              <AdminBadge tone="muted">Plate {idx + 1}</AdminBadge>
              <div className="ds-adm-row" style={{ gap: 4 }}>
                <AdminButton
                  size="sm"
                  variant="secondary"
                  disabled={!editable}
                  onClick={() => setPickingSlot(idx)}
                >
                  Choose image
                </AdminButton>
                {block.items.length > 2 ? (
                  <AdminButton
                    size="sm"
                    variant="ghost"
                    disabled={!editable}
                    aria-label={`Remove plate ${idx + 1}`}
                    onClick={() =>
                      update({
                        ...block,
                        items: block.items.filter((_, j) => j !== idx),
                      })
                    }
                  >
                    <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
                  </AdminButton>
                ) : null}
              </div>
            </div>
            {item.image.url ? (
              // eslint-disable-next-line @next/next/no-img-element -- admin preview of private or public image
              <img
                src={item.image.url}
                alt={item.image.alt}
                className="ds-rd-gallery-item__thumb"
              />
            ) : null}
            <label className="rd-label">
              Alt text
              <input
                type="text"
                className="rd-field"
                value={item.image.alt}
                disabled={!editable}
                onChange={(e) =>
                  update({
                    ...block,
                    items: block.items.map((entry, j) =>
                      j === idx
                        ? { ...entry, image: { ...entry.image, alt: e.target.value } }
                        : entry,
                    ),
                  })
                }
              />
            </label>
            <label className="rd-label">
              Caption (optional)
              <input
                type="text"
                className="rd-field"
                value={item.caption ?? ''}
                disabled={!editable}
                onChange={(e) =>
                  update({
                    ...block,
                    items: block.items.map((entry, j) => {
                      if (j !== idx) return entry;
                      const nextItem = { ...entry, caption: e.target.value };
                      if (!nextItem.caption) delete (nextItem as { caption?: string }).caption;
                      return nextItem;
                    }),
                  })
                }
              />
            </label>
          </div>
        ))}
      </div>

      <div className="ds-adm-row" style={{ justifyContent: 'space-between' }}>
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={!editable || block.items.length >= 6}
          onClick={() =>
            update({
              ...block,
              items: [
                ...block.items,
                { image: { url: '', alt: '', credit: '', rightsStatus: 'public_domain' } },
              ],
            })
          }
        >
          <FontAwesomeIcon icon={faPlus} aria-hidden="true" /> Add plate ({block.items.length}/6)
        </AdminButton>
        <WidthControl
          value={block.width}
          disabled={!editable}
          onChange={(width) => update({ ...block, width })}
        />
      </div>

      <MediaPickerModal
        open={pickingSlot !== null}
        onOpenChange={(open) => {
          if (!open) setPickingSlot(null);
        }}
        accept="image"
        availableTags={ctx.availableTags}
        onSelect={(asset) => {
          if (pickingSlot === null) return;
          const picked = imageDocFromAsset(asset);
          update({
            ...block,
            items: block.items.map((entry, j) =>
              j === pickingSlot
                ? {
                    ...entry,
                    image: picked,
                    caption: entry.caption || asset.caption || undefined,
                  }
                : entry,
            ),
          });
          setPickingSlot(null);
        }}
      />
    </div>
  );
}

export function MediaTextNodeView({
  block,
  editable,
  update,
}: {
  readonly block: StoryMediaTextBlockDoc;
  readonly editable: boolean;
  readonly update: UpdateBlockFn;
}) {
  const ctx = useStudioNodeContext();
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="ds-rd-node-body">
      <div className="ds-adm-row">
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={!editable}
          onClick={() => setPickerOpen(true)}
        >
          <FontAwesomeIcon icon={faFolderOpen} aria-hidden="true" /> Choose image
        </AdminButton>
        <label className="rd-label" style={{ minWidth: 160 }}>
          Media side
          <select
            className="rd-field"
            value={block.position}
            disabled={!editable}
            onChange={(e) =>
              update({ ...block, position: e.target.value === 'right' ? 'right' : 'left' })
            }
          >
            <option value="left">Image on left</option>
            <option value="right">Image on right</option>
          </select>
        </label>
        <WidthControl
          value={block.width}
          disabled={!editable}
          onChange={(width) => update({ ...block, width })}
        />
      </div>

      <div className="ds-rd-node-row ds-rd-node-row--2">
        <div className="ds-adm-stack" style={{ gap: 8 }}>
          {block.image.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin preview
            <img
              src={block.image.url}
              alt={block.image.alt}
              className="ds-rd-gallery-item__thumb"
            />
          ) : (
            <p className="rd-hint">Select an archival plate for this split section.</p>
          )}
          <label className="rd-label">
            Alt text
            <input
              type="text"
              className="rd-field"
              value={block.image.alt}
              disabled={!editable}
              onChange={(e) => update({ ...block, image: { ...block.image, alt: e.target.value } })}
            />
          </label>
          <label className="rd-label">
            Credit
            <input
              type="text"
              className="rd-field"
              value={block.image.credit}
              disabled={!editable}
              onChange={(e) =>
                update({ ...block, image: { ...block.image, credit: e.target.value } })
              }
            />
          </label>
          <label className="rd-label">
            Image caption (optional)
            <input
              type="text"
              className="rd-field"
              value={block.imageCaption ?? ''}
              disabled={!editable}
              onChange={(e) => {
                const next = { ...block, imageCaption: e.target.value };
                if (!next.imageCaption) delete (next as { imageCaption?: string }).imageCaption;
                update(next);
              }}
            />
          </label>
        </div>

        <div className="ds-adm-stack" style={{ gap: 8 }}>
          <label className="rd-label">
            Section heading (optional)
            <input
              type="text"
              className="rd-field"
              value={block.heading ?? ''}
              disabled={!editable}
              onChange={(e) => {
                const next = { ...block, heading: e.target.value };
                if (!next.heading) delete (next as { heading?: string }).heading;
                update(next);
              }}
            />
          </label>
          <label className="rd-label">
            Narrative text (supports **bold**, _italic_, and [ref:id])
            <textarea
              className="rd-field"
              rows={6}
              value={block.text}
              disabled={!editable}
              onChange={(e) => update({ ...block, text: e.target.value })}
            />
          </label>
        </div>
      </div>

      <MediaPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        accept="image"
        availableTags={ctx.availableTags}
        onSelect={(asset) => {
          update({
            ...block,
            image: imageDocFromAsset(asset),
            imageCaption: block.imageCaption || asset.caption || undefined,
          });
        }}
      />
    </div>
  );
}

export function AudioNodeView({
  block,
  editable,
  update,
}: {
  readonly block: StoryAudioBlockDoc;
  readonly editable: boolean;
  readonly update: UpdateBlockFn;
}) {
  const ctx = useStudioNodeContext();
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="ds-rd-node-body">
      <div className="ds-adm-row">
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={!editable}
          onClick={() => setPickerOpen(true)}
        >
          <FontAwesomeIcon icon={faFolderOpen} aria-hidden="true" /> Choose audio from Media Library
        </AdminButton>
        {block.url ? <AdminBadge tone="success">Audio linked</AdminBadge> : null}
      </div>

      {block.url ? (
        <audio controls preload="metadata" src={block.url} style={{ width: '100%' }} />
      ) : null}

      <div className="ds-rd-node-row ds-rd-node-row--2">
        <label className="rd-label">
          Audio title (required)
          <input
            type="text"
            className="rd-field"
            value={block.title}
            disabled={!editable}
            onChange={(e) => update({ ...block, title: e.target.value })}
          />
        </label>
        <label className="rd-label">
          Audio URL (https://)
          <input
            type="url"
            className="rd-field"
            value={block.url}
            disabled={!editable}
            placeholder="Pick from library or paste archive MP3 URL"
            onChange={(e) => update({ ...block, url: e.target.value })}
          />
        </label>
      </div>

      <div className="ds-rd-node-row ds-rd-node-row--2">
        <label className="rd-label">
          Speaker / interviewer
          <input
            type="text"
            className="rd-field"
            value={block.speaker ?? ''}
            disabled={!editable}
            onChange={(e) => {
              const next = { ...block, speaker: e.target.value };
              if (!next.speaker) delete (next as { speaker?: string }).speaker;
              update(next);
            }}
          />
        </label>
        <label className="rd-label">
          Duration label (e.g. 04:18)
          <input
            type="text"
            className="rd-field"
            value={block.durationLabel ?? ''}
            disabled={!editable}
            onChange={(e) => {
              const next = { ...block, durationLabel: e.target.value };
              if (!next.durationLabel) delete (next as { durationLabel?: string }).durationLabel;
              update(next);
            }}
          />
        </label>
      </div>

      <div className="ds-rd-node-row ds-rd-node-row--2">
        <label className="rd-label">
          Credit (required)
          <input
            type="text"
            className="rd-field"
            value={block.credit}
            disabled={!editable}
            onChange={(e) => update({ ...block, credit: e.target.value })}
          />
        </label>
        <label className="rd-label">
          Rights status
          <RightsSelect
            value={block.rightsStatus}
            disabled={!editable}
            onChange={(rightsStatus) => update({ ...block, rightsStatus })}
          />
        </label>
      </div>

      <label className="rd-label">
        Transcript (recommended for accessibility)
        <textarea
          className="rd-field"
          rows={4}
          value={block.transcript ?? ''}
          disabled={!editable}
          placeholder="Verbal transcript of the recording…"
          onChange={(e) => {
            const next = { ...block, transcript: e.target.value };
            if (!next.transcript) delete (next as { transcript?: string }).transcript;
            update(next);
          }}
        />
      </label>

      <MediaPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        accept="audio"
        availableTags={ctx.availableTags}
        onSelect={(asset) => {
          update({
            ...block,
            url: resolveAssetBlockUrl(asset),
            title: block.title || asset.title || 'Oral history recording',
            credit: asset.credit,
            rightsStatus: asset.rightsStatus,
            ...(asset.objectPath ? { objectPath: asset.objectPath } : {}),
            ...(asset.caption && !block.caption ? { caption: asset.caption } : {}),
          });
        }}
      />
    </div>
  );
}

export function MapInsetNodeView({
  block,
  editable,
  update,
}: {
  readonly block: MapInsetBlockDoc;
  readonly editable: boolean;
  readonly update: UpdateBlockFn;
}) {
  const ctx = useStudioNodeContext();
  const meta = block.entityId ? ctx.recordMeta[block.entityId] : undefined;

  return (
    <div className="ds-rd-node-body">
      <AdminRecordPicker
        label="Pinned archive record"
        value={
          block.entityId
            ? {
                id: block.entityId,
                display_name: meta?.displayName || block.label || block.entityId,
              }
            : undefined
        }
        disabled={!editable}
        onSelect={(record) => {
          update({
            ...block,
            entityId: record.id,
            label: block.label || record.display_name,
          });
          ctx.onLinkEntity?.(record.id, record.display_name);
        }}
      />
      <label className="rd-label">
        Map caption / display label
        <input
          type="text"
          className="rd-field"
          value={block.label ?? ''}
          disabled={!editable}
          placeholder="Place name printed on the map receipt"
          onChange={(e) => {
            const next = { ...block, label: e.target.value };
            if (!next.label) delete (next as { label?: string }).label;
            update(next);
          }}
        />
      </label>
      {meta?.geo ? (
        <p className="rd-hint">
          Resolved coordinates: {meta.geo.lat.toFixed(4)}, {meta.geo.lng.toFixed(4)} (
          {meta.geo.precision}){meta.locationLabel ? ` · ${meta.locationLabel}` : ''}
        </p>
      ) : block.entityId ? (
        <p className="rd-hint">Linked record ID: {block.entityId}</p>
      ) : null}
    </div>
  );
}

export function DataBlockNodeView({
  block,
  editable,
  update,
}: {
  readonly block: FigureBlockDoc | StatBlockDoc | PrimaryDocBlockDoc | TimelineBlockDoc;
  readonly editable: boolean;
  readonly update: UpdateBlockFn;
}) {
  const ctx = useStudioNodeContext();
  const selectedPacket = useMemo(
    () => ctx.packets.find((p) => p.packetId === block.packetId),
    [ctx.packets, block.packetId],
  );

  const metrics = useMemo(() => {
    if (!selectedPacket) return [];
    const seen = new Map<string, string>();
    for (const obs of selectedPacket.observations) {
      if (obs.metricId && !seen.has(obs.metricId)) {
        seen.set(obs.metricId, obs.label || obs.metricId);
      }
    }
    return [...seen.entries()];
  }, [selectedPacket]);

  const datedArtifacts = useMemo(
    () => (selectedPacket ? selectedPacket.artifacts.filter((a) => Boolean(a.dateLabel)) : []),
    [selectedPacket],
  );

  return (
    <div className="ds-rd-node-body">
      <label className="rd-label">
        Research packet
        <select
          className="rd-field"
          value={block.packetId}
          disabled={!editable}
          onChange={(e) => {
            const nextId = e.target.value;
            if (block.type === 'stat') {
              update({ ...block, packetId: nextId, refId: '' });
            } else if (block.type === 'primaryDocument') {
              update({ ...block, packetId: nextId, refId: '' });
            } else {
              update({ ...block, packetId: nextId });
            }
          }}
        >
          <option value="">Select a reviewed research packet…</option>
          {ctx.packets.map((packet) => (
            <option key={packet.packetId ?? packet.questionId} value={packet.packetId ?? ''}>
              {packet.themeId}: {packet.question} ({packet.packetId ?? packet.questionId})
            </option>
          ))}
        </select>
      </label>

      {block.type === 'figure' ? (
        <>
          <div className="ds-rd-node-row ds-rd-node-row--2">
            <label className="rd-label">
              Registry data figure (optional override)
              <select
                className="rd-field"
                value={block.figureId ?? ''}
                disabled={!editable}
                onChange={(e) => {
                  const next = { ...block, figureId: e.target.value };
                  if (!next.figureId) delete (next as { figureId?: string }).figureId;
                  update(next);
                }}
              >
                <option value="">Use packet chart observations</option>
                {ctx.figures.map((fig) => (
                  <option key={fig.id} value={fig.id}>
                    {fig.id}: {fig.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="rd-label">
              Caption (required)
              <input
                type="text"
                className="rd-field"
                value={block.caption}
                disabled={!editable}
                placeholder="State what the chart demonstrates"
                onChange={(e) => update({ ...block, caption: e.target.value })}
              />
            </label>
          </div>
          {metrics.length > 0 ? (
            <div className="ds-adm-field">
              <span className="ds-adm-field__label">Included packet metrics</span>
              <div className="ds-adm-chip-list">
                {metrics.map(([metricId, label]) => {
                  const selected = block.metricIds?.includes(metricId) ?? false;
                  return (
                    <label key={metricId} className="ds-adm-check">
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={!editable}
                        onChange={(e) => {
                          const current = new Set(block.metricIds ?? []);
                          if (e.target.checked) current.add(metricId);
                          else current.delete(metricId);
                          const next = { ...block, metricIds: [...current] };
                          if (next.metricIds.length === 0) {
                            delete (next as { metricIds?: string[] }).metricIds;
                          }
                          update(next);
                        }}
                      />
                      <span>{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {block.type === 'stat' ? (
        <>
          <div className="ds-rd-node-row ds-rd-node-row--2">
            <label className="rd-label">
              Statistic source type
              <select
                className="rd-field"
                value={block.kind}
                disabled={!editable}
                onChange={(e) =>
                  update({
                    ...block,
                    kind: e.target.value === 'derived' ? 'derived' : 'observation',
                    refId: '',
                  })
                }
              >
                <option value="observation">Direct observation</option>
                <option value="derived">Derived finding</option>
              </select>
            </label>
            <label className="rd-label">
              Metric / finding row
              <select
                className="rd-field"
                value={block.refId}
                disabled={!editable || !selectedPacket}
                onChange={(e) => update({ ...block, refId: e.target.value })}
              >
                <option value="">Select a verified value…</option>
                {(block.kind === 'observation'
                  ? (selectedPacket?.observations ?? [])
                  : (selectedPacket?.derived ?? [])
                ).map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.value} — {row.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="rd-label">
            Display caption (optional)
            <input
              type="text"
              className="rd-field"
              value={block.caption ?? ''}
              disabled={!editable}
              onChange={(e) => {
                const next = { ...block, caption: e.target.value };
                if (!next.caption) delete (next as { caption?: string }).caption;
                update(next);
              }}
            />
          </label>
        </>
      ) : null}

      {block.type === 'primaryDocument' ? (
        <>
          <label className="rd-label">
            Packet artifact exhibit
            <select
              className="rd-field"
              value={block.refId}
              disabled={!editable || !selectedPacket}
              onChange={(e) => update({ ...block, refId: e.target.value })}
            >
              <option value="">Select a primary artifact…</option>
              {(selectedPacket?.artifacts ?? []).map((artifact) => (
                <option key={artifact.id} value={artifact.id}>
                  {artifact.dateLabel ? `[${artifact.dateLabel}] ` : ''}
                  {artifact.title}
                </option>
              ))}
            </select>
          </label>
          <label className="rd-label">
            Featured excerpt / quotation (optional)
            <textarea
              className="rd-field"
              rows={3}
              value={block.quote ?? ''}
              disabled={!editable}
              placeholder="Verbatim excerpt from this primary source…"
              onChange={(e) => {
                const next = { ...block, quote: e.target.value };
                if (!next.quote) delete (next as { quote?: string }).quote;
                update(next);
              }}
            />
          </label>
        </>
      ) : null}

      {block.type === 'timeline' ? (
        <p className="rd-hint">
          {selectedPacket
            ? `${datedArtifacts.length} dated artifacts found in this packet will render on the public chronology.`
            : 'Choose a reviewed research packet to extract its dated artifacts.'}
        </p>
      ) : null}
    </div>
  );
}

export function DisputeNodeView({
  block,
  editable,
  update,
}: {
  readonly block: DisputeBlockDoc;
  readonly editable: boolean;
  readonly update: UpdateBlockFn;
}) {
  return (
    <div className="ds-rd-node-body">
      <label className="rd-label">
        Dispute subject heading
        <input
          type="text"
          className="rd-field"
          value={block.label}
          disabled={!editable}
          placeholder="What point of historical record do these sources contest?"
          onChange={(e) => update({ ...block, label: e.target.value })}
        />
      </label>
      <div className="ds-rd-node-row ds-rd-node-row--2">
        <div className="ds-adm-stack" style={{ gap: 8 }}>
          <label className="rd-label">
            Account A source label
            <input
              type="text"
              className="rd-field"
              value={block.sideA.sourceLabel}
              disabled={!editable}
              onChange={(e) =>
                update({ ...block, sideA: { ...block.sideA, sourceLabel: e.target.value } })
              }
            />
          </label>
          <label className="rd-label">
            Account A claim
            <textarea
              className="rd-field"
              rows={3}
              value={block.sideA.claim}
              disabled={!editable}
              onChange={(e) =>
                update({ ...block, sideA: { ...block.sideA, claim: e.target.value } })
              }
            />
          </label>
        </div>
        <div className="ds-adm-stack" style={{ gap: 8 }}>
          <label className="rd-label">
            Account B source label
            <input
              type="text"
              className="rd-field"
              value={block.sideB.sourceLabel}
              disabled={!editable}
              onChange={(e) =>
                update({ ...block, sideB: { ...block.sideB, sourceLabel: e.target.value } })
              }
            />
          </label>
          <label className="rd-label">
            Account B claim
            <textarea
              className="rd-field"
              rows={3}
              value={block.sideB.claim}
              disabled={!editable}
              onChange={(e) =>
                update({ ...block, sideB: { ...block.sideB, claim: e.target.value } })
              }
            />
          </label>
        </div>
      </div>
    </div>
  );
}

/** Duplicate button helper for NodeView CardActions. */
export function DuplicateBlockAction({
  editor,
  block,
  getPos,
  disabled,
}: {
  readonly editor: Editor;
  readonly block: StoryBodyBlockDoc;
  readonly getPos: () => number | undefined;
  readonly disabled: boolean;
}) {
  return (
    <button
      type="button"
      className="rd-btn"
      aria-label="Duplicate block"
      title="Duplicate block below"
      disabled={disabled}
      onClick={() => {
        const pos = getPos();
        if (typeof pos !== 'number') return;
        const node = editor.state.doc.nodeAt(pos);
        if (!node) return;
        const after = pos + node.nodeSize;
        editor
          .chain()
          .insertContentAt(after, {
            type: node.type.name,
            attrs: { storyBlock: structuredClone(block) },
          })
          .run();
      }}
    >
      <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
    </button>
  );
}
