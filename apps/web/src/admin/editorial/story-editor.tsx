'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faDownLeftAndUpRightToCenter,
  faUpRightAndDownLeftFromCenter,
} from '@fortawesome/free-solid-svg-icons';
import { AdminBadge, AdminButton, AdminDrawer } from '@repo/ui/admin';
import type { EditorialStory, StoryDraft } from '@repo/schemas';
import { useAdminAuth } from '../auth/AdminAuthProvider';
import { staffRoleHasPermission } from '../auth/staff-permissions';
import { RichDocument } from './rich-document';
import { emptyBlockForType } from './body/insert';
import type { TagListing } from './tags-store';
import { ManuscriptFront, type StudioProfile } from './studio/manuscript-header';
import { StudioMargin, type InspectorTab } from './studio/margin';
import { PreviewPane } from './studio/preview-pane';
import {
  useEditorialCatalog,
  useMedia,
  useNow,
  useRecordMeta,
  useStoredState,
} from './studio/hooks';
import {
  readinessItems,
  type BodyIssue,
  type SectionId,
  type ShowTarget,
} from './studio/readiness';
import { slugifyTitle, uniqueSlug } from './studio/slug';
import { mentionedRecordIds, suggestTags } from './studio/tag-suggestions';
import './editorial-studio.css';

const STATUS_WORDS: Record<string, string> = {
  draft: 'Draft',
  review: 'In review',
  published: 'Published',
  archived: 'Archived',
};

const SECTION_TO_TAB: Record<SectionId, InspectorTab> = {
  readiness: 'story',
  address: 'story',
  topics: 'story',
  collection: 'story',
  credits: 'evidence',
  sources: 'evidence',
  records: 'evidence',
  history: 'publish',
  archive: 'publish',
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function relativeTime(from: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - from) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.round(minutes / 60);
  return `${hours} hour${hours === 1 ? '' : 's'} ago`;
}

export function StoryEditor({
  initial,
  profiles,
  relatedRecords = [],
  otherStories = [],
  availableTags = [],
}: {
  readonly initial: EditorialStory;
  readonly profiles: StudioProfile[];
  readonly relatedRecords: readonly { id: string; display_name: string }[];
  readonly otherStories?: readonly string[];
  readonly availableTags?: readonly TagListing[];
}) {
  const { getIdToken, user, role, ready } = useAdminAuth();
  const router = useRouter();
  const [record, setRecord] = useState(initial);
  const [draft, setDraft] = useState(initial.draft);
  const [revision, setRevision] = useState(initial.revision);
  const [saved, setSaved] = useState(JSON.stringify(initial.draft));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [suspended, setSuspended] = useState(false);
  const [recovery, setRecovery] = useState<string | null>(null);
  const [reason, setReason] = useState('Edit story draft');
  const [checks, setChecks] = useState({ facts: false, rights: false, prose: false });
  const [uploadCredit, setUploadCredit] = useState('');
  const [uploadRights, setUploadRights] = useState('public_domain');
  const [archiveReason, setArchiveReason] = useState('');
  const [archiveConfirmed, setArchiveConfirmed] = useState(false);
  const [tagsCatalog, setTagsCatalog] = useState<readonly TagListing[]>(availableTags);
  const [recordLabels, setRecordLabels] = useState<Record<string, string>>(() =>
    Object.fromEntries(relatedRecords.map((entity) => [entity.id, entity.display_name])),
  );

  const saving = useRef(false);
  const latestRevision = useRef(revision);
  latestRevision.current = revision;
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const now = useNow(30_000);

  const [focus, setFocus] = useStoredState('studio:focus', false);
  const [activeTab, setActiveTab] = useState<InspectorTab>('story');
  const [previewOn, setPreviewOn] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  const [focusSource, setFocusSource] = useState<number | null>(null);
  const [bodyIssues, setBodyIssues] = useState<readonly BodyIssue[]>([]);

  const wide = useMedia('(min-width: 1280px)');
  const narrow = useMedia('(max-width: 1099px)');
  const showSplit = previewOn && wide;
  const showPreviewOnly = previewOn && !wide;
  const marginAsSheet = narrow || showSplit;

  const editable =
    !record.archivedAt && role !== null && staffRoleHasPermission(role, 'research:write');
  const canReview =
    !record.archivedAt && role !== null && staffRoleHasPermission(role, 'publication:publish');
  const canManage =
    role !== null &&
    staffRoleHasPermission(
      role,
      record.activePublicReleaseId ? 'publication:retract' : 'research:write',
    );

  const serialized = JSON.stringify(draft);
  const dirty = serialized !== saved;
  const currentDraft = useRef(draft);
  currentDraft.current = draft;
  const currentSerialized = useRef(serialized);
  currentSerialized.current = serialized;
  const storageKey = user ? `editorial:${user.uid}:${draft.id}` : null;

  const { packets, figures } = useEditorialCatalog(getIdToken);

  async function request(path: string, method: string, body: unknown) {
    const token = await getIdToken();
    if (!token) {
      throw new Error('Your session expired. Sign in again; your edits remain in this tab.');
    }
    let response: Response;
    try {
      response = await fetch(path, {
        method,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error('The archive could not be reached. Check the connection and save again.');
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? 'The request failed.');
    return data;
  }

  async function refreshRecord() {
    try {
      const token = await getIdToken();
      if (!token) return;
      const response = await fetch(`/admin/api/stories/${draft.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Status refresh failed');
      const latest: EditorialStory = await response.json();
      setRecord(latest);
      router.refresh();
      return latest;
    } catch {
      setError(
        'Your change was saved, but the latest status could not be loaded. Your edits remain here.',
      );
    }
  }

  useEffect(() => {
    if (!storageKey) return;
    try {
      const local = sessionStorage.getItem(storageKey);
      if (local && local !== JSON.stringify(initial.draft)) setRecovery(local);
    } catch {
      /* Browser storage may be disabled. */
    }
  }, [storageKey, initial.draft]);

  useEffect(() => {
    if (!storageKey || !dirty) return;
    try {
      sessionStorage.setItem(storageKey, serialized);
    } catch {
      /* Saved status remains authoritative. */
    }
  }, [storageKey, dirty, serialized]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  async function save(): Promise<boolean> {
    if (saving.current || !editable) return false;
    saving.current = true;
    setBusy(true);
    setError('');
    const sent = JSON.stringify(draft);
    try {
      const data = await request(
        revision ? `/admin/api/stories/${draft.id}` : '/admin/api/stories',
        revision ? 'PUT' : 'POST',
        { draft, revision, reason },
      );
      setRevision(data.revision);
      setSaved(sent);
      setSavedAt(Date.now());
      setSuspended(false);
      setMessage(`Saved revision ${data.revision}.`);
      if (storageKey && sessionStorage.getItem(storageKey) === sent) {
        sessionStorage.removeItem(storageKey);
      }
      window.history.replaceState(null, '', `/admin/stories/${data.slug}`);
      await refreshRecord();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
      setSuspended(true);
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!dirty || !editable || suspended || recovery) return;
    const timeout = setTimeout(() => {
      void save();
    }, 1500);
    return () => clearTimeout(timeout);
  });

  function patch<K extends keyof StoryDraft>(key: K, value: StoryDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setMessage('');
  }

  async function decide(decision: string) {
    setBusy(true);
    setError('');
    try {
      await request(`/admin/api/stories/${draft.id}/review`, 'POST', {
        revision,
        decision,
        reason,
        checks,
      });
      setMessage(`Review recorded for revision ${revision}.`);
      await refreshRecord();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Review failed.');
    } finally {
      setBusy(false);
    }
  }

  async function schedulePublish(scheduledPublishAt: string | null) {
    setBusy(true);
    setError('');
    try {
      await request(`/admin/api/stories/${draft.id}/schedule`, 'POST', {
        revision,
        scheduledPublishAt,
        reason: reason.trim() || 'Update publication schedule',
      });
      setMessage(
        scheduledPublishAt
          ? `Publication scheduled for ${new Date(scheduledPublishAt).toLocaleString()}.`
          : 'Publication schedule cleared.',
      );
      await refreshRecord();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Scheduling failed.');
    } finally {
      setBusy(false);
    }
  }

  async function restore(target: number) {
    const beforeRestore = serialized;
    setBusy(true);
    setError('');
    try {
      await request(`/admin/api/stories/${draft.id}/restore`, 'POST', {
        restoreRevision: target,
        revision,
        reason,
      });
      const latest = await refreshRecord();
      if (latest) {
        setRevision(latest.revision);
        setSaved(JSON.stringify(latest.draft));
        window.history.replaceState(null, '', `/admin/stories/${latest.draft.slug}`);
        if (currentSerialized.current === beforeRestore) {
          setDraft(latest.draft);
          setMessage(`Restored as draft revision ${latest.revision}.`);
        } else {
          setSuspended(true);
          setError(
            'History was restored. Edits you typed during restoration remain here; compare them with the saved revision before saving.',
          );
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Restore failed.');
    } finally {
      setBusy(false);
    }
  }

  async function manageArchive() {
    const before = currentSerialized.current;
    setBusy(true);
    setError('');
    try {
      await request(
        record.archivedAt
          ? `/admin/api/stories/${draft.id}/unarchive`
          : `/admin/api/stories/${draft.id}`,
        record.archivedAt ? 'POST' : 'DELETE',
        {
          revision,
          reason: archiveReason,
          publicReleaseId: record.activePublicReleaseId ?? null,
          confirmed: archiveConfirmed,
        },
      );
      const latest = await refreshRecord();
      if (latest) {
        setRevision(latest.revision);
        setSaved(JSON.stringify(latest.draft));
        if (currentSerialized.current === before) {
          setDraft(latest.draft);
          setMessage(
            latest.archivedAt
              ? 'Story archived. Its revisions remain available.'
              : 'Story restored to drafts. Review is required before publication.',
          );
        } else {
          setSuspended(true);
          setError('The library state changed. Text you typed remains in this tab.');
        }
      }
      setArchiveConfirmed(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The library change failed.');
    } finally {
      setBusy(false);
    }
  }

  async function uploadCover(file: File): Promise<boolean> {
    while (saving.current) await sleep(100);
    if (!latestRevision.current && !(await save())) return false;
    setBusy(true);
    setError('');
    try {
      const token = await getIdToken();
      const data = new FormData();
      data.set('file', file);
      data.set('credit', uploadCredit);
      data.set('rights', uploadRights);
      const response = await fetch(`/admin/api/stories/${draft.id}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: data,
      });
      const image = await response.json();
      if (!response.ok) throw new Error(image.error);
      patch('heroImage', image);
      setMessage('Cover image uploaded privately. Add alt text and save the story.');
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Cover upload failed.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    setBusy(true);
    setError('');
    try {
      const data = await request(`/admin/api/stories/${draft.id}/publish`, 'POST', {
        revision,
        reason,
      });
      setMessage(`Published in release ${data.releaseId}.`);
      await refreshRecord();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Publication failed.');
    } finally {
      setBusy(false);
    }
  }

  async function rollback() {
    setBusy(true);
    setError('');
    try {
      const data = await request(`/admin/api/stories/${draft.id}/rollback`, 'POST', {
        releaseId: record.publication?.releaseId,
        reason,
      });
      setMessage(
        `Previous public story restored in release ${data.releaseId}. The current draft remains available.`,
      );
      await refreshRecord();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rollback failed.');
    } finally {
      setBusy(false);
    }
  }

  const taken = useMemo(() => new Set(otherStories), [otherStories]);
  useEffect(() => {
    if (revision || slugTouched || !editable) return;
    const base = uniqueSlug(slugifyTitle(draft.title), taken);
    if (base && base !== draft.slug) setDraft((d) => ({ ...d, slug: base }));
  }, [draft.title, draft.slug, revision, slugTouched, editable, taken]);

  const mapEntityIds = useMemo(
    () => draft.body.flatMap((b) => (b.type === 'mapInset' && b.entityId ? [b.entityId] : [])),
    [draft.body],
  );
  const mentioned = useMemo(() => mentionedRecordIds(draft.body), [draft.body]);
  const linkedIds = useMemo(
    () => [...new Set([...mentioned, ...draft.relatedEntityIds, ...mapEntityIds])],
    [mentioned, draft.relatedEntityIds, mapEntityIds],
  );
  const meta = useRecordMeta(linkedIds, getIdToken);
  const suggestions = useMemo(
    () =>
      suggestTags(
        linkedIds.flatMap((id) => (meta[id] ? [meta[id]] : [])),
        { existing: draft.tags, dismissed },
      ),
    [linkedIds, meta, draft.tags, dismissed],
  );
  const mentionedUnlinked = mentioned
    .filter((id) => !draft.relatedEntityIds.includes(id))
    .map((id) => ({ id, label: recordLabels[id] ?? meta[id]?.displayName ?? id }));

  const readiness = useMemo(() => {
    const items = readinessItems(draft, record.blockers, bodyIssues);
    if (taken.has(draft.slug)) {
      items.push({
        key: 'slug-taken',
        text: 'Another story already uses this address.',
        target: { kind: 'section', section: 'address' },
      });
    }
    return items;
  }, [draft, record.blockers, bodyIssues, taken]);

  const openInspectorTab = useCallback(
    (tab: InspectorTab, sectionDomId?: string) => {
      setFocus(false);
      setActiveTab(tab);
      if (marginAsSheet) setSheetOpen(true);
      if (sectionDomId) {
        setTimeout(() => {
          document
            .getElementById(sectionDomId)
            ?.scrollIntoView({ block: 'start', behavior: motion() });
        }, 80);
      }
    },
    [marginAsSheet, setFocus],
  );

  function show(target: ShowTarget) {
    if (target.kind === 'section') {
      return openInspectorTab(SECTION_TO_TAB[target.section], `studio-section-${target.section}`);
    }
    if (target.kind === 'block') {
      setSheetOpen(false);
      if (showPreviewOnly) setPreviewOn(false);
      return;
    }
    setSheetOpen(false);
    if (showPreviewOnly) setPreviewOn(false);
    setTimeout(() => {
      const el = document.getElementById(target.id);
      el?.scrollIntoView({ block: 'center', behavior: motion() });
      el?.focus({ preventScroll: true });
    }, 80);
  }

  function addReference() {
    const usedIds = new Set(draft.references.map((ref) => ref.id));
    let n = draft.references.length + 1;
    while (usedIds.has(`source-${n}`)) n += 1;
    patch('references', [...draft.references, { id: `source-${n}`, label: '', url: '' }]);
    setFocusSource(draft.references.length);
    openInspectorTab('evidence', 'studio-section-sources');
  }

  function linkRecords(items: readonly { id: string; label: string }[]) {
    setRecordLabels((previous) => ({
      ...previous,
      ...Object.fromEntries(items.map((item) => [item.id, item.label])),
    }));
    const add = items.map((i) => i.id).filter((id) => !draft.relatedEntityIds.includes(id));
    if (add.length) patch('relatedEntityIds', [...draft.relatedEntityIds, ...add]);
  }

  useEffect(() => {
    const root = document.documentElement;
    if (focus) root.dataset.adminFocus = 'true';
    else delete root.dataset.adminFocus;
    return () => {
      delete root.dataset.adminFocus;
    };
  }, [focus]);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === '.') {
        event.preventDefault();
        setFocus(!focus);
      } else if (event.key === 'Escape' && focus && !event.defaultPrevented) {
        setFocus(false);
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [focus, setFocus]);

  const wordCount = draft.body
    .flatMap((block) =>
      block.type === 'paragraph' || block.type === 'pullquote'
        ? [block.text]
        : block.type === 'callout' || block.type === 'mediaText'
          ? [block.text]
          : block.type === 'list'
            ? block.items
            : [],
    )
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const saveState = !editable
    ? null
    : busy
      ? 'Saving…'
      : suspended
        ? 'Not saved'
        : dirty
          ? 'Unsaved changes'
          : revision
            ? 'Saved'
            : 'Nothing to save yet';

  const status = record.archivedAt ? 'Archived' : (STATUS_WORDS[record.status] ?? 'Draft');
  const isDrifted =
    Boolean(record.activePublicReleaseId) &&
    Boolean(record.publication) &&
    revision > (record.publication?.revision ?? 0);

  const margin = (
    <StudioMargin
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      draft={draft}
      patch={patch}
      record={record}
      revision={revision}
      editable={editable}
      busy={busy}
      dirty={dirty}
      canReview={canReview}
      canManage={canManage}
      profiles={profiles}
      otherStories={otherStories}
      availableTags={tagsCatalog}
      onTagCreated={(tag) => setTagsCatalog((prev) => [...prev, tag])}
      suggestions={suggestions}
      onDismissSuggestion={(tag) => setDismissed(new Set([...dismissed, tag.toLowerCase()]))}
      readiness={readiness}
      onShow={show}
      onSlugEdit={(value) => {
        setSlugTouched(true);
        patch('slug', value.toLowerCase().replace(/\s+/g, '-'));
      }}
      reason={reason}
      setReason={setReason}
      checks={checks}
      setChecks={setChecks}
      decide={decide}
      publish={publish}
      schedulePublish={schedulePublish}
      rollback={rollback}
      restore={restore}
      archiveReason={archiveReason}
      setArchiveReason={setArchiveReason}
      archiveConfirmed={archiveConfirmed}
      setArchiveConfirmed={setArchiveConfirmed}
      manageArchive={manageArchive}
      recordLabels={recordLabels}
      onLinkRecords={linkRecords}
      mentionedUnlinked={mentionedUnlinked}
      addReference={addReference}
      focusSource={focusSource}
      clearFocusSource={() => setFocusSource(null)}
      uploadCoverFile={uploadCover}
    />
  );

  const manuscript = (
    <div className="studio-manuscript" aria-label="Story composition">
      <ManuscriptFront
        draft={draft}
        patch={patch}
        editable={editable}
        busy={busy}
        profiles={profiles}
        credit={uploadCredit}
        rights={uploadRights}
        setCredit={setUploadCredit}
        setRights={setUploadRights}
        availableTags={tagsCatalog}
        onUploadCover={uploadCover}
        onProblem={setError}
      />
      <RichDocument
        storyId={draft.id}
        body={draft.body}
        onChange={(body) => patch('body', body)}
        editable={editable}
        references={draft.references}
        packets={packets}
        figures={figures}
        availableTags={tagsCatalog}
        recordMeta={meta}
        defaultCredit={uploadCredit}
        defaultRights={uploadRights as 'public_domain' | 'licensed' | 'fair_use'}
        onLinkEntity={(entityId, label) =>
          linkRecords([{ id: entityId, label: label ?? entityId }])
        }
        onEditBlock={() => openInspectorTab('evidence')}
        onInsertBlock={(type, index) => {
          const at = index === null ? draft.body.length : index;
          const next = [...draft.body];
          next.splice(at, 0, emptyBlockForType(type));
          patch('body', next);
        }}
        onError={(msg) => {
          setError(msg);
          setSuspended(true);
        }}
        onWarning={setMessage}
        onAddReference={addReference}
        onIssues={setBodyIssues}
        onShowIssues={() => openInspectorTab('story', 'studio-section-readiness')}
      />
      <p className="studio-wordcount">
        {wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'} · about{' '}
        {Math.max(1, Math.round(wordCount / 220))} min read · {draft.references.length}{' '}
        {draft.references.length === 1 ? 'source' : 'sources'} · {draft.relatedEntityIds.length}{' '}
        related {draft.relatedEntityIds.length === 1 ? 'record' : 'records'}
      </p>
    </div>
  );

  return (
    <div className="studio" data-focus={focus} data-split={showSplit}>
      <header className="studio-bar">
        <div className="studio-bar__start">
          <Link href="/admin/stories">Stories</Link>
          <AdminBadge tone={record.archivedAt ? 'danger' : isDrifted ? 'warning' : 'default'}>
            {status}
            {isDrifted ? ' · Ahead of live' : ''}
          </AdminBadge>
          {record.scheduledPublishAt && !record.archivedAt ? (
            <AdminBadge tone="accent">
              Scheduled {new Date(record.scheduledPublishAt).toLocaleDateString()}
            </AdminBadge>
          ) : null}
        </div>
        <div className="studio-bar__end">
          {saveState ? (
            <p
              className="studio-bar__save"
              role="status"
              aria-live="polite"
              title={
                suspended && error
                  ? error
                  : savedAt
                    ? `Saved ${relativeTime(savedAt, now)}`
                    : undefined
              }
            >
              {saveState}
            </p>
          ) : (
            <p className="studio-bar__save">Read only</p>
          )}
          {marginAsSheet && !focus ? (
            <AdminButton size="sm" variant="secondary" onClick={() => setSheetOpen(true)}>
              Inspector
            </AdminButton>
          ) : null}
          <AdminButton
            size="sm"
            variant="ghost"
            aria-pressed={focus}
            aria-label="Focus mode"
            aria-keyshortcuts="Control+. Meta+."
            title="Focus mode (Ctrl or Cmd and period)"
            onClick={() => setFocus(!focus)}
          >
            <FontAwesomeIcon
              icon={focus ? faDownLeftAndUpRightToCenter : faUpRightAndDownLeftFromCenter}
              aria-hidden="true"
            />
          </AdminButton>
          <AdminButton
            size="sm"
            variant={previewOn ? 'primary' : 'secondary'}
            aria-pressed={previewOn}
            onClick={() => setPreviewOn(!previewOn)}
          >
            {previewOn ? 'Hide Preview' : 'Live Preview'}
          </AdminButton>
          {editable ? (
            <AdminButton size="sm" variant="primary" onClick={() => openInspectorTab('publish')}>
              Publish…
            </AdminButton>
          ) : null}
        </div>
      </header>

      <div className="studio-notices">
        {record.archivedAt ? (
          <p role="status" className="studio-notice">
            Archived story. Restore it from Publish &amp; History to resume editing.
          </p>
        ) : null}
        {ready && !user ? (
          <p role="alert" className="ds-adm-alert ds-adm-alert--error">
            Your session ended.{' '}
            <Link href="/admin/login" target="_blank">
              Sign in again
            </Link>{' '}
            to continue. Your edits remain in this tab.
          </p>
        ) : null}
        {error ? (
          <div role="alert" className="ds-adm-alert ds-adm-alert--error">
            <span>{error} Your edits remain here.</span>
            {suspended ? (
              <div style={{ marginTop: 8 }}>
                <AdminButton size="sm" variant="secondary" href={`/admin/stories/${draft.id}`}>
                  Reload saved version
                </AdminButton>
              </div>
            ) : null}
          </div>
        ) : null}
        {message ? (
          <p role="status" className="studio-notice">
            {message}
          </p>
        ) : null}
        {recovery ? (
          <section className="studio-notice studio-recovery" aria-label="Recover edits">
            <h2>Recover your work</h2>
            <p>This tab has unsaved edits from an earlier session.</p>
            <div className="ds-adm-row">
              <AdminButton
                size="sm"
                variant="primary"
                onClick={() => {
                  try {
                    setDraft(JSON.parse(recovery));
                    setRecovery(null);
                  } catch {
                    setError('The recovery copy could not be read.');
                  }
                }}
              >
                Recover my edits
              </AdminButton>
              <AdminButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  setRecovery(null);
                  if (storageKey) sessionStorage.removeItem(storageKey);
                }}
              >
                Use saved version
              </AdminButton>
            </div>
          </section>
        ) : null}
      </div>

      <div className="studio-body" data-margin={!marginAsSheet && !focus}>
        {!showPreviewOnly && manuscript}
        {previewOn ? (
          <PreviewPane
            draft={draft}
            revision={revision}
            dirty={dirty}
            busy={busy}
            packets={packets}
            profiles={profiles}
            availableTags={tagsCatalog}
            recordMeta={meta}
          />
        ) : null}
        {!marginAsSheet && !focus ? <aside className="studio-aside">{margin}</aside> : null}
      </div>

      {marginAsSheet ? (
        <AdminDrawer
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          title="Studio inspector"
          width="440px"
        >
          {margin}
        </AdminDrawer>
      ) : null}
    </div>
  );
}

function motion(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}
