/**
 * Today — command center: editorial pulse, open triage decisions, release posture, and archive health.
 */
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminBadge, adminButtonClassName } from '@repo/ui/admin';
import { DeskTitleBar, Panel, StatGrid, StatTile } from '../../admin/design-system/ui';
import { readVerifiedAdminIdentity } from '../../admin/auth/supabase-server';
import { listContributors, listStories } from '../../admin/editorial/store';
import { getStoryLayoutTemplate } from '../../admin/editorial/studio/layouts';
import { LayoutWireframe } from '../../admin/editorial/studio/LayoutWireframe';
import { queryPostgres, readPostgresOrDegrade } from '../../admin/lib/canonical-postgres-client';
import { formatAgo } from '../../admin/lib/format-when';
import { formatWaitingDays } from '../../admin/queue/queue-format';
import {
  QUEUE_TYPE_LABELS,
  parseQueueQuery,
  toggleQueueFacetHref,
} from '../../admin/queue/queue-query';
import { queryQueueFacets, queryQueuePage } from '../../admin/queue/queue-store';
import './today.css';

export const dynamic = 'force-dynamic';

const STORY_STATUS: Readonly<Record<string, string>> = {
  draft: 'Draft',
  review: 'In review',
  published: 'Published',
};

const STORY_STATUS_TONE: Readonly<Record<string, 'default' | 'warning' | 'success'>> = {
  draft: 'default',
  review: 'warning',
  published: 'success',
};

const plural = (label: string, count: number) =>
  count === 1 ? label : label.endsWith('y') ? `${label.slice(0, -1)}ies` : `${label}s`;

type WorkspacePosture = {
  readonly activeReleaseId: string | null;
  readonly tagCount: number;
  readonly mediaCount: number;
  readonly unlinkedStories: number;
};

async function readWorkspacePosture(): Promise<WorkspacePosture> {
  const rows = await queryPostgres<{
    active_release_id: string | null;
    tag_count: number;
    media_count: number;
    untagged_stories: number;
  }>(
    `SELECT
      (SELECT release_id FROM published.active_release WHERE id = 'active') AS active_release_id,
      (SELECT count(*)::int FROM reference.tags WHERE archived_at IS NULL) AS tag_count,
      (SELECT count(*)::int FROM reference.media_assets WHERE archived_at IS NULL) AS media_count,
      (SELECT count(*)::int FROM reference.stories
        WHERE archived_at IS NULL AND COALESCE(array_length(tags, 1), 0) = 0) AS untagged_stories`,
  );
  const row = rows[0];
  return {
    activeReleaseId: row?.active_release_id ?? null,
    tagCount: row?.tag_count ?? 0,
    mediaCount: row?.media_count ?? 0,
    unlinkedStories: row?.untagged_stories ?? 0,
  };
}

export default async function AdminHomePage() {
  const identity = await readVerifiedAdminIdentity();
  if (!identity) redirect('/admin/login');

  const query = parseQueueQuery({ size: '8' });
  const [storiesOutcome, pageOutcome, facetsOutcome, postureOutcome, contributorsOutcome] =
    await Promise.all([
      readPostgresOrDegrade(() => listStories(), 'recent stories'),
      readPostgresOrDegrade(() => queryQueuePage(query, identity.uid), 'queue items'),
      readPostgresOrDegrade(() => queryQueueFacets(query, identity.uid), 'queue facets'),
      readPostgresOrDegrade(() => readWorkspacePosture(), 'workspace posture'),
      readPostgresOrDegrade(() => listContributors(identity.uid), 'contributors'),
    ]);

  const activeStories =
    storiesOutcome.status === 'ok'
      ? storiesOutcome.value.filter((story) => story.status !== 'archived')
      : [];
  const stories = activeStories.slice(0, 6);
  const draftOrReviewCount = activeStories.filter(
    (story) => story.status === 'draft' || story.status === 'review',
  ).length;

  const rows = pageOutcome.status === 'ok' ? pageOutcome.value.rows : [];
  const total = pageOutcome.status === 'ok' ? pageOutcome.value.total : 0;
  const typeCounts = (facetsOutcome.status === 'ok' ? facetsOutcome.value.type : []).filter(
    (bucket) => bucket.count > 0,
  );
  const posture =
    postureOutcome.status === 'ok'
      ? postureOutcome.value
      : { activeReleaseId: null, tagCount: 0, mediaCount: 0, unlinkedStories: 0 };
  const contributors = contributorsOutcome.status === 'ok' ? contributorsOutcome.value : [];
  const myProfile = contributors.find((profile) => profile.linkedToMe);

  const degraded = [storiesOutcome, pageOutcome, facetsOutcome, postureOutcome].find(
    (outcome) => outcome.status === 'degraded',
  );
  const now = new Date();

  return (
    <main className="ds-container ds-page" id="main">
      <DeskTitleBar
        eyebrow="Workspace"
        title="Today"
        description="Continue active writing, clear waiting decisions, and monitor release and taxonomy posture."
        actions={
          <>
            <Link className={adminButtonClassName('secondary', 'sm')} href="/admin/quick-add">
              Quick add URL
            </Link>
            <Link className={adminButtonClassName('primary', 'sm')} href="/admin/stories/new">
              New story
            </Link>
          </>
        }
      />

      {degraded && degraded.status === 'degraded' ? (
        <p className="story-review__alert" role="alert">
          The operational database did not answer, so part of this page is empty. Reload to retry.{' '}
          <span className="ds-mono">{degraded.reason}</span>
        </p>
      ) : null}

      <StatGrid label="Workspace posture">
        <StatTile
          label="Waiting triage"
          value={total.toLocaleString()}
          hint={total === 0 ? 'All queues clear' : 'Oldest items shown below'}
          href="/admin/queue"
          tone={total > 0 ? 'attention' : 'default'}
        />
        <StatTile
          label="Active stories"
          value={activeStories.length.toLocaleString()}
          hint={
            draftOrReviewCount > 0
              ? `${draftOrReviewCount} in draft or review`
              : 'All active stories published'
          }
          href="/admin/stories"
        />
        <StatTile
          label="Canonical tags"
          value={posture.tagCount.toLocaleString()}
          hint={
            posture.unlinkedStories > 0
              ? `${posture.unlinkedStories} untagged ${plural('story', posture.unlinkedStories)}`
              : 'All active stories tagged'
          }
          href="/admin/tags"
        />
        <StatTile
          label="Live release"
          value={posture.activeReleaseId ? 'Active' : 'Unset'}
          hint={posture.activeReleaseId ?? 'No active public release'}
          href="/admin/releases"
          tone={posture.activeReleaseId ? 'default' : 'muted'}
        />
      </StatGrid>

      <div className="today">
        <Panel
          title="Continue writing"
          description="Most recently updated stories and articles."
          flush
          actions={
            <Link className={adminButtonClassName('ghost', 'sm')} href="/admin/stories">
              All stories
            </Link>
          }
        >
          {stories.length === 0 ? (
            <p className="today__empty">
              No stories yet. <Link href="/admin/stories/new">Start one</Link> and it will wait here
              for you.
            </p>
          ) : (
            <ul className="today__list">
              {stories.map((story) => {
                const tpl = getStoryLayoutTemplate(story.layout);
                return (
                  <li className="today__row today__row--story" key={story.id}>
                    <span className="today__thumb" aria-hidden="true">
                      {story.hero_image_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element -- admin preview thumbnail */
                        <img src={story.hero_image_url} alt="" loading="lazy" />
                      ) : (
                        <LayoutWireframe layout={tpl.id} compact />
                      )}
                    </span>
                    <div className="today__title-group">
                      <Link className="today__link" href={`/admin/stories/${story.slug}`}>
                        {story.title || 'Untitled story'}
                      </Link>
                      <div className="today__badges">
                        <AdminBadge tone={STORY_STATUS_TONE[story.status] ?? 'default'}>
                          {STORY_STATUS[story.status] ?? story.status.replaceAll('_', ' ')}
                        </AdminBadge>
                        <AdminBadge tone="muted">{tpl.label}</AdminBadge>
                        <span className="today__rev">rev {story.revision}</span>
                      </div>
                    </div>
                    <p className="today__meta">{formatAgo(story.row_updated_at, now)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel
          title="Waiting on a decision"
          description="Oldest open items across submissions, cases, packets, and requests."
          flush
        >
          {rows.length === 0 ? (
            <p className="today__empty">
              Nothing is waiting. New submissions and research cases land here oldest first.
            </p>
          ) : (
            <ul className="today__list">
              {rows.map((row) => (
                <li className="today__row" key={`${row.type}:${row.id}`}>
                  <Link className="today__link" href={row.href}>
                    {row.title}
                  </Link>
                  <p className="today__meta">{formatWaitingDays(row.waitingSince, now)}</p>
                  <p className="today__sub">{QUEUE_TYPE_LABELS[row.type]}</p>
                </li>
              ))}
            </ul>
          )}
          {typeCounts.length > 0 ? (
            <p className="today__foot">
              {typeCounts.map((bucket) => (
                <Link
                  key={bucket.value}
                  href={toggleQueueFacetHref('/admin/queue', {}, 'types', bucket.value as never)}
                >
                  {bucket.count.toLocaleString()}{' '}
                  {plural(
                    QUEUE_TYPE_LABELS[
                      bucket.value as keyof typeof QUEUE_TYPE_LABELS
                    ]?.toLowerCase() ?? bucket.value,
                    bucket.count,
                  )}
                </Link>
              ))}
              <Link className="today__foot-open" href="/admin/queue">
                Open full queue{total > rows.length ? ` (${total.toLocaleString()})` : ''}
              </Link>
            </p>
          ) : null}
        </Panel>
      </div>

      <section className="today__shortcuts" aria-label="Workspace shortcuts">
        <Link className="today__shortcut" href="/admin/stories/contributors">
          <span className="today__shortcut-eyebrow">Author profile</span>
          <strong>{myProfile ? myProfile.name : 'Link your author profile'}</strong>
          <span>
            {myProfile
              ? myProfile.displayTitle || `${myProfile.credited} credited stories`
              : `${contributors.length} contributor profiles configured`}
          </span>
        </Link>
        <Link className="today__shortcut" href="/admin/media">
          <span className="today__shortcut-eyebrow">Media library</span>
          <strong>{posture.mediaCount.toLocaleString()} reusable assets</strong>
          <span>Images and audio with verified rights and credits</span>
        </Link>
        <Link className="today__shortcut" href="/admin/tags">
          <span className="today__shortcut-eyebrow">Taxonomy</span>
          <strong>{posture.tagCount.toLocaleString()} canonical tags</strong>
          <span>Shared filing labels across stories, entities, and assets</span>
        </Link>
        <Link className="today__shortcut" href="/admin/footprint">
          <span className="today__shortcut-eyebrow">Coverage</span>
          <strong>Archive footprint</strong>
          <span>Inspect geographic gaps across all states</span>
        </Link>
      </section>
    </main>
  );
}
