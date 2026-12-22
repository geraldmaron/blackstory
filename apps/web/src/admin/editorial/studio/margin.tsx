'use client';
/**
 * 4-tab BlackStory Studio Inspector (`Story`, `Layout & Media`, `Evidence & Entities`, `Publish & History`).
 * Built cleanly on `@repo/ui/admin` and native HTML controls (zero legacy `baseui`).
 */
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminBadge, AdminButton } from '@repo/ui/admin';
import {
  resolveStoryHeroStyle,
  resolveStoryLayout,
  STORY_THEME_IDS,
  type StoryLayout,
  type StoryLayoutConfigDoc,
} from '@repo/schemas/public-stories';
import type { EditorialStory, StoryDraft } from '@repo/schemas';
import { useAdminAuth } from '@/admin/auth/AdminAuthProvider';
import { MediaPickerModal } from '@/admin/components/MediaPickerModal';
import { TagCombobox } from '@/admin/components/TagCombobox';
import { AdminRecordPicker } from '@/components/patterns/admin-record-picker';
import { imageDocFromAsset } from '../body/evidence-views';
import type { StoryPreviewTokenSummary } from '../preview-tokens';
import type { TagListing } from '../tags-store';
import { CREDIT_ROLES, ROLE_LABELS, moveCredit, toggleRole } from './credits';
import { STORY_LAYOUT_TEMPLATES } from './layouts';
import { LayoutWireframe } from './LayoutWireframe';
import type { Patch, StudioProfile } from './manuscript-header';
import type { ReadinessItem, ShowTarget } from './readiness';
import { RevisionDiffDialog } from './revision-diff-dialog';
import type { TagSuggestion } from './tag-suggestions';

export type InspectorTab = 'story' | 'layout' | 'evidence' | 'publish';

export type MarginProps = {
  readonly activeTab: InspectorTab;
  readonly onSelectTab: (tab: InspectorTab) => void;
  readonly draft: StoryDraft;
  readonly patch: Patch;
  readonly record: EditorialStory;
  readonly revision: number;
  readonly editable: boolean;
  readonly busy: boolean;
  readonly dirty: boolean;
  readonly canReview: boolean;
  readonly canManage: boolean;
  readonly profiles: readonly StudioProfile[];
  readonly otherStories: readonly string[];
  readonly availableTags: readonly TagListing[];
  readonly onTagCreated: (tag: TagListing) => void;
  readonly suggestions: readonly TagSuggestion[];
  readonly onDismissSuggestion: (tag: string) => void;
  readonly readiness: readonly ReadinessItem[];
  readonly onShow: (target: ShowTarget) => void;
  readonly onSlugEdit: (value: string) => void;
  readonly reason: string;
  readonly setReason: (value: string) => void;
  readonly checks: { facts: boolean; rights: boolean; prose: boolean };
  readonly setChecks: (value: { facts: boolean; rights: boolean; prose: boolean }) => void;
  readonly decide: (decision: string) => Promise<void>;
  readonly publish: () => Promise<void>;
  readonly schedulePublish: (iso: string | null) => Promise<void>;
  readonly rollback: () => Promise<void>;
  readonly restore: (revision: number) => Promise<void>;
  readonly archiveReason: string;
  readonly setArchiveReason: (value: string) => void;
  readonly archiveConfirmed: boolean;
  readonly setArchiveConfirmed: (value: boolean) => void;
  readonly manageArchive: () => Promise<void>;
  readonly recordLabels: Record<string, string>;
  readonly onLinkRecords: (items: readonly { id: string; label: string }[]) => void;
  readonly mentionedUnlinked: readonly { id: string; label: string }[];
  readonly addReference: () => void;
  readonly focusSource: number | null;
  readonly clearFocusSource: () => void;
  readonly uploadCoverFile: (file: File) => Promise<boolean>;
};

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://blackstory.org';
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

const humanize = (id: string) => {
  const text = id.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

function toLocalDatetimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function StudioMargin(props: MarginProps) {
  const {
    activeTab,
    onSelectTab,
    draft,
    patch,
    record,
    revision,
    editable,
    busy,
    dirty,
    canReview,
    canManage,
    readiness,
    onShow,
    availableTags,
    onTagCreated,
  } = props;

  const { getIdToken } = useAdminAuth();
  const sourcesRef = useRef<HTMLDivElement>(null);
  const { focusSource, clearFocusSource } = props;

  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [addContributorId, setAddContributorId] = useState('');
  const [scheduleInput, setScheduleInput] = useState(() =>
    toLocalDatetimeInput(record.scheduledPublishAt),
  );

  // Private preview tokens state
  const [previewTokens, setPreviewTokens] = useState<readonly StoryPreviewTokenSummary[]>([]);
  const [previewLabel, setPreviewLabel] = useState('');
  const [previewTtl, setPreviewTtl] = useState(72);
  const [createdShareUrl, setCreatedShareUrl] = useState<string | null>(null);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [tokenBusy, setTokenBusy] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  // Revision diff modal
  const [diffRevision, setDiffRevision] = useState<number | null>(null);

  useEffect(() => {
    setScheduleInput(toLocalDatetimeInput(record.scheduledPublishAt));
  }, [record.scheduledPublishAt]);

  useEffect(() => {
    if (focusSource === null || activeTab !== 'evidence') return;
    const field = sourcesRef.current?.querySelector<HTMLElement>(
      `[data-source-index="${focusSource}"] input`,
    );
    if (field) {
      field.scrollIntoView({ block: 'center' });
      field.focus();
      clearFocusSource();
    }
  }, [focusSource, activeTab, clearFocusSource]);

  const loadTokens = useCallback(async () => {
    if (!revision) return;
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(`/admin/api/stories/${encodeURIComponent(draft.id)}/preview-tokens`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: StoryPreviewTokenSummary[] };
      if (Array.isArray(data.items)) setPreviewTokens(data.items);
    } catch {
      /* Preview tokens are non-blocking */
    }
  }, [draft.id, revision, getIdToken]);

  useEffect(() => {
    if (activeTab === 'publish' && revision > 0) {
      void loadTokens();
    }
  }, [activeTab, revision, loadTokens]);

  // Bidirectional TagCombobox <-> StoryDraft.tags synchronization
  const { selectedTagIds, uncataloguedTags } = useMemo(() => {
    const byKey = new Map<string, TagListing>();
    for (const tag of availableTags) {
      byKey.set(tag.label.toLowerCase(), tag);
      byKey.set(tag.slug.toLowerCase(), tag);
      for (const alias of tag.aliases) byKey.set(alias.toLowerCase(), tag);
    }
    const ids: string[] = [];
    const seen = new Set<string>();
    const loose: string[] = [];
    for (const raw of draft.tags) {
      const hit = byKey.get(raw.trim().toLowerCase());
      if (hit && !seen.has(hit.id)) {
        seen.add(hit.id);
        ids.push(hit.id);
      } else if (!hit) {
        loose.push(raw);
      }
    }
    return { selectedTagIds: ids, uncataloguedTags: loose };
  }, [availableTags, draft.tags]);

  const handleTagIdsChange = (nextIds: string[]) => {
    const byId = new Map(availableTags.map((t) => [t.id, t.label] as const));
    const canonicalLabels = nextIds
      .map((id) => byId.get(id))
      .filter((v): v is string => Boolean(v));
    const merged = [...canonicalLabels, ...uncataloguedTags].slice(0, 12);
    patch('tags', merged);
  };

  const effectiveLayout = resolveStoryLayout(draft);
  const currentConfig: StoryLayoutConfigDoc = draft.layoutConfig ?? {};
  const effectiveHeroStyle = resolveStoryHeroStyle(effectiveLayout, currentConfig);

  function updateLayoutConfig(nextPatch: Partial<StoryLayoutConfigDoc>) {
    const merged: StoryLayoutConfigDoc = { ...currentConfig, ...nextPatch };
    const clean: Record<string, unknown> = {};
    if (merged.coverPosture) clean.coverPosture = merged.coverPosture;
    if (merged.heroStyle) clean.heroStyle = merged.heroStyle;
    if (typeof merged.showToc === 'boolean') clean.showToc = merged.showToc;
    if (typeof merged.showReadingTime === 'boolean') clean.showReadingTime = merged.showReadingTime;
    if (merged.accentMode && merged.accentMode !== 'standard') clean.accentMode = merged.accentMode;
    patch('layoutConfig', Object.keys(clean).length ? (clean as StoryLayoutConfigDoc) : undefined);
  }

  function applyLayoutTemplate(layout: StoryLayout) {
    const tpl = STORY_LAYOUT_TEMPLATES.find((t) => t.id === layout);
    patch('layout', layout);
    if (tpl) {
      patch('format', tpl.defaultFormat);
    }
  }

  const setReference = (index: number, next: Partial<StoryDraft['references'][number]>) =>
    patch(
      'references',
      draft.references.map((ref, i) => (i === index ? { ...ref, ...next } : ref)),
    );

  async function mintPreviewToken() {
    setTokenBusy(true);
    setTokenError(null);
    setCreatedShareUrl(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in again to create a preview link.');
      const res = await fetch(`/admin/api/stories/${encodeURIComponent(draft.id)}/preview-tokens`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          revision,
          label: previewLabel.trim(),
          ttlHours: previewTtl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to create preview link.');
      const shareUrl = `${window.location.origin}/stories/preview/${encodeURIComponent(data.token)}`;
      setCreatedShareUrl(shareUrl);
      setCopiedShareUrl(false);
      setPreviewLabel('');
      await loadTokens();
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Failed to create preview link.');
    } finally {
      setTokenBusy(false);
    }
  }

  async function revokeToken(tokenId: string) {
    setTokenBusy(true);
    setTokenError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Sign in again.');
      const res = await fetch(
        `/admin/api/stories/${encodeURIComponent(draft.id)}/preview-tokens/${encodeURIComponent(tokenId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to revoke link.');
      await loadTokens();
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Failed to revoke link.');
    } finally {
      setTokenBusy(false);
    }
  }

  const published = Boolean(record.activePublicReleaseId);
  const slugTaken = props.otherStories.includes(draft.slug);
  const slugInvalid = Boolean(draft.slug) && !SLUG_RE.test(draft.slug);
  const availableProfiles = props.profiles.filter(
    (profile) => !draft.contributors.some((c) => c.id === profile.id),
  );

  return (
    <div className="studio-margin" aria-label="Studio inspector">
      <div className="ds-studio-tabs" role="tablist" aria-label="Inspector sections">
        {(
          [
            { id: 'story', label: readiness.length ? `Story (${readiness.length})` : 'Story' },
            { id: 'layout', label: 'Layout & Media' },
            { id: 'evidence', label: 'Evidence & Entities' },
            { id: 'publish', label: 'Publish & History' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className="ds-studio-tab"
            onClick={() => onSelectTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: STORY */}
      {activeTab === 'story' ? (
        <div className="ds-adm-stack" role="tabpanel" aria-label="Story settings">
          <section className="studio-section" id="studio-section-readiness">
            <h2
              style={{
                fontSize: 'var(--ds-text-caption)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--ds-ink-muted)',
                margin: '0 0 8px',
              }}
            >
              Publication readiness
            </h2>
            {readiness.length ? (
              <ul className="studio-issues">
                {readiness.map((item) => (
                  <li key={item.key}>
                    <span>{item.text}</span>
                    {item.target ? (
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => onShow(item.target!)}
                      >
                        Show
                      </AdminButton>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="studio-ready">All required story checks pass.</p>
            )}
          </section>

          <section className="studio-section" id="studio-section-topics">
            <div className="ds-adm-stack" style={{ gap: 12 }}>
              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="studio-theme-id">
                  Primary theme
                </label>
                <select
                  id="studio-theme-id"
                  className="ds-adm-select"
                  value={draft.themeId ?? ''}
                  disabled={!editable}
                  onChange={(e) =>
                    patch(
                      'themeId',
                      e.target.value ? (e.target.value as StoryDraft['themeId']) : undefined,
                    )
                  }
                >
                  <option value="">No theme attached</option>
                  {STORY_THEME_IDS.map((id) => (
                    <option key={id} value={id}>
                      {humanize(id)}
                    </option>
                  ))}
                </select>
              </div>

              <TagCombobox
                label="Canonical topic tags"
                hint="Canonical tags populate public `/topics/[slug]` hubs and index facets (max 12)."
                availableTags={availableTags}
                selectedIds={selectedTagIds}
                onChange={handleTagIdsChange}
                onTagCreated={onTagCreated}
                disabled={!editable}
                maxTags={12 - uncataloguedTags.length}
              />

              {uncataloguedTags.length > 0 ? (
                <div className="ds-adm-field">
                  <span className="ds-adm-field__hint">
                    Additional story labels (cataloged on save):
                  </span>
                  <div className="ds-adm-chip-list">
                    {uncataloguedTags.map((tag) => (
                      <span key={tag} className="ds-adm-chip">
                        <span>{tag}</span>
                        {editable ? (
                          <button
                            type="button"
                            className="ds-adm-chip__remove"
                            aria-label={`Remove ${tag}`}
                            onClick={() =>
                              patch(
                                'tags',
                                draft.tags.filter((t) => t !== tag),
                              )
                            }
                          >
                            ×
                          </button>
                        ) : null}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {editable && props.suggestions.length > 0 && draft.tags.length < 12 ? (
                <div className="ds-adm-stack" style={{ gap: 6 }}>
                  <p className="ds-adm-field__hint">Suggested from linked records:</p>
                  <div className="ds-adm-chip-list">
                    {props.suggestions.map((s) => (
                      <span key={s.tag} className="ds-adm-chip">
                        <button
                          type="button"
                          className="studio-chip studio-chip--suggest"
                          style={{ border: 0, padding: 0, background: 'transparent' }}
                          onClick={() => {
                            if (!draft.tags.some((t) => t.toLowerCase() === s.tag.toLowerCase())) {
                              patch('tags', [...draft.tags, s.tag]);
                            }
                          }}
                        >
                          + {s.tag}
                        </button>
                        <button
                          type="button"
                          className="ds-adm-chip__remove"
                          aria-label={`Dismiss ${s.tag}`}
                          onClick={() => props.onDismissSuggestion(s.tag)}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          <section className="studio-section" id="studio-section-address">
            <div className="ds-adm-stack" style={{ gap: 12 }}>
              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="studio-slug-input">
                  URL slug
                </label>
                <input
                  id="studio-slug-input"
                  type="text"
                  className="ds-adm-input"
                  value={draft.slug}
                  disabled={!editable}
                  onChange={(e) => props.onSlugEdit(e.target.value)}
                />
                {revision > 0 && published ? (
                  <p className="ds-adm-field__hint">
                    Warning: changing a live slug breaks `/stories/{record.draft.slug}` links.
                  </p>
                ) : null}
                {slugTaken ? (
                  <p className="ds-adm-alert ds-adm-alert--error" role="alert">
                    Another story already uses this address.
                  </p>
                ) : null}
                {slugInvalid ? (
                  <p className="ds-adm-alert ds-adm-alert--error" role="alert">
                    Use lowercase letters, numbers, and single hyphens.
                  </p>
                ) : null}
              </div>

              <div className="ds-adm-grid-2">
                <div className="ds-adm-field">
                  <label className="ds-adm-field__label" htmlFor="studio-pub-date">
                    Publication date
                  </label>
                  <input
                    id="studio-pub-date"
                    type="date"
                    className="ds-adm-input"
                    value={draft.publishedAt}
                    disabled={!editable}
                    onChange={(e) => patch('publishedAt', e.target.value)}
                  />
                </div>
                <div className="ds-adm-field">
                  <label className="ds-adm-field__label" htmlFor="studio-upd-date">
                    Updated / errata date
                  </label>
                  <input
                    id="studio-upd-date"
                    type="date"
                    className="ds-adm-input"
                    value={draft.updatedAt ?? ''}
                    disabled={!editable}
                    onChange={(e) => patch('updatedAt', e.target.value || undefined)}
                  />
                </div>
              </div>

              <div className="ds-seo-card" aria-label="Search snippet preview">
                <p className="ds-seo-card__url">
                  {SITE}/stories/{draft.slug}
                </p>
                <p className="ds-seo-card__title">
                  {truncate(draft.title || 'Untitled story', 60)}
                </p>
                <p className="ds-seo-card__desc">
                  {truncate(draft.summary || 'Story summary appears here.', 160)}
                </p>
              </div>
            </div>
          </section>

          <section className="studio-section" id="studio-section-collection">
            {draft.collection ? (
              <div className="ds-adm-stack" style={{ gap: 10 }}>
                <div className="ds-adm-field">
                  <label className="ds-adm-field__label" htmlFor="studio-col-id">
                    Collection ID
                  </label>
                  <input
                    id="studio-col-id"
                    type="text"
                    className="ds-adm-input"
                    value={draft.collection.id}
                    disabled={!editable}
                    onChange={(e) =>
                      patch('collection', { ...draft.collection!, id: e.target.value })
                    }
                  />
                </div>
                <div className="ds-adm-field">
                  <label className="ds-adm-field__label" htmlFor="studio-col-label">
                    Collection label
                  </label>
                  <input
                    id="studio-col-label"
                    type="text"
                    className="ds-adm-input"
                    value={draft.collection.label}
                    disabled={!editable}
                    onChange={(e) =>
                      patch('collection', { ...draft.collection!, label: e.target.value })
                    }
                  />
                </div>
                <div className="ds-adm-grid-2">
                  <div className="ds-adm-field">
                    <label className="ds-adm-field__label" htmlFor="studio-col-pos-label">
                      Position label
                    </label>
                    <input
                      id="studio-col-pos-label"
                      type="text"
                      className="ds-adm-input"
                      value={draft.collection.positionLabel ?? ''}
                      disabled={!editable}
                      onChange={(e) =>
                        patch('collection', {
                          ...draft.collection!,
                          positionLabel: e.target.value || undefined,
                        })
                      }
                    />
                  </div>
                  <div className="ds-adm-field">
                    <label className="ds-adm-field__label" htmlFor="studio-col-pos">
                      Order index
                    </label>
                    <input
                      id="studio-col-pos"
                      type="number"
                      min={0}
                      className="ds-adm-input"
                      value={draft.collection.position}
                      disabled={!editable}
                      onChange={(e) =>
                        patch('collection', {
                          ...draft.collection!,
                          position: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>
                <AdminButton
                  size="sm"
                  variant="ghost"
                  disabled={!editable}
                  onClick={() => patch('collection', undefined)}
                >
                  Remove collection membership
                </AdminButton>
              </div>
            ) : (
              <AdminButton
                size="sm"
                variant="secondary"
                disabled={!editable}
                onClick={() =>
                  patch('collection', { id: 'presidents', label: 'The Presidents', position: 0 })
                }
              >
                Assign to an ordered collection
              </AdminButton>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 2: LAYOUT & MEDIA */}
      {activeTab === 'layout' ? (
        <div className="ds-adm-stack" role="tabpanel" aria-label="Layout and media settings">
          <div className="ds-adm-field">
            <span className="ds-adm-field__label">Presentation layout (7 templates)</span>
            <div className="ds-adm-stack" style={{ gap: 8 }}>
              {STORY_LAYOUT_TEMPLATES.map((tpl) => {
                const selected = effectiveLayout === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    className="ds-studio-template-card ds-studio-template-card--compact"
                    aria-pressed={selected}
                    disabled={!editable}
                    onClick={() => applyLayoutTemplate(tpl.id)}
                  >
                    <LayoutWireframe layout={tpl.id} compact />
                    <div className="ds-studio-template-card__body">
                      <div className="ds-studio-template-card__head">
                        <strong className="ds-studio-template-card__label">{tpl.label}</strong>
                        <AdminBadge tone={selected ? 'accent' : 'muted'}>{tpl.id}</AdminBadge>
                      </div>
                      <p className="ds-studio-template-card__summary">{tpl.summary}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ds-adm-grid-2">
            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="studio-hero-style">
                Hero posture
              </label>
              <select
                id="studio-hero-style"
                className="ds-adm-select"
                value={effectiveHeroStyle}
                disabled={!editable}
                onChange={(e) => {
                  const next = e.target.value as NonNullable<StoryLayoutConfigDoc['coverPosture']>;
                  updateLayoutConfig({ coverPosture: next, heroStyle: next });
                }}
              >
                <option value="banner">Full banner below header</option>
                <option value="split">Split side-by-side plate</option>
                <option value="inset">Compact right inset</option>
                <option value="none">Hide cover in reader</option>
              </select>
            </div>

            <div className="ds-adm-field">
              <label className="ds-adm-field__label" htmlFor="studio-accent-mode">
                Opener surface
              </label>
              <select
                id="studio-accent-mode"
                className="ds-adm-select"
                value={currentConfig.accentMode ?? 'standard'}
                disabled={!editable}
                onChange={(e) =>
                  updateLayoutConfig({
                    accentMode: e.target.value as NonNullable<StoryLayoutConfigDoc['accentMode']>,
                  })
                }
              >
                <option value="standard">Layout default</option>
                <option value="obsidian">Obsidian dissolve</option>
                <option value="paper">Archive Paper top-to-bottom</option>
              </select>
            </div>
          </div>

          <div className="ds-adm-stack" style={{ gap: 8 }}>
            <label className="ds-adm-check">
              <input
                type="checkbox"
                checked={
                  typeof currentConfig.showToc === 'boolean'
                    ? currentConfig.showToc
                    : effectiveLayout === 'chapter' ||
                      effectiveLayout === 'dossier' ||
                      effectiveLayout === 'timeline'
                }
                disabled={!editable}
                onChange={(e) => updateLayoutConfig({ showToc: e.target.checked })}
              />
              <span>Show table of contents sidebar</span>
            </label>

            <label className="ds-adm-check">
              <input
                type="checkbox"
                checked={
                  typeof currentConfig.showReadingTime === 'boolean'
                    ? currentConfig.showReadingTime
                    : effectiveLayout === 'article' ||
                      effectiveLayout === 'chapter' ||
                      effectiveLayout === 'dossier'
                }
                disabled={!editable}
                onChange={(e) => updateLayoutConfig({ showReadingTime: e.target.checked })}
              />
              <span>Display estimated reading time</span>
            </label>
          </div>

          <div className="ds-adm-field">
            <label className="ds-adm-field__label" htmlFor="studio-contract-format">
              API format contract
            </label>
            <select
              id="studio-contract-format"
              className="ds-adm-select"
              value={draft.format}
              disabled={!editable}
              onChange={(e) => patch('format', e.target.value as StoryDraft['format'])}
            >
              <option value="chapter">Chapter (long-form story index & mobile StoryV1)</option>
              <option value="entry">Entry (collection entry index & mobile StoryV1)</option>
            </select>
          </div>

          <section className="studio-group" aria-label="Cover media">
            <div className="ds-adm-row" style={{ justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>Cover media</h3>
              <AdminButton
                size="sm"
                variant="secondary"
                disabled={!editable}
                onClick={() => setCoverPickerOpen(true)}
              >
                Choose from Media Library
              </AdminButton>
            </div>
            {draft.heroImage ? (
              <div className="ds-adm-stack" style={{ gap: 8, marginTop: 10 }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of private or public cover */}
                <img
                  src={draft.heroImage.url}
                  alt={draft.heroImage.alt || 'Cover image'}
                  style={{
                    width: '100%',
                    aspectRatio: '16/9',
                    objectFit: 'cover',
                    border: '1px solid var(--ds-border)',
                  }}
                />
                <label className="rd-label">
                  Alt description
                  <input
                    type="text"
                    className="ds-adm-input"
                    value={draft.heroImage.alt}
                    disabled={!editable}
                    onChange={(e) =>
                      patch('heroImage', { ...draft.heroImage!, alt: e.target.value })
                    }
                  />
                </label>
                <label className="rd-label">
                  Credit line
                  <input
                    type="text"
                    className="ds-adm-input"
                    value={draft.heroImage.credit}
                    disabled={!editable}
                    onChange={(e) =>
                      patch('heroImage', { ...draft.heroImage!, credit: e.target.value })
                    }
                  />
                </label>
                <AdminButton
                  size="sm"
                  variant="ghost"
                  disabled={!editable}
                  onClick={() => patch('heroImage', undefined)}
                >
                  Remove cover image
                </AdminButton>
              </div>
            ) : (
              <p className="ds-adm-field__hint" style={{ marginTop: 8 }}>
                No cover image attached yet. Pick from Media Library or drop an image at the top of
                the canvas.
              </p>
            )}
          </section>

          <MediaPickerModal
            open={coverPickerOpen}
            onOpenChange={setCoverPickerOpen}
            accept="image"
            availableTags={availableTags}
            onSelect={(asset) => patch('heroImage', imageDocFromAsset(asset))}
          />
        </div>
      ) : null}

      {/* TAB 3: EVIDENCE & ENTITIES */}
      {activeTab === 'evidence' ? (
        <div
          className="ds-adm-stack"
          role="tabpanel"
          aria-label="Contributors, entities, and sources"
        >
          <section className="studio-section" id="studio-section-credits">
            <h3 style={{ margin: '0 0 8px' }}>Contributors & roles</h3>
            <p className="ds-adm-field__hint" style={{ marginBottom: 10 }}>
              Every story requires at least one human author for publication. Multi-author pieces
              display as co-authors automatically.
            </p>
            <div className="ds-adm-stack" style={{ gap: 10 }}>
              {draft.contributors.map((credit, index) => (
                <div key={credit.id} className="studio-group">
                  <div
                    className="ds-adm-row"
                    style={{ justifyContent: 'space-between', marginBottom: 6 }}
                  >
                    <strong>
                      {index + 1}. {credit.name}
                    </strong>
                    <AdminBadge tone="muted">{credit.kind}</AdminBadge>
                  </div>
                  <div className="ds-adm-row" style={{ gap: 8, marginBottom: 8 }}>
                    {CREDIT_ROLES.map((role) => (
                      <label key={role} className="ds-adm-check" style={{ fontSize: 12 }}>
                        <input
                          type="checkbox"
                          checked={credit.roles.includes(role)}
                          disabled={!editable}
                          onChange={() =>
                            patch('contributors', toggleRole(draft.contributors, credit.id, role))
                          }
                        />
                        <span>{ROLE_LABELS[role]}</span>
                      </label>
                    ))}
                  </div>
                  <div className="ds-adm-row" style={{ gap: 6 }}>
                    <AdminButton
                      size="sm"
                      variant="ghost"
                      disabled={!editable || index === 0}
                      onClick={() =>
                        patch('contributors', moveCredit(draft.contributors, credit.id, -1))
                      }
                    >
                      Move earlier
                    </AdminButton>
                    <AdminButton
                      size="sm"
                      variant="ghost"
                      disabled={!editable || index === draft.contributors.length - 1}
                      onClick={() =>
                        patch('contributors', moveCredit(draft.contributors, credit.id, 1))
                      }
                    >
                      Move later
                    </AdminButton>
                    <AdminButton
                      size="sm"
                      variant="ghost"
                      disabled={!editable}
                      onClick={() =>
                        patch(
                          'contributors',
                          draft.contributors.filter((c) => c.id !== credit.id),
                        )
                      }
                    >
                      Remove
                    </AdminButton>
                  </div>
                </div>
              ))}
            </div>

            <div className="ds-adm-row" style={{ marginTop: 10 }}>
              <select
                aria-label="Add contributor"
                className="ds-adm-select"
                style={{ flex: 1 }}
                value={addContributorId}
                disabled={!editable}
                onChange={(e) => {
                  const id = e.target.value;
                  setAddContributorId('');
                  const profile = props.profiles.find((p) => p.id === id);
                  if (profile) {
                    patch('contributors', [
                      ...draft.contributors,
                      { id: profile.id, name: profile.name, kind: profile.kind, roles: ['author'] },
                    ]);
                  }
                }}
              >
                <option value="">Add contributor…</option>
                {availableProfiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.linkedToMe ? `${profile.name} (You)` : profile.name}
                  </option>
                ))}
              </select>
              <Link href="/admin/stories/contributors" target="_blank">
                Manage people ↗
              </Link>
            </div>
          </section>

          <section className="studio-section" id="studio-section-records">
            <h3 style={{ margin: '0 0 8px' }}>Linked archive records</h3>
            <p className="ds-adm-field__hint" style={{ marginBottom: 10 }}>
              Connect this story to canonical entities so readers see linked records below the
              story.
            </p>
            <div className="ds-adm-stack" style={{ gap: 8, marginBottom: 10 }}>
              {draft.relatedEntityIds.map((id) => (
                <div
                  key={id}
                  className="ds-adm-row"
                  style={{
                    justifyContent: 'space-between',
                    padding: '6px 10px',
                    border: '1px solid var(--ds-border)',
                  }}
                >
                  <Link href={`/admin/catalog/${encodeURIComponent(id)}`} target="_blank">
                    {props.recordLabels[id] ?? id}
                  </Link>
                  <AdminButton
                    size="sm"
                    variant="ghost"
                    disabled={!editable}
                    onClick={() =>
                      patch(
                        'relatedEntityIds',
                        draft.relatedEntityIds.filter((other) => other !== id),
                      )
                    }
                  >
                    Unlink
                  </AdminButton>
                </div>
              ))}
            </div>
            <AdminRecordPicker
              label="Link an existing record"
              disabled={!editable}
              onSelect={(entity) =>
                props.onLinkRecords([{ id: entity.id, label: entity.display_name }])
              }
            />
            {props.mentionedUnlinked.length > 0 ? (
              <div className="studio-group" style={{ marginTop: 10 }}>
                <h4>Mentioned inline but not linked</h4>
                <div className="ds-adm-stack" style={{ gap: 6 }}>
                  {props.mentionedUnlinked.map((rec) => (
                    <div
                      key={rec.id}
                      className="ds-adm-row"
                      style={{ justifyContent: 'space-between' }}
                    >
                      <span>{rec.label}</span>
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        disabled={!editable}
                        onClick={() => props.onLinkRecords([rec])}
                      >
                        Link record
                      </AdminButton>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section className="studio-section" id="studio-section-sources" ref={sourcesRef}>
            <div
              className="ds-adm-row"
              style={{ justifyContent: 'space-between', marginBottom: 10 }}
            >
              <h3 style={{ margin: 0 }}>Sources ({draft.references.length})</h3>
              <AdminButton
                size="sm"
                variant="secondary"
                disabled={!editable}
                onClick={props.addReference}
              >
                Add source
              </AdminButton>
            </div>
            <div className="ds-adm-stack" style={{ gap: 12 }}>
              {draft.references.map((reference, index) => (
                <div key={index} className="studio-group" data-source-index={index}>
                  <div
                    className="ds-adm-row"
                    style={{ justifyContent: 'space-between', marginBottom: 8 }}
                  >
                    <strong>Source {index + 1}</strong>
                    <AdminButton
                      size="sm"
                      variant="ghost"
                      disabled={!editable}
                      onClick={() =>
                        patch(
                          'references',
                          draft.references.filter((_, i) => i !== index),
                        )
                      }
                    >
                      Remove
                    </AdminButton>
                  </div>
                  <div className="ds-adm-stack" style={{ gap: 8 }}>
                    <label className="rd-label">
                      Citation ID ([ref:id])
                      <input
                        type="text"
                        className="ds-adm-input"
                        value={reference.id}
                        disabled={!editable}
                        onChange={(e) => setReference(index, { id: e.target.value })}
                      />
                    </label>
                    <label className="rd-label">
                      Source title
                      <input
                        type="text"
                        className="ds-adm-input"
                        value={reference.label}
                        disabled={!editable}
                        onChange={(e) => setReference(index, { label: e.target.value })}
                      />
                    </label>
                    <label className="rd-label">
                      Source URL (https://)
                      <input
                        type="url"
                        className="ds-adm-input"
                        value={reference.url}
                        disabled={!editable}
                        onChange={(e) => setReference(index, { url: e.target.value })}
                      />
                    </label>
                    <label className="rd-label">
                      Page / locator (optional)
                      <input
                        type="text"
                        className="ds-adm-input"
                        value={reference.locator ?? ''}
                        disabled={!editable}
                        onChange={(e) => setReference(index, { locator: e.target.value })}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {/* TAB 4: PUBLISH & HISTORY */}
      {activeTab === 'publish' ? (
        <div
          className="ds-adm-stack"
          role="tabpanel"
          aria-label="Publish, schedule, previews, and history"
        >
          <section className="studio-group">
            <h3 style={{ margin: '0 0 6px' }}>Editorial review & publication</h3>
            <p className="ds-adm-field__hint" style={{ marginBottom: 10 }}>
              {dirty
                ? 'Save current draft edits before running review or publishing.'
                : `Review targets saved revision ${revision}. Latest decision: ${record.review?.decision ?? 'Not reviewed'}.`}
            </p>
            {canReview ? (
              <div className="ds-adm-stack" style={{ gap: 10 }}>
                <div className="ds-adm-field">
                  <label className="ds-adm-field__label" htmlFor="studio-review-reason">
                    Audit note
                  </label>
                  <textarea
                    id="studio-review-reason"
                    className="ds-adm-textarea"
                    rows={2}
                    value={props.reason}
                    onChange={(e) => props.setReason(e.target.value)}
                  />
                </div>
                {(['facts', 'rights', 'prose'] as const).map((key) => (
                  <label key={key} className="ds-adm-check">
                    <input
                      type="checkbox"
                      checked={props.checks[key]}
                      disabled={busy || dirty || !revision}
                      onChange={(e) =>
                        props.setChecks({ ...props.checks, [key]: e.target.checked })
                      }
                    />
                    <span>
                      {key === 'facts'
                        ? 'Every factual sentence & citation verified'
                        : key === 'rights'
                          ? 'Media & quotation rights verified'
                          : 'Final prose, credits & dignity reviewed'}
                    </span>
                  </label>
                ))}
                <div className="ds-adm-row">
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={
                      busy ||
                      dirty ||
                      !revision ||
                      !props.checks.facts ||
                      !props.checks.rights ||
                      !props.checks.prose ||
                      !props.reason.trim() ||
                      Boolean(record.blockers?.length)
                    }
                    onClick={() => void props.decide('approved')}
                  >
                    Approve rev {revision}
                  </AdminButton>
                  <AdminButton
                    size="sm"
                    variant="ghost"
                    disabled={busy || dirty || !revision}
                    onClick={() => void props.decide('needs_evidence')}
                  >
                    Needs evidence
                  </AdminButton>
                  <AdminButton
                    size="sm"
                    variant="ghost"
                    disabled={busy || dirty || !revision}
                    onClick={() => void props.decide('rejected')}
                  >
                    Reject
                  </AdminButton>
                </div>
                <AdminButton
                  variant="primary"
                  disabled={
                    busy ||
                    dirty ||
                    record.review?.decision !== 'approved' ||
                    record.revision !== revision
                  }
                  onClick={() => void props.publish()}
                >
                  {busy ? 'Working…' : 'Publish approved revision'}
                </AdminButton>
              </div>
            ) : null}

            {record.publication ? (
              <div
                className="ds-adm-stack"
                style={{
                  gap: 6,
                  marginTop: 12,
                  paddingTop: 12,
                  borderTop: '1px solid var(--ds-border)',
                }}
              >
                <span className="ds-adm-field__hint">
                  Last published revision {record.publication.revision}
                </span>
                {record.activePublicReleaseId ? (
                  <Link href={`/stories/${draft.slug}`} target="_blank">
                    View live story page ↗
                  </Link>
                ) : null}
                {canReview && record.publication.canRollback ? (
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={busy || dirty || !props.reason.trim()}
                    onClick={() => void props.rollback()}
                  >
                    Rollback public story
                  </AdminButton>
                ) : null}
              </div>
            ) : null}
          </section>

          {canReview && revision > 0 ? (
            <section className="studio-group">
              <h3 style={{ margin: '0 0 6px' }}>Scheduled publication</h3>
              <p className="ds-adm-field__hint" style={{ marginBottom: 8 }}>
                Reserve a publication timestamp without modifying story revision numbers or review
                status.
              </p>
              <div className="ds-adm-stack" style={{ gap: 8 }}>
                <input
                  type="datetime-local"
                  aria-label="Scheduled publication date and time"
                  className="ds-adm-input"
                  value={scheduleInput}
                  disabled={busy}
                  onChange={(e) => setScheduleInput(e.target.value)}
                />
                <div className="ds-adm-row">
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={busy || !scheduleInput}
                    onClick={() =>
                      void props.schedulePublish(new Date(scheduleInput).toISOString())
                    }
                  >
                    Save schedule
                  </AdminButton>
                  {record.scheduledPublishAt ? (
                    <AdminButton
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void props.schedulePublish(null)}
                    >
                      Clear schedule
                    </AdminButton>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          {revision > 0 ? (
            <section className="studio-group">
              <h3 style={{ margin: '0 0 6px' }}>Private preview share links</h3>
              <p className="ds-adm-field__hint" style={{ marginBottom: 8 }}>
                Share a time-boxed preview of saved revision {revision} with external reviewers
                without indexing or publishing.
              </p>
              <div className="ds-adm-stack" style={{ gap: 8 }}>
                <div className="ds-adm-grid-2">
                  <input
                    type="text"
                    className="ds-adm-input"
                    aria-label="Preview link label"
                    placeholder="Reviewer or partner note"
                    value={previewLabel}
                    onChange={(e) => setPreviewLabel(e.target.value)}
                  />
                  <select
                    aria-label="Preview link expiration"
                    className="ds-adm-select"
                    value={String(previewTtl)}
                    onChange={(e) => setPreviewTtl(Number(e.target.value))}
                  >
                    <option value="24">Expires in 24 hours</option>
                    <option value="72">Expires in 3 days</option>
                    <option value="168">Expires in 7 days</option>
                    <option value="720">Expires in 30 days</option>
                  </select>
                </div>
                <AdminButton
                  size="sm"
                  variant="secondary"
                  disabled={tokenBusy || !editable}
                  onClick={() => void mintPreviewToken()}
                >
                  {tokenBusy ? 'Creating link…' : 'Create preview link'}
                </AdminButton>
                {tokenError ? (
                  <p role="alert" className="ds-adm-alert ds-adm-alert--error">
                    {tokenError}
                  </p>
                ) : null}
                {createdShareUrl ? (
                  <div className="ds-adm-alert">
                    <p style={{ margin: '0 0 6px', fontWeight: 600 }}>
                      Share link created (copy now — raw token is not stored in plaintext):
                    </p>
                    <code style={{ display: 'block', wordBreak: 'break-all', marginBottom: 8 }}>
                      {createdShareUrl}
                    </code>
                    <AdminButton
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        void navigator.clipboard?.writeText(createdShareUrl);
                        setCopiedShareUrl(true);
                      }}
                    >
                      {copiedShareUrl ? 'Copied' : 'Copy share URL'}
                    </AdminButton>
                  </div>
                ) : null}

                {previewTokens.filter((t) => !t.revokedAt).length > 0 ? (
                  <div className="ds-adm-stack" style={{ gap: 6, marginTop: 6 }}>
                    {previewTokens
                      .filter((t) => !t.revokedAt)
                      .map((tok) => (
                        <div
                          key={tok.id}
                          className="ds-adm-row"
                          style={{ justifyContent: 'space-between', fontSize: 12 }}
                        >
                          <span>
                            Rev {tok.revision}
                            {tok.label ? ` · ${tok.label}` : ''} · expires{' '}
                            {new Date(tok.expiresAt).toLocaleDateString()}
                          </span>
                          <AdminButton
                            size="sm"
                            variant="ghost"
                            disabled={tokenBusy || !editable}
                            onClick={() => void revokeToken(tok.id)}
                          >
                            Revoke
                          </AdminButton>
                        </div>
                      ))}
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}

          <section className="studio-section" id="studio-section-history">
            <h3 style={{ margin: '0 0 8px' }}>Revision history ({record.history.length})</h3>
            <div className="ds-adm-stack" style={{ gap: 8 }}>
              {record.history.map((entry) => (
                <div key={entry.revision} className="studio-group">
                  <div className="ds-adm-row" style={{ justifyContent: 'space-between' }}>
                    <strong>Revision {entry.revision}</strong>
                    <span className="ds-adm-field__hint">
                      {new Date(entry.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="ds-adm-field__hint" style={{ margin: '4px 0 8px' }}>
                    {entry.reason}
                  </p>
                  <div className="ds-adm-row" style={{ gap: 6 }}>
                    {record.history.length > 1 ? (
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setDiffRevision(entry.revision)}
                      >
                        Compare diff
                      </AdminButton>
                    ) : null}
                    <AdminButton
                      size="sm"
                      variant="ghost"
                      disabled={!editable || busy || dirty || entry.revision === revision}
                      onClick={() => void props.restore(entry.revision)}
                    >
                      Restore rev {entry.revision}
                    </AdminButton>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {revision > 0 ? (
            <section className="studio-section" id="studio-section-archive">
              <h3 style={{ margin: '0 0 6px' }}>
                {record.archivedAt ? 'Archived story' : 'Archive / retract'}
              </h3>
              <div className="ds-adm-stack" style={{ gap: 8 }}>
                <input
                  type="text"
                  aria-label="Reason for library change"
                  className="ds-adm-input"
                  value={props.archiveReason}
                  placeholder="Audit reason for archiving"
                  disabled={busy}
                  onChange={(e) => props.setArchiveReason(e.target.value)}
                />
                {record.activePublicReleaseId && !record.archivedAt ? (
                  <label className="ds-adm-check">
                    <input
                      type="checkbox"
                      checked={props.archiveConfirmed}
                      disabled={busy}
                      onChange={(e) => props.setArchiveConfirmed(e.target.checked)}
                    />
                    <span>Confirm removal from active public catalog</span>
                  </label>
                ) : null}
                <AdminButton
                  size="sm"
                  variant={record.archivedAt ? 'secondary' : 'danger'}
                  disabled={
                    busy ||
                    dirty ||
                    !props.archiveReason.trim() ||
                    !canManage ||
                    (Boolean(record.activePublicReleaseId) && !props.archiveConfirmed)
                  }
                  onClick={() => void props.manageArchive()}
                >
                  {record.archivedAt ? 'Restore to drafts' : 'Archive story'}
                </AdminButton>
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      <RevisionDiffDialog
        open={diffRevision !== null}
        onOpenChange={(open) => {
          if (!open) setDiffRevision(null);
        }}
        storyId={draft.id}
        revisions={record.history}
        initialAfterRevision={diffRevision ?? revision}
        canRestore={editable && !dirty}
        busy={busy}
        onRestore={props.restore}
      />
    </div>
  );
}
