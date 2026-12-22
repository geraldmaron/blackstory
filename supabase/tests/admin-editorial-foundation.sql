-- Run through the local migration owner's psql connection; every change rolls back.
BEGIN;

-- Seed controlled fixtures for RLS, active-release scoping, and story scheduling trigger checks.
INSERT INTO auth.users (id, raw_app_meta_data)
VALUES ('00000000-0000-4000-8000-000000000099', '{"app_role":"admin"}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO reference.media_assets (
  id, title, alt_text, content_type, object_path, content_hash, byte_length,
  credit, rights_status, created_by
) VALUES (
  '00000000-0000-4000-8000-000000000101',
  'Private asset fixture',
  'Controlled test image',
  'image/png',
  'library/test/private-asset-fixture.png',
  repeat('a', 64),
  128,
  'Library of Congress',
  'public_domain',
  '00000000-0000-4000-8000-000000000099'
);

INSERT INTO reference.tags (id, slug, label, category, featured)
VALUES (
  '00000000-0000-4000-8000-000000000201',
  'phase1-rls-tag',
  'Phase 1 RLS Tag',
  'subject',
  true
);

INSERT INTO reference.stories (
  id, slug, title, summary, era_label, place_label, published_at,
  body, "references", status, format, layout, layout_config
) VALUES (
  'story_phase1_trigger_test',
  'phase1-trigger-test',
  'Trigger Test',
  'Testing layout vs schedule triggers.',
  '1960s',
  'Atlanta, Georgia',
  '2026-12-17',
  '[]'::jsonb,
  '[]'::jsonb,
  'review',
  'chapter',
  'article',
  '{"coverPosture":"banner"}'::jsonb
);

INSERT INTO reference.story_preview_tokens (
  story_id, revision, token_hash, label, created_by, expires_at
) VALUES (
  'story_phase1_trigger_test',
  1,
  repeat('b', 64),
  'Co-author review link',
  '00000000-0000-4000-8000-000000000099',
  now() + interval '2 days'
);

-- Verify scheduling does NOT bump revision or flip status back to draft,
-- while changing `layout` DOES bump revision and flip status back to draft.
DO $$
DECLARE
  rev_after_schedule bigint;
  status_after_schedule text;
  rev_after_layout bigint;
  status_after_layout text;
BEGIN
  UPDATE reference.stories
  SET scheduled_publish_at = now() + interval '1 day'
  WHERE id = 'story_phase1_trigger_test';

  SELECT revision, status INTO rev_after_schedule, status_after_schedule
  FROM reference.stories WHERE id = 'story_phase1_trigger_test';

  IF rev_after_schedule <> 1 OR status_after_schedule <> 'review' THEN
    RAISE EXCEPTION 'Scheduling mutated revision (%) or status (%)', rev_after_schedule, status_after_schedule;
  END IF;

  UPDATE reference.stories
  SET layout = 'visual_essay'
  WHERE id = 'story_phase1_trigger_test';

  SELECT revision, status INTO rev_after_layout, status_after_layout
  FROM reference.stories WHERE id = 'story_phase1_trigger_test';

  IF rev_after_layout <> 2 OR status_after_layout <> 'draft' THEN
    RAISE EXCEPTION 'Layout edit failed to bump revision (%) or reset status (%)', rev_after_layout, status_after_layout;
  END IF;
END $$;

-- Seed an active release and a non-active preview release to verify release-scoped public RLS.
INSERT INTO publication.releases (id, status, search_index_version, created_by)
VALUES
  ('rel_phase1_active', 'active', 'search_rel_phase1_active', 'test'),
  ('rel_phase1_preview', 'preview', 'search_rel_phase1_preview', 'test')
ON CONFLICT (id) DO NOTHING;

INSERT INTO published.active_release (id, release_id, activated_at, search_index_version, manifest_hash)
VALUES ('active', 'rel_phase1_active', now(), 'search_rel_phase1_active', repeat('c', 64))
ON CONFLICT (id) DO UPDATE SET release_id = EXCLUDED.release_id;

INSERT INTO published.release_contributors (release_id, contributor_id, payload, content_hash)
VALUES
  ('rel_phase1_active', 'gerald-dagher', '{"id":"gerald-dagher","name":"Gerald Dagher","kind":"person"}'::jsonb, repeat('d', 64)),
  ('rel_phase1_preview', 'secret-preview-author', '{"id":"secret-preview-author","name":"Hidden","kind":"person"}'::jsonb, repeat('e', 64));

INSERT INTO published.release_tags (release_id, tag_id, slug, category, featured, payload, content_hash)
VALUES
  ('rel_phase1_active', '00000000-0000-4000-8000-000000000201', 'phase1-rls-tag', 'subject', true, '{"slug":"phase1-rls-tag","label":"Phase 1 RLS Tag"}'::jsonb, repeat('f', 64)),
  ('rel_phase1_preview', '00000000-0000-4000-8000-000000000202', 'phase1-hidden-tag', 'subject', false, '{"slug":"phase1-hidden-tag","label":"Hidden"}'::jsonb, repeat('0', 64));

INSERT INTO published.release_tag_assignments (release_id, tag_id, asset_type, asset_id, position)
VALUES
  ('rel_phase1_active', '00000000-0000-4000-8000-000000000201', 'story', 'story_phase1_trigger_test', 0),
  ('rel_phase1_preview', '00000000-0000-4000-8000-000000000202', 'story', 'story_phase1_trigger_test', 0);

-- Verify public roles (`web_public`, `anon`, `authenticated`) are denied all private tables
-- and see ONLY active-release rows on public projection tables.
DO $$
DECLARE
  r text;
  tbl text;
  visible_count integer;
BEGIN
  FOREACH r IN ARRAY ARRAY['web_public', 'anon', 'authenticated'] LOOP
    EXECUTE format('SET LOCAL ROLE %I', r);

    FOREACH tbl IN ARRAY ARRAY[
      'reference.media_assets',
      'reference.tags',
      'reference.story_tags',
      'canonical.entity_tags',
      'reference.media_tags',
      'evidence.source_tags',
      'reference.collection_tags',
      'reference.contributor_tags',
      'reference.story_preview_tokens'
    ] LOOP
      BEGIN
        EXECUTE format('SELECT count(*) FROM %s', tbl);
        RAISE EXCEPTION 'Role % unexpectedly read private table %', r, tbl;
      EXCEPTION WHEN insufficient_privilege THEN
        NULL;
      END;
    END LOOP;

    SELECT count(*) INTO visible_count
    FROM published.release_contributors WHERE contributor_id = 'gerald-dagher';
    IF visible_count <> 1 THEN
      RAISE EXCEPTION 'Role % could not read active release contributor', r;
    END IF;

    SELECT count(*) INTO visible_count
    FROM published.release_contributors WHERE contributor_id = 'secret-preview-author';
    IF visible_count <> 0 THEN
      RAISE EXCEPTION 'Role % read non-active preview contributor', r;
    END IF;

    SELECT count(*) INTO visible_count
    FROM published.release_tags WHERE slug = 'phase1-rls-tag';
    IF visible_count <> 1 THEN
      RAISE EXCEPTION 'Role % could not read active release tag', r;
    END IF;

    SELECT count(*) INTO visible_count
    FROM published.release_tags WHERE slug = 'phase1-hidden-tag';
    IF visible_count <> 0 THEN
      RAISE EXCEPTION 'Role % read non-active preview tag', r;
    END IF;

    SELECT count(*) INTO visible_count
    FROM published.release_tag_assignments WHERE tag_id = '00000000-0000-4000-8000-000000000202';
    IF visible_count <> 0 THEN
      RAISE EXCEPTION 'Role % read non-active preview tag assignment', r;
    END IF;

    BEGIN
      INSERT INTO published.release_tags (release_id, tag_id, slug, category, featured, payload, content_hash)
      VALUES ('rel_phase1_active', '00000000-0000-4000-8000-000000000299', 'forged', 'subject', false, '{}'::jsonb, repeat('1', 64));
      RAISE EXCEPTION 'Role % unexpectedly wrote to published.release_tags', r;
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;

    RESET ROLE;
  END LOOP;
END $$;

ROLLBACK;
