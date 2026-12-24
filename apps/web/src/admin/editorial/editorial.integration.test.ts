import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { getPostgresPool, __resetPostgresPoolForTests } from '../lib/canonical-postgres-client';
import {
  saveStory,
  readStory,
  reviewStory,
  restoreStory,
  scheduleStoryPublication,
  EditorialConflict,
  saveContributor,
  listContributors,
} from './store';
import { listTags, mergeTags, saveTag, setAssetTags } from './tags-store';
import { publishStory, rollbackStory } from './publish';
import { seedActiveRelease } from './release-fixture';
import { archiveStory, unarchiveStory } from './story-management';
import { createPreviewToken, readStoryPreviewByToken, revokePreviewToken } from './preview-tokens';
import type { StoryDraft } from '@repo/schemas';
const connection = process.env.BLACKSTORY_TEST_DATABASE_URL;
test(
  'durable drafts, credits, stale edits, review invalidation and signed story release',
  { skip: !connection },
  async () => {
    const pool = getPostgresPool(),
      uid = randomUUID(),
      id = `test_editorial_${randomUUID()}`;
    const actor = { uid, email: 'editorial-test@example.test', role: 'admin' as const };
    try {
      await pool.query(
        'INSERT INTO auth.users(id,raw_app_meta_data) VALUES($1,\'{"app_role":"admin"}\')',
        [uid],
      );
      await saveContributor(
        actor,
        {
          id: 'gerald-dagher',
          name: 'Gerald Dagher',
          kind: 'person',
          biography: '',
          linkToMe: true,
        },
        'Verify contributor binding',
      );
      const draft: StoryDraft = {
        id,
        slug: `test-${randomUUID()}`,
        title: 'Editorial acceptance fixture',
        summary: 'A controlled editorial acceptance fixture.',
        format: 'entry',
        publishedAt: '2026-10-14',
        eraLabel: 'Acceptance test',
        placeLabel: 'Isolated environment',
        body: [
          {
            type: 'paragraph',
            text: 'This controlled fixture checks story persistence. [ref:loc]',
          },
        ],
        references: [{ id: 'loc', label: 'Library of Congress', url: 'https://www.loc.gov/' }],
        tags: [],
        relatedEntityIds: [],
        contributors: [
          {
            id: 'gerald-dagher',
            name: 'Untrusted posted name',
            kind: 'editorial',
            roles: ['author'],
          },
          { id: 'neo', name: 'Neo', kind: 'editorial', roles: ['editor'] },
        ],
      };
      const saved = await saveStory(actor, draft, 0, 'Create test draft');
      assert.equal(saved.revision, 1);
      const firstInsert = { ...draft, id: `race_${randomUUID()}`, slug: `race-${randomUUID()}` };
      const competing = await Promise.allSettled([
        saveStory(actor, firstInsert, 0, 'First concurrent create'),
        saveStory(actor, { ...firstInsert, title: 'Competing create' }, 0, 'Competing create'),
      ]);
      assert.equal(competing.filter((result) => result.status === 'fulfilled').length, 1);
      assert.equal(
        competing.filter(
          (result) => result.status === 'rejected' && result.reason instanceof EditorialConflict,
        ).length,
        1,
      );
      await assert.rejects(
        saveStory(actor, { ...draft, slug: 'new' }, 1, 'Reserved URL'),
        /reserved/,
      );

      const reopened = (await readStory(id))!;
      assert.equal(reopened.draft.contributors[0]!.name, 'Gerald Dagher');
      assert.equal(reopened.draft.contributors[0]!.kind, 'person');
      await assert.rejects(
        saveStory({ ...actor, role: 'security' }, draft, 1, 'Unauthorized draft'),
        /does not have/,
      );
      await assert.rejects(
        saveStory(actor, { ...draft, title: 'Concurrent edit' }, 0, 'Stale edit'),
        EditorialConflict,
      );
      await reviewStory(actor, id, 1, 'approved', 'Evidence, rights and prose checked', {
        facts: true,
        rights: true,
        prose: true,
      });
      const changed = await saveStory(
        actor,
        { ...reopened.draft, title: 'Updated acceptance fixture' },
        1,
        'Edit after approval',
      );
      assert.equal(changed.revision, 2);
      assert.equal((await readStory(id))!.review, null);
      await assert.rejects(publishStory(actor, id, 2, 'Reject stale approval'), /needs approval/);
      await restoreStory(actor, id, 1, 2, 'Recover revision');
      assert.equal((await readStory(id))!.revision, 3);
      await reviewStory(actor, id, 3, 'approved', 'Review restored fixture', {
        facts: true,
        rights: true,
        prose: true,
      });
      const { projection, mobileStore } = await seedActiveRelease(pool);
      const result = await publishStory(actor, id, 3, 'Publish controlled test fixture');
      const row = await pool.query(
        'SELECT payload FROM published.release_stories WHERE release_id=$1 AND story_id=$2',
        [result.releaseId, id],
      );
      assert.equal(row.rows[0].payload.title, draft.title);
      assert.equal(row.rows[0].payload.contributors.length, 2);
      const manifest = await pool.query(
        'SELECT signed_manifest FROM publication.releases WHERE id=$1',
        [result.releaseId],
      );
      assert.ok(
        manifest.rows[0].signed_manifest.manifest.aggregateArtifacts.some((a: { path: string }) =>
          a.path.endsWith('/stories.json'),
        ),
      );

      const version = await saveStory(
        actor,
        { ...reopened.draft, title: 'Corrected acceptance fixture' },
        3,
        'Correct the fixture',
      );
      await reviewStory(actor, id, version.revision, 'approved', 'Review correction', {
        facts: true,
        rights: true,
        prose: true,
      });
      const trusted = process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256;
      process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256 = 'invalid';
      await assert.rejects(
        publishStory(actor, id, version.revision, 'Fail closed on signing identity'),
        /signing identity/,
      );
      process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256 = trusted;
      assert.equal(
        (await pool.query("SELECT release_id FROM published.active_release WHERE id='active'"))
          .rows[0].release_id,
        result.releaseId,
      );
      const correction = await publishStory(actor, id, version.revision, 'Publish correction');
      const rollback = await rollbackStory(
        actor,
        id,
        correction.releaseId,
        'Restore preceding story',
      );
      assert.equal(
        (
          await pool.query(
            'SELECT payload FROM published.release_stories WHERE release_id=$1 AND story_id=$2',
            [rollback.releaseId, id],
          )
        ).rows[0].payload.title,
        draft.title,
      );
      await assert.rejects(
        rollbackStory(actor, id, correction.releaseId, 'Stale rollback'),
        EditorialConflict,
      );
      // Existing canonical rows are editable even when created outside the admin editor.
      const legacyId = `legacy_${randomUUID()}`;
      await pool.query(
        `INSERT INTO reference.stories(id,slug,title,summary,era_label,place_label,published_at,body,"references")
        VALUES($1,$2,'Existing story','Existing summary','Test period','Test place','2026-10-14','[]','[]')`,
        [legacyId, `legacy-${randomUUID()}`],
      );
      const legacy = (await readStory(legacyId))!;
      assert.equal(legacy.revision, 1);
      assert.deepEqual(legacy.draft.contributors, []);
      await saveStory(
        actor,
        { ...legacy.draft, title: 'Edited existing story' },
        1,
        'Edit existing canonical story',
      );
      await archiveStory(actor, legacyId, 2, null, false, 'Archive private existing story');
      assert.equal((await readStory(legacyId))!.status, 'archived');
      await assert.rejects(
        saveStory(actor, legacy.draft, 3, 'Prevent editing archived record'),
        /Restore this archived/,
      );
      await unarchiveStory(actor, legacyId, 3, 'Return existing story to drafts');
      assert.equal((await readStory(legacyId))!.status, 'draft');
      assert.equal((await readStory(legacyId))!.revision, 4);
      await assert.rejects(
        archiveStory(
          { ...actor, role: 'security' },
          legacyId,
          4,
          null,
          false,
          'Unauthorized archive',
        ),
        /does not have/,
      );

      const current = (await readStory(id))!;
      await assert.rejects(
        archiveStory(
          { ...actor, role: 'research' },
          id,
          current.revision,
          rollback.releaseId,
          true,
          'Unauthorized public removal',
        ),
        /does not have/,
      );
      await assert.rejects(
        archiveStory(actor, id, current.revision, rollback.releaseId, false, 'No confirmation'),
        /Confirm removal/,
      );
      await assert.rejects(
        archiveStory(actor, id, current.revision, null, true, 'Stale public state'),
        EditorialConflict,
      );
      const trustedArchive = process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256;
      process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256 = 'invalid';
      await assert.rejects(
        archiveStory(
          actor,
          id,
          current.revision,
          rollback.releaseId,
          true,
          'Failed archive signing',
        ),
        /signing identity/,
      );
      process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256 = trustedArchive;
      assert.equal((await readStory(id))!.archivedAt, null);
      assert.equal((await readStory(id))!.activePublicReleaseId, rollback.releaseId);
      const archived = await archiveStory(
        actor,
        id,
        current.revision,
        rollback.releaseId,
        true,
        'Remove controlled public fixture',
      );
      assert.equal((await readStory(id))!.status, 'archived');
      assert.equal((await readStory(id))!.activePublicReleaseId, null);
      assert.equal(
        (
          await pool.query(
            'SELECT 1 FROM published.release_stories WHERE release_id=$1 AND story_id=$2',
            [archived.releaseId, id],
          )
        ).rowCount,
        0,
      );
      assert.equal(
        (
          await pool.query(
            'SELECT 1 FROM published.release_entities WHERE release_id=$1 AND entity_id=$2',
            [archived.releaseId, projection.id],
          )
        ).rowCount,
        1,
      );
      assert.equal((await mobileStore.getPointer())!.activeReleaseId, archived.releaseId);
      await assert.rejects(
        reviewStory(actor, id, current.revision + 1, 'approved', 'Archived approval', {
          facts: true,
          rights: true,
          prose: true,
        }),
        /Restore this archived/,
      );
      await assert.rejects(
        pool.query("UPDATE reference.stories SET status='published' WHERE id=$1", [id]),
        /stories_archived_draft/,
      );
      await unarchiveStory(actor, id, current.revision + 1, 'Restore archived fixture');
      assert.equal((await readStory(id))!.review, null);
      assert.equal((await readStory(id))!.status, 'draft');
      assert.equal(
        (
          await pool.query(
            'SELECT 1 FROM published.release_stories WHERE release_id=$1 AND story_id=$2',
            [rollback.releaseId, id],
          )
        ).rowCount,
        1,
      );
      await assert.rejects(
        pool.query('DELETE FROM reference.story_revisions WHERE story_id=$1', [id]),
        /append only/,
      );
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SET LOCAL ROLE anon');
        await assert.rejects(
          client.query('SELECT * FROM reference.story_revisions'),
          /permission denied/,
        );
        await client.query('ROLLBACK');
      } finally {
        client.release();
      }
    } finally {
      await __resetPostgresPoolForTests();
    }
  },
);

test(
  'entity proposals preserve evidence, deny researcher approval and reject stale canonical snapshots',
  { skip: !connection },
  async () => {
    const { readEntityEditorial, proposeEntityEditorial, applyEntityEditorial } =
      await import('./entities');
    const pool = getPostgresPool(),
      uid = randomUUID(),
      id = `entity_editorial_${randomUUID()}`;
    const actor = { uid, email: 'local-editorial@example.test', role: 'admin' as const };
    try {
      await pool.query(
        'INSERT INTO auth.users(id,raw_app_meta_data) VALUES($1,\'{"app_role":"admin"}\')',
        [uid],
      );
      await pool.query(
        "INSERT INTO canonical.entities(id,kind,display_name) VALUES($1,'person','Controlled proposal record')",
        [id],
      );
      const initial = (await readEntityEditorial(id))!;
      const proposal = {
        entityId: id,
        beforeHash: initial.beforeHash,
        summary: 'Controlled summary with reviewed evidence.',
        historicalContext: 'Controlled context for an isolated test.',
        evidence: [
          {
            url: 'https://www.loc.gov/',
            title: 'Controlled evidence fixture',
            excerpt: 'This excerpt is a test fixture only.',
          },
        ],
        relationships: [
          {
            targetId: 'ent_editorial_released_fixture',
            predicate: 'related_to',
            statement: 'Controlled relationship statement.',
            evidenceIndex: 0,
          },
        ],
      };
      const saved = await proposeEntityEditorial(actor, proposal, 'Propose test prose');
      for (const dbRole of ['anon', 'authenticated']) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(`SET LOCAL ROLE ${dbRole}`);
          try {
            const visible = await client.query(
              'SELECT id FROM submissions.intake_items WHERE id=$1',
              [saved.id],
            );
            assert.equal(visible.rows.length, 0, `${dbRole} must not read private proposals`);
            const changed = await client.query(
              "UPDATE submissions.intake_items SET status='rejected' WHERE id=$1 RETURNING id",
              [saved.id],
            );
            assert.equal(changed.rows.length, 0, `${dbRole} must not update private proposals`);
          } catch (error) {
            // A role with no schema/table privilege is also denied, before RLS is evaluated.
            assert.match(String(error), /permission denied/);
          }
          await client.query('ROLLBACK');
          await client.query('BEGIN');
          await client.query(`SET LOCAL ROLE ${dbRole}`);
          await assert.rejects(
            client.query('SELECT * FROM reference.stories'),
            /permission denied/,
          );
          await client.query('ROLLBACK');
          await client.query('BEGIN');
          await client.query(`SET LOCAL ROLE ${dbRole}`);
          await assert.rejects(
            client.query(
              "INSERT INTO submissions.intake_items(id,kind,payload,created_by) VALUES($1,'entity_editorial',$2::jsonb,'00000000-0000-4000-8000-000000000001')",
              [randomUUID(), JSON.stringify({ proposal })],
            ),
            /policy|permission denied/,
          );
          await client.query('ROLLBACK');
        } finally {
          await client.query('ROLLBACK');
          client.release();
        }
      }
      await assert.rejects(
        pool.query("UPDATE submissions.intake_items SET payload='{}'::jsonb WHERE id=$1", [
          saved.id,
        ]),
        /immutable/,
      );
      await assert.rejects(
        pool.query('DELETE FROM submissions.intake_items WHERE id=$1', [saved.id]),
        /review history/,
      );
      assert.equal(
        (
          await applyEntityEditorial(
            { ...actor, role: 'research' },
            saved.id,
            'Attempt unauthorized review',
          )
        ).status,
        'forbidden',
      );
      await pool.query('UPDATE canonical.entities SET display_name=$2 WHERE id=$1', [
        id,
        'A changed identity',
      ]);
      assert.equal(
        (await applyEntityEditorial(actor, saved.id, 'Reject stale proposal')).status,
        'failed',
      );
      const current = (await readEntityEditorial(id))!;
      const updated = await proposeEntityEditorial(
        actor,
        { ...proposal, beforeHash: current.beforeHash },
        'Propose against current record',
      );
      assert.equal(
        (await applyEntityEditorial(actor, updated.id, 'Evidence and relationship reviewed'))
          .status,
        'ok',
      );
      const applied = (await readEntityEditorial(id))!;
      assert.equal(applied.summary, proposal.summary);
      assert.equal(applied.relationships.length, 1);
      assert.equal(
        (
          await pool.query(
            'SELECT count(*)::int AS n FROM canonical.entity_relationship_evidence e JOIN canonical.entity_relationships r ON r.id=e.relationship_id WHERE r.from_entity_id=$1',
            [id],
          )
        ).rows[0].n,
        1,
      );
    } finally {
      await __resetPostgresPoolForTests();
    }
  },
);

test(
  'image bytes and rights persist privately and publish from the approved revision',
  { skip: !connection },
  async () => {
    const { uploadEditorialMedia, readEditorialMedia } = await import('./media');
    const pool = getPostgresPool(),
      uid = randomUUID(),
      id = `media_editorial_${randomUUID()}`,
      actor = { uid, email: 'media-test@example.test', role: 'admin' as const };
    try {
      await pool.query(
        'INSERT INTO auth.users(id,raw_app_meta_data) VALUES($1,\'{"app_role":"admin"}\')',
        [uid],
      );
      const draft: StoryDraft = {
        id,
        slug: `media-${randomUUID()}`,
        title: 'Controlled media fixture',
        summary: 'Controlled media acceptance test.',
        format: 'entry',
        publishedAt: '2026-10-14',
        eraLabel: 'Test',
        placeLabel: 'Isolated environment',
        body: [{ type: 'paragraph', text: 'Controlled media fixture. [ref:source]' }],
        references: [{ id: 'source', label: 'Library of Congress', url: 'https://www.loc.gov/' }],
        relatedEntityIds: [],
        tags: [],
        contributors: [
          { id: 'gerald-dagher', name: 'Gerald Dagher', kind: 'person', roles: ['author'] },
        ],
      };
      await saveStory(actor, draft, 0, 'Create media test');
      const bytes = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
        'base64',
      );
      const uploaded = await uploadEditorialMedia(
        actor,
        id,
        new File([bytes], 'fixture.png', { type: 'image/png' }),
        'Controlled test image',
        'public_domain',
      );
      const mediaId = new URL(uploaded.url).pathname.split('/').at(-1)!;
      assert.deepEqual(Buffer.from((await readEditorialMedia(mediaId))!.bytes), bytes);
      const metadata = (
        await pool.query('SELECT object_path FROM reference.editorial_media WHERE id=$1', [mediaId])
      ).rows[0];
      const unauthed = await fetch(
        `${process.env.SUPABASE_URL}/storage/v1/object/public/editorial-media/${metadata.object_path}`,
      );
      assert.equal(unauthed.ok, false);
      const image = {
        ...uploaded,
        rightsStatus: 'public_domain' as const,
        alt: 'Controlled one-pixel image fixture',
      };
      const next = await saveStory(
        actor,
        { ...draft, heroImage: image, body: [...draft.body, { type: 'image', image }] },
        1,
        'Attach image and rights',
      );
      await reviewStory(
        actor,
        id,
        next.revision,
        'approved',
        'Rights, evidence and prose reviewed',
        { facts: true, rights: true, prose: true },
      );
      const result = await publishStory(actor, id, next.revision, 'Publish media fixture');
      const doc = (
        await pool.query(
          'SELECT payload FROM published.release_stories WHERE release_id=$1 AND story_id=$2',
          [result.releaseId, id],
        )
      ).rows[0].payload;
      assert.equal(doc.heroImage.credit, 'Controlled test image');
      assert.equal(doc.heroImage.url.includes('/public/public-media/'), true);
      assert.deepEqual(Buffer.from(await (await fetch(doc.heroImage.url)).arrayBuffer()), bytes);
    } finally {
      await __resetPostgresPoolForTests();
    }
  },
);

test(
  'phase 1 taxonomy, rich contributor profiles, layouts, scheduling and release projections',
  { skip: !connection },
  async () => {
    const pool = getPostgresPool(),
      uid = randomUUID(),
      storyId = `phase1_story_${randomUUID()}`,
      entityId = `phase1_ent_${randomUUID()}`;
    const actor = { uid, email: 'phase1-test@example.test', role: 'admin' as const };
    try {
      await pool.query(
        'INSERT INTO auth.users(id,raw_app_meta_data) VALUES($1,\'{"app_role":"admin"}\')',
        [uid],
      );
      await pool.query(
        "INSERT INTO canonical.entities(id,kind,display_name) VALUES($1,'place','Phase 1 Tagged Place')",
        [entityId],
      );

      // 1. Canonical tags + alias resolution + cross-asset merge
      const primaryTag = await saveTag(
        actor,
        {
          slug: `great-migration-${uid.slice(0, 8)}`,
          label: 'Great Migration',
          description: 'Movement of Black families north and west.',
          category: 'movement',
          aliases: ['The Great Migration'],
          featured: true,
        },
        'Create canonical movement tag',
      );
      const duplicateTag = await saveTag(
        actor,
        {
          slug: `migration-north-${uid.slice(0, 8)}`,
          label: 'Northern Migration',
          description: '',
          category: 'subject',
          aliases: [],
          featured: false,
        },
        'Create duplicate tag for merge test',
      );
      await setAssetTags(actor, 'entity', entityId, [duplicateTag.id], 'Tag entity with duplicate');

      // 2. Rich contributor profile with expertise tags
      await saveContributor(
        actor,
        {
          id: 'gerald-dagher',
          name: 'Gerald Dagher',
          kind: 'person',
          displayTitle: 'Founder & Editor',
          shortBio: 'Founder of BlackStory.',
          biography: 'Expanded biography for Phase 1.',
          location: 'Atlanta, GA',
          links: [{ label: 'Site', url: 'https://blackstory.org' }],
          isPublic: true,
          expertiseTagIds: [duplicateTag.id],
          linkToMe: true,
        },
        'Update Gerald profile with rich metadata',
      );

      // 3. Multi-layout story using alias tag ("The Great Migration" resolves to canonical "Great Migration")
      const draft: StoryDraft = {
        id: storyId,
        slug: `phase1-${uid.slice(0, 8)}`,
        title: 'Phase 1 Visual Essay',
        summary: 'Verifies layouts, scheduling, canonical tags and rich contributors.',
        format: 'chapter',
        layout: 'visual_essay',
        layoutConfig: { coverPosture: 'split', showToc: false },
        publishedAt: '2026-12-17',
        eraLabel: '1916–1970',
        placeLabel: 'Chicago, Illinois',
        body: [
          {
            type: 'callout',
            tone: 'context',
            title: 'Editorial note',
            text: 'Backed by archival records. [ref:loc]',
          },
        ],
        references: [{ id: 'loc', label: 'Library of Congress', url: 'https://www.loc.gov/' }],
        tags: ['The Great Migration', 'Northern Migration'],
        relatedEntityIds: [],
        contributors: [
          { id: 'gerald-dagher', name: 'Gerald Dagher', kind: 'person', roles: ['author'] },
          { id: 'neo', name: 'Neo', kind: 'editorial', roles: ['researcher', 'fact_checker'] },
        ],
      };

      const saved = await saveStory(actor, draft, 0, 'Create phase 1 visual essay');
      assert.equal(saved.revision, 1);

      const loaded = (await readStory(storyId))!;
      assert.equal(loaded.draft.layout, 'visual_essay');
      assert.equal(loaded.draft.layoutConfig?.coverPosture, 'split');
      // Alias resolved to canonical label
      assert.deepEqual(loaded.draft.tags, ['Great Migration', 'Northern Migration']);

      // Merge duplicateTag -> primaryTag and verify joins + denormalized story tags update atomically
      await mergeTags(actor, duplicateTag.id, primaryTag.id, 'Consolidate migration tags');
      const allTags = await listTags();
      const survivor = allTags.find((t) => t.id === primaryTag.id)!;
      assert.ok(survivor.aliases.includes('Northern Migration'));
      assert.equal(survivor.usage.entities >= 1, true);
      assert.equal(survivor.usage.stories >= 1, true);
      assert.equal(survivor.usage.contributors >= 1, true);

      const contributors = await listContributors(uid);
      const gerald = contributors.find((c) => c.id === 'gerald-dagher')!;
      assert.equal(gerald.displayTitle, 'Founder & Editor');
      assert.equal(gerald.linkedToMe, true);
      assert.ok(gerald.expertiseTagIds.includes(primaryTag.id));

      // 4. Approve and schedule publication — scheduling must NOT bump revision or clear approval
      const afterMerge = (await readStory(storyId))!;
      await reviewStory(actor, storyId, afterMerge.revision, 'approved', 'Ready for release', {
        facts: true,
        rights: true,
        prose: true,
      });
      const scheduledAt = '2027-01-15T14:00:00.000Z';
      await scheduleStoryPublication(
        actor,
        storyId,
        afterMerge.revision,
        scheduledAt,
        'Schedule release window',
      );
      const scheduled = (await readStory(storyId))!;
      assert.equal(scheduled.revision, afterMerge.revision);
      assert.equal(scheduled.review?.decision, 'approved');
      assert.ok(scheduled.scheduledPublishAt);

      // 5. Publish story and verify release_contributors, release_tags, release_tag_assignments
      await seedActiveRelease(pool);
      const published = await publishStory(
        actor,
        storyId,
        scheduled.revision,
        'Publish phase 1 story',
      );

      const relContributors = await pool.query(
        'SELECT payload FROM published.release_contributors WHERE release_id=$1 AND contributor_id=$2',
        [published.releaseId, 'gerald-dagher'],
      );
      assert.equal(relContributors.rows[0].payload.displayTitle, 'Founder & Editor');
      assert.equal(relContributors.rows[0].payload.shortBio, 'Founder of BlackStory.');

      const relTags = await pool.query(
        'SELECT payload FROM published.release_tags WHERE release_id=$1 AND tag_id=$2::uuid',
        [published.releaseId, primaryTag.id],
      );
      assert.equal(relTags.rows[0].payload.label, 'Great Migration');

      const relAssignments = await pool.query(
        `SELECT asset_type, asset_id FROM published.release_tag_assignments
         WHERE release_id=$1 AND tag_id=$2::uuid AND asset_type='story' AND asset_id=$3`,
        [published.releaseId, primaryTag.id, storyId],
      );
      assert.equal(relAssignments.rows.length, 1);
    } finally {
      await __resetPostgresPoolForTests();
    }
  },
);

test(
  'private story preview tokens resolve when valid and return null when unknown, revoked, or expired',
  { skip: !connection },
  async () => {
    const pool = getPostgresPool();
    const uid = randomUUID();
    const storyId = `test_preview_${randomUUID()}`;
    const slug = `preview-behavioral-${randomUUID()}`;
    const actor = { uid, email: 'preview-test@example.test', role: 'admin' as const };
    try {
      await pool.query(
        'INSERT INTO auth.users(id,raw_app_meta_data) VALUES($1,\'{"app_role":"admin"}\')',
        [uid],
      );
      const draft: StoryDraft = {
        id: storyId,
        slug,
        title: 'Fake preview behavioral fixture',
        summary: 'Fake draft used to verify preview token lookup semantics.',
        format: 'entry',
        publishedAt: '2026-12-21',
        eraLabel: 'Test era',
        placeLabel: 'Isolated test DB',
        body: [{ type: 'paragraph', text: 'Unpublished fake body paragraph.' }],
        references: [],
        tags: [],
        relatedEntityIds: [],
        contributors: [],
      };
      const saved = await saveStory(actor, draft, 0, 'Create fake preview draft');

      // 1. Valid fake token resolves the saved revision.
      const created = await createPreviewToken(actor, storyId, saved.revision, {
        label: 'valid-fake',
        ttlHours: 24,
      });
      const validHit = await readStoryPreviewByToken(created.token);
      assert.ok(validHit !== null);
      assert.equal(validHit.storyId, storyId);
      assert.equal(validHit.slug, slug);
      assert.equal(validHit.revision, saved.revision);
      assert.equal(validHit.draft.title, draft.title);

      // 2. Unknown fake token returns null.
      assert.equal(await readStoryPreviewByToken(`unknown-fake-${randomUUID()}`), null);

      // 3. Revoked-after-valid immediately stops resolving.
      const revoked = await revokePreviewToken(actor, storyId, created.summary.id);
      assert.equal(revoked.revoked, true);
      assert.equal(await readStoryPreviewByToken(created.token), null);

      // 4. Expired fake token returns null.
      const expiring = await createPreviewToken(actor, storyId, saved.revision, {
        label: 'expired-fake',
        ttlHours: 1,
      });
      assert.ok((await readStoryPreviewByToken(expiring.token)) !== null);
      await pool.query(
        `UPDATE reference.story_preview_tokens
         SET expires_at = now() - interval '1 minute'
         WHERE id = $1::uuid`,
        [expiring.summary.id],
      );
      assert.equal(await readStoryPreviewByToken(expiring.token), null);
    } finally {
      await __resetPostgresPoolForTests();
    }
  },
);
