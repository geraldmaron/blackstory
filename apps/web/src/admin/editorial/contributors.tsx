'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AdminBadge, AdminButton } from '@repo/ui/admin';
import type { ContributorLinkDoc } from '@repo/schemas';
import { useAdminAuth } from '../auth/AdminAuthProvider';
import { MediaPickerModal } from '../components/MediaPickerModal';
import { TagCombobox } from '../components/TagCombobox';
import { slugFromName } from './contributor-slug';
import type { ContributorListing } from './store';
import type { TagListing } from './tags-store';

const BIOGRAPHY_MAX = 2000;
const SHORT_BIO_MAX = 400;
const MAX_LINKS = 12;

const KIND_LABEL = {
  person: 'Person',
  editorial: 'House editorial identity',
} as const;

const KIND_BADGE_LABEL = {
  person: 'Author',
  editorial: 'Editorial',
} as const;

type Draft = {
  id: string;
  name: string;
  kind: 'person' | 'editorial';
  displayTitle: string;
  shortBio: string;
  biography: string;
  location: string;
  avatarMediaId: string | null;
  links: ContributorLinkDoc[];
  expertiseTagIds: string[];
  isPublic: boolean;
  archivedAt: string | null;
  linkToMe: boolean;
};

const BLANK: Draft = {
  id: '',
  name: '',
  kind: 'person',
  displayTitle: '',
  shortBio: '',
  biography: '',
  location: '',
  avatarMediaId: null,
  links: [],
  expertiseTagIds: [],
  isPublic: true,
  archivedAt: null,
  linkToMe: false,
};

function fromProfile(p: ContributorListing): Draft {
  return {
    id: p.id,
    name: p.name,
    kind: p.kind,
    displayTitle: p.displayTitle ?? '',
    shortBio: p.shortBio ?? '',
    biography: p.biography ?? '',
    location: p.location ?? '',
    avatarMediaId: p.avatarMediaId ?? null,
    links: Array.isArray(p.links) ? p.links.map((l) => ({ label: l.label, url: l.url })) : [],
    expertiseTagIds: [...(p.expertiseTagIds ?? [])],
    isPublic: p.isPublic ?? true,
    archivedAt: p.archivedAt ?? null,
    linkToMe: false,
  };
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BS';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function initialSelection(
  profiles: readonly ContributorListing[],
  focusMe: boolean,
  userEmail: string | null,
): { selected: string; draft: Draft } {
  if (focusMe) {
    const linked = profiles.find((p) => p.linkedToMe);
    if (linked) return { selected: linked.id, draft: fromProfile(linked) };
    const emailLocal = (userEmail ?? '').split('@')[0]?.toLowerCase() ?? '';
    const guessed =
      profiles.find(
        (p) =>
          p.kind === 'person' &&
          !p.archivedAt &&
          (p.id.includes(emailLocal) ||
            (emailLocal.length >= 3 && p.name.toLowerCase().includes(emailLocal.slice(0, 5)))),
      ) ?? profiles.find((p) => p.kind === 'person' && !p.archivedAt);
    if (guessed) {
      return { selected: guessed.id, draft: { ...fromProfile(guessed), linkToMe: true } };
    }
    return { selected: '', draft: { ...BLANK, linkToMe: true } };
  }
  const first = profiles[0];
  return first ? { selected: first.id, draft: fromProfile(first) } : { selected: '', draft: BLANK };
}

export function Contributors({
  profiles,
  availableTags,
  focusMe = false,
  userEmail = null,
}: {
  readonly profiles: ContributorListing[];
  readonly availableTags: readonly TagListing[];
  readonly focusMe?: boolean;
  readonly userEmail?: string | null;
}) {
  const router = useRouter();
  const { getIdToken, role } = useAdminAuth();
  const canEdit = role === 'admin';

  const initial = useMemo(
    () => initialSelection(profiles, focusMe, userEmail),
    // Initialize once from server props.
    [],
  );

  const [selected, setSelected] = useState<string>(initial.selected);
  const [draft, setDraft] = useState<Draft>(initial.draft);
  const [filterText, setFilterText] = useState('');
  const [allTags, setAllTags] = useState<TagListing[]>([...availableTags]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredProfiles = useMemo(() => {
    const needle = filterText.trim().toLowerCase();
    if (!needle) return profiles;
    return profiles.filter(
      (profile) =>
        profile.name.toLowerCase().includes(needle) ||
        profile.id.toLowerCase().includes(needle) ||
        (profile.displayTitle ?? '').toLowerCase().includes(needle),
    );
  }, [profiles, filterText]);

  const existing = profiles.find((p) => p.id === selected);
  const isNew = !existing;
  const id = isNew ? slugFromName(draft.name) : draft.id;
  const linked = existing?.linkedToMe ?? false;
  const overBioLimit = draft.biography.length > BIOGRAPHY_MAX;
  const overShortLimit = draft.shortBio.length > SHORT_BIO_MAX;
  const hasInvalidLinks = draft.links.some((link) => {
    const label = link.label.trim();
    const url = link.url.trim();
    if (!label && !url) return false;
    if (!label || !url) return true;
    try {
      const parsed = new URL(url);
      return parsed.protocol !== 'http:' && parsed.protocol !== 'https:';
    } catch {
      return true;
    }
  });
  const ready =
    canEdit &&
    !busy &&
    !!id &&
    !!draft.name.trim() &&
    !overBioLimit &&
    !overShortLimit &&
    !hasInvalidLinks;

  function select(profile: ContributorListing | null) {
    setSelected(profile?.id ?? '');
    setDraft(profile ? fromProfile(profile) : BLANK);
    setMessage(null);
  }

  function updateLink(index: number, patch: Partial<ContributorLinkDoc>) {
    setDraft((prev) => ({
      ...prev,
      links: prev.links.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    }));
  }

  function addLink() {
    if (draft.links.length >= MAX_LINKS) return;
    setDraft((prev) => ({ ...prev, links: [...prev.links, { label: '', url: '' }] }));
  }

  function removeLink(index: number) {
    setDraft((prev) => ({
      ...prev,
      links: prev.links.filter((_, idx) => idx !== index),
    }));
  }

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      const cleanedLinks = draft.links
        .map((link) => ({ label: link.label.trim(), url: link.url.trim() }))
        .filter((link) => link.label.length > 0 && link.url.length > 0);
      const token = await getIdToken();
      const response = await fetch('/admin/api/contributors', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: {
            id,
            name: draft.name.trim(),
            kind: draft.kind,
            displayTitle: draft.displayTitle.trim(),
            shortBio: draft.shortBio.trim(),
            biography: draft.biography,
            location: draft.location.trim(),
            avatarMediaId: draft.avatarMediaId,
            links: cleanedLinks,
            expertiseTagIds: draft.expertiseTagIds,
            isPublic: draft.isPublic,
            archivedAt: draft.archivedAt,
            linkToMe: draft.linkToMe,
          },
          reason: 'Manage editorial contributor profile',
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not save this profile.');
      setSelected(id);
      setDraft((prev) => ({ ...prev, id, links: cleanedLinks, linkToMe: false }));
      setMessage({
        text: 'Profile saved. Publish a story or sync the active release to update public author pages.',
        failed: false,
      });
      router.refresh();
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : 'Could not save this profile.',
        failed: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="contributors">
      <div className="contributors__list">
        <div className="contributors__list-head">
          <AdminBadge tone="muted">
            {profiles.length} {profiles.length === 1 ? 'profile' : 'profiles'}
          </AdminBadge>
          <AdminButton variant="secondary" size="sm" onClick={() => select(null)}>
            + New profile
          </AdminButton>
        </div>

        {profiles.length > 4 ? (
          <input
            type="search"
            className="ds-adm-input contributors__search"
            aria-label="Filter contributors"
            placeholder="Filter by name, title, or slug…"
            value={filterText}
            onChange={(event) => setFilterText(event.target.value)}
          />
        ) : null}

        <ul className="contributors__rows">
          {filteredProfiles.length === 0 ? (
            <li className="contributors__empty">No contributor profiles match this filter.</li>
          ) : (
            filteredProfiles.map((profile) => {
              const isPublicLive = profile.isPublic && !profile.archivedAt;
              return (
                <li key={profile.id}>
                  <button
                    type="button"
                    className="contributors__row"
                    aria-current={profile.id === selected ? 'true' : undefined}
                    onClick={() => select(profile)}
                  >
                    <div className="contributors__row-top">
                      <span
                        className="contributors__avatar contributors__avatar--sm"
                        aria-hidden="true"
                      >
                        {profile.avatarMediaId ? (
                          /* eslint-disable-next-line @next/next/no-img-element -- authenticated admin preview route */
                          <img src={`/admin/media/${profile.avatarMediaId}/file`} alt="" />
                        ) : (
                          initialsOf(profile.name)
                        )}
                      </span>
                      <div className="contributors__row-body">
                        <span className="contributors__name">{profile.name}</span>
                        {profile.displayTitle ? (
                          <span className="contributors__quiet">{profile.displayTitle}</span>
                        ) : null}
                      </div>
                    </div>
                    <div className="contributors__row-badges">
                      <AdminBadge tone={profile.kind === 'editorial' ? 'accent' : 'default'}>
                        {KIND_BADGE_LABEL[profile.kind] ?? profile.kind}
                      </AdminBadge>
                      {isPublicLive ? (
                        <AdminBadge tone="success">Public</AdminBadge>
                      ) : profile.archivedAt ? (
                        <AdminBadge tone="warning">Archived</AdminBadge>
                      ) : (
                        <AdminBadge tone="muted">Private</AdminBadge>
                      )}
                      {profile.linkedToMe ? <AdminBadge tone="accent">You</AdminBadge> : null}
                      {profile.credited > 0 ? (
                        <AdminBadge tone="muted">
                          {profile.credited} {profile.credited === 1 ? 'story' : 'stories'}
                        </AdminBadge>
                      ) : null}
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>

      <div className="contributors__editor">
        {focusMe && !linked ? (
          <p className="ds-adm-alert contributors__alert" role="status">
            Your staff account is not linked to an author profile yet. Review the details below and
            save with &ldquo;This is me&rdquo; active to connect your account.
          </p>
        ) : null}

        {canEdit ? null : (
          <p className="ds-adm-alert contributors__alert" role="status">
            Only an admin can edit contributor profiles. You can read them here.
          </p>
        )}

        <fieldset disabled={!canEdit || busy} className="contributors__fields">
          <legend className="ds-visually-hidden">{isNew ? 'New profile' : draft.name}</legend>

          <div className="contributors__portrait-row">
            <div className="contributors__avatar contributors__avatar--lg" aria-hidden="true">
              {draft.avatarMediaId ? (
                /* eslint-disable-next-line @next/next/no-img-element -- authenticated admin preview route */
                <img src={`/admin/media/${draft.avatarMediaId}/file`} alt="" />
              ) : (
                initialsOf(draft.name || 'New')
              )}
            </div>
            <div className="contributors__portrait-controls">
              <div className="ds-adm-row">
                <AdminButton
                  variant="secondary"
                  size="sm"
                  disabled={!canEdit || busy}
                  onClick={() => setPickerOpen(true)}
                >
                  {draft.avatarMediaId ? 'Change portrait' : 'Choose portrait'}
                </AdminButton>
                {draft.avatarMediaId ? (
                  <AdminButton
                    variant="ghost"
                    size="sm"
                    disabled={!canEdit || busy}
                    onClick={() => setDraft((prev) => ({ ...prev, avatarMediaId: null }))}
                  >
                    Remove
                  </AdminButton>
                ) : null}
                {!isNew && draft.isPublic && !draft.archivedAt ? (
                  <Link
                    href={`/authors/${id}`}
                    className="ds-adm-btn ds-adm-btn--ghost ds-adm-btn--sm"
                    target="_blank"
                    rel="noreferrer"
                  >
                    View public page
                  </Link>
                ) : null}
              </div>
              <p className="ds-adm-field__hint">
                Portraits come from the Media &amp; Rights Library and stay private until published.
              </p>
            </div>
          </div>

          <div className="ds-adm-stack">
            <div className="ds-adm-grid-2">
              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="contrib-name">
                  Display name
                </label>
                <input
                  id="contrib-name"
                  type="text"
                  className="ds-adm-input"
                  value={draft.name}
                  onChange={(event) => setDraft((prev) => ({ ...prev, name: event.target.value }))}
                  placeholder="Gerald Dagher"
                />
                <p className="ds-adm-field__hint">
                  {id ? (
                    <>
                      Public slug: <span className="ds-mono">/authors/{id}</span>
                      {isNew ? '' : ' (fixed once saved)'}
                    </>
                  ) : (
                    'Slug is generated automatically from the name.'
                  )}
                </p>
              </div>

              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="contrib-kind">
                  Identity type
                </label>
                <select
                  id="contrib-kind"
                  className="ds-adm-select"
                  value={draft.kind}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      kind: event.target.value as 'person' | 'editorial',
                      linkToMe: false,
                    }))
                  }
                >
                  <option value="person">{KIND_LABEL.person}</option>
                  <option value="editorial">{KIND_LABEL.editorial}</option>
                </select>
              </div>
            </div>

            <div className="ds-adm-grid-2">
              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="contrib-title">
                  Role or title
                </label>
                <input
                  id="contrib-title"
                  type="text"
                  className="ds-adm-input"
                  value={draft.displayTitle}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, displayTitle: event.target.value }))
                  }
                  placeholder="Founder & Editor, BlackStory"
                />
              </div>

              <div className="ds-adm-field">
                <label className="ds-adm-field__label" htmlFor="contrib-location">
                  Location
                </label>
                <input
                  id="contrib-location"
                  type="text"
                  className="ds-adm-input"
                  value={draft.location}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, location: event.target.value }))
                  }
                  placeholder="Atlanta, GA"
                />
              </div>
            </div>

            <div className="ds-adm-field">
              <div className="contributors__label-row">
                <label className="ds-adm-field__label" htmlFor="contrib-short-bio">
                  Short bio
                </label>
                <span
                  className="contributors__count"
                  data-over={overShortLimit ? 'true' : undefined}
                >
                  {draft.shortBio.length} / {SHORT_BIO_MAX}
                </span>
              </div>
              <textarea
                id="contrib-short-bio"
                className="ds-adm-textarea contributors__textarea--short"
                value={draft.shortBio}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, shortBio: event.target.value }))
                }
                placeholder="One or two sentences shown in the author card at the end of co-authored stories."
              />
            </div>

            <div className="ds-adm-field">
              <div className="contributors__label-row">
                <label className="ds-adm-field__label" htmlFor="contrib-bio">
                  Full biography
                </label>
                <span className="contributors__count" data-over={overBioLimit ? 'true' : undefined}>
                  {draft.biography.length.toLocaleString()} / {BIOGRAPHY_MAX.toLocaleString()}
                </span>
              </div>
              <textarea
                id="contrib-bio"
                className="ds-adm-textarea contributors__textarea--bio"
                value={draft.biography}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, biography: event.target.value }))
                }
                placeholder="Shown on the public author profile page at /authors/[slug]."
              />
            </div>

            <TagCombobox
              label="Expertise & coverage topics"
              availableTags={allTags}
              selectedIds={draft.expertiseTagIds}
              onChange={(expertiseTagIds) => setDraft((prev) => ({ ...prev, expertiseTagIds }))}
              onTagCreated={(tag) => setAllTags((prev) => [...prev, tag])}
              disabled={!canEdit || busy}
              hint="Topics shown on this author's public page and linked to /topics/[slug]."
            />

            <div className="ds-adm-field">
              <div className="contributors__label-row">
                <span className="ds-adm-field__label">External links</span>
                <AdminButton
                  variant="ghost"
                  size="sm"
                  disabled={!canEdit || busy || draft.links.length >= MAX_LINKS}
                  onClick={addLink}
                >
                  + Add link
                </AdminButton>
              </div>
              {draft.links.length === 0 ? (
                <p className="ds-adm-field__hint">
                  Optional website, ORCID, institutional bio, or social links displayed on the
                  author page.
                </p>
              ) : (
                <div className="contributors__links-list">
                  {draft.links.map((link, index) => (
                    <div key={index} className="contributors__link-row">
                      <input
                        type="text"
                        className="ds-adm-input"
                        aria-label={`Link ${index + 1} label`}
                        placeholder="Website"
                        value={link.label}
                        onChange={(event) => updateLink(index, { label: event.target.value })}
                      />
                      <input
                        type="url"
                        className="ds-adm-input"
                        aria-label={`Link ${index + 1} URL`}
                        placeholder="https://example.org"
                        value={link.url}
                        onChange={(event) => updateLink(index, { url: event.target.value })}
                      />
                      <AdminButton
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove link ${index + 1}`}
                        onClick={() => removeLink(index)}
                      >
                        Remove
                      </AdminButton>
                    </div>
                  ))}
                </div>
              )}
              {hasInvalidLinks ? (
                <p className="ds-adm-alert ds-adm-alert--error" role="alert">
                  Each external link needs both a label and a valid https:// URL.
                </p>
              ) : null}
            </div>

            <div className="contributors__toggles">
              <label className="ds-adm-check">
                <input
                  type="checkbox"
                  checked={draft.isPublic}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, isPublic: event.target.checked }))
                  }
                />
                <span>Show public author profile at /authors/{id || 'slug'}</span>
              </label>

              {draft.kind === 'person' ? (
                linked ? (
                  <p className="ds-adm-field__hint contributors__linked-hint">
                    Linked to your staff account. Only signed-in staff see this account connection.
                  </p>
                ) : (
                  <label className="ds-adm-check">
                    <input
                      type="checkbox"
                      checked={draft.linkToMe}
                      onChange={(event) =>
                        setDraft((prev) => ({ ...prev, linkToMe: event.target.checked }))
                      }
                    />
                    <span>This is me (link this author profile to my staff account)</span>
                  </label>
                )
              ) : null}

              {!isNew ? (
                <label className="ds-adm-check">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.archivedAt)}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        archivedAt: event.target.checked ? new Date().toISOString() : null,
                      }))
                    }
                  />
                  <span>
                    Archive profile (hides from new story bylines and public author pages)
                  </span>
                </label>
              ) : null}
            </div>

            <div className="contributors__actions">
              <AdminButton variant="primary" disabled={!ready} onClick={() => void save()}>
                {busy ? 'Saving...' : 'Save profile'}
              </AdminButton>
              {message ? (
                <p
                  className={message.failed ? 'ds-adm-alert ds-adm-alert--error' : 'ds-adm-alert'}
                  role={message.failed ? 'alert' : 'status'}
                >
                  {message.text}
                </p>
              ) : null}
            </div>
          </div>
        </fieldset>
      </div>

      <MediaPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        accept="image"
        title="Choose contributor portrait"
        selectedId={draft.avatarMediaId}
        availableTags={allTags}
        onSelect={(asset) => setDraft((prev) => ({ ...prev, avatarMediaId: asset.id }))}
      />
    </div>
  );
}
