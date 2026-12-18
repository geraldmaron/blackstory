-- Phase 1 editorial & admin foundation:
--   1. Reusable Media & Rights Library (`reference.media_assets`)
--   2. Rich Author / Contributor profiles (`reference.contributors` + `published.release_contributors`)
--   3. Unified Canonical Taxonomy (`reference.tags`, typed asset joins, `published.release_tags`,
--      `published.release_tag_assignments`) with backfill from existing story tags & entity topics
--   4. Story layout templates, layout config, scheduling & private preview tokens
--
-- Public reads remain strictly release-scoped (`published.active_release`). Private editorial
-- state, media assets, preview token hashes, and contributor account links remain inaccessible
-- to `anon`, `authenticated`, and `web_public`.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Reusable Media & Rights Library
-- ---------------------------------------------------------------------------
CREATE TABLE reference.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT '' CHECK (length(title) <= 240),
  alt_text text NOT NULL DEFAULT '' CHECK (length(alt_text) <= 1000),
  caption text NOT NULL DEFAULT '' CHECK (length(caption) <= 1000),
  content_type text NOT NULL CHECK (
    content_type IN (
      'image/png',
      'image/jpeg',
      'image/webp',
      'audio/mpeg',
      'audio/mp4',
      'audio/ogg',
      'audio/wav'
    )
  ),
  object_path text NOT NULL UNIQUE,
  content_hash text NOT NULL,
  byte_length integer NOT NULL CHECK (byte_length BETWEEN 1 AND 26214400),
  width integer CHECK (width IS NULL OR width > 0),
  height integer CHECK (height IS NULL OR height > 0),
  credit text NOT NULL CHECK (length(btrim(credit)) > 0),
  rights_status text NOT NULL CHECK (rights_status IN ('public_domain', 'licensed', 'fair_use')),
  source_url text CHECK (source_url IS NULL OR source_url ~ '^https?://'),
  public_url text,
  public_object_path text,
  created_by uuid NOT NULL REFERENCES auth.users (id),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX media_assets_content_hash_idx ON reference.media_assets (content_hash);
CREATE INDEX media_assets_active_created_idx ON reference.media_assets (created_at DESC)
  WHERE archived_at IS NULL;

ALTER TABLE reference.editorial_media
  ADD COLUMN media_asset_id uuid REFERENCES reference.media_assets (id);

-- Backfill existing story-scoped editorial_media rows into the reusable library, preserving ids.
INSERT INTO reference.media_assets (
  id, content_type, object_path, content_hash, byte_length, credit, rights_status, created_by, created_at
)
SELECT
  id, content_type, object_path, content_hash, byte_length, credit, rights_status, created_by, created_at
FROM reference.editorial_media
ON CONFLICT (id) DO NOTHING;

UPDATE reference.editorial_media
SET media_asset_id = id
WHERE media_asset_id IS NULL;

-- ---------------------------------------------------------------------------
-- 2. Rich Author / Contributor Profiles + Release Projection
-- ---------------------------------------------------------------------------
ALTER TABLE reference.contributors
  ADD COLUMN display_title text NOT NULL DEFAULT '' CHECK (length(display_title) <= 160),
  ADD COLUMN short_bio text NOT NULL DEFAULT '' CHECK (length(short_bio) <= 400),
  ADD COLUMN location text NOT NULL DEFAULT '' CHECK (length(location) <= 160),
  ADD COLUMN avatar_media_id uuid REFERENCES reference.media_assets (id),
  ADD COLUMN links jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(links) = 'array'),
  ADD COLUMN is_public boolean NOT NULL DEFAULT true,
  ADD COLUMN archived_at timestamptz;

CREATE TABLE published.release_contributors (
  release_id text NOT NULL REFERENCES publication.releases (id),
  contributor_id text NOT NULL CHECK (contributor_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  payload jsonb NOT NULL,
  content_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (release_id, contributor_id)
);

-- ---------------------------------------------------------------------------
-- 3. Unified Canonical Taxonomy (Stories, Entities, Media, Sources, Collections, Contributors)
-- ---------------------------------------------------------------------------
CREATE FUNCTION reference.slugify_tag(raw text) RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT regexp_replace(
    regexp_replace(lower(btrim(COALESCE(raw, ''))), '[^a-z0-9]+', '-', 'g'),
    '(^-+|-+$)',
    '',
    'g'
  );
$$;

CREATE TABLE reference.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 100),
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
  category text NOT NULL DEFAULT 'subject' CHECK (
    category IN ('subject', 'era', 'theme', 'movement', 'place_type', 'format_lens')
  ),
  aliases text[] NOT NULL DEFAULT '{}',
  featured boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX tags_category_active_idx ON reference.tags (category, label)
  WHERE archived_at IS NULL;
CREATE INDEX tags_featured_idx ON reference.tags (label)
  WHERE featured = true AND archived_at IS NULL;

CREATE TABLE reference.story_tags (
  story_id text NOT NULL REFERENCES reference.stories (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES reference.tags (id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, tag_id)
);
CREATE INDEX story_tags_tag_idx ON reference.story_tags (tag_id, story_id);

CREATE TABLE canonical.entity_tags (
  entity_id text NOT NULL REFERENCES canonical.entities (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES reference.tags (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entity_id, tag_id)
);
CREATE INDEX entity_tags_tag_idx ON canonical.entity_tags (tag_id, entity_id);

CREATE TABLE reference.media_tags (
  media_id uuid NOT NULL REFERENCES reference.media_assets (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES reference.tags (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (media_id, tag_id)
);
CREATE INDEX media_tags_tag_idx ON reference.media_tags (tag_id, media_id);

CREATE TABLE evidence.source_tags (
  organization_id text NOT NULL REFERENCES evidence.source_organizations (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES reference.tags (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, tag_id)
);
CREATE INDEX source_tags_tag_idx ON evidence.source_tags (tag_id, organization_id);

CREATE TABLE reference.collection_tags (
  collection_id text NOT NULL CHECK (collection_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  tag_id uuid NOT NULL REFERENCES reference.tags (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection_id, tag_id)
);
CREATE INDEX collection_tags_tag_idx ON reference.collection_tags (tag_id, collection_id);

CREATE TABLE reference.contributor_tags (
  contributor_id text NOT NULL REFERENCES reference.contributors (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES reference.tags (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contributor_id, tag_id)
);
CREATE INDEX contributor_tags_tag_idx ON reference.contributor_tags (tag_id, contributor_id);

-- Release-scoped public taxonomy projections. `copyRelease` copies every `published.*` table with
-- a `release_id` column in arbitrary order, so the cross-table FK is deferrable.
CREATE TABLE published.release_tags (
  release_id text NOT NULL REFERENCES publication.releases (id),
  tag_id uuid NOT NULL,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 100),
  category text NOT NULL,
  featured boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL,
  content_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (release_id, tag_id),
  UNIQUE (release_id, slug)
);

CREATE TABLE published.release_tag_assignments (
  release_id text NOT NULL REFERENCES publication.releases (id),
  tag_id uuid NOT NULL,
  asset_type text NOT NULL CHECK (asset_type IN ('story', 'entity', 'collection', 'source')),
  asset_id text NOT NULL,
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  PRIMARY KEY (release_id, tag_id, asset_type, asset_id),
  FOREIGN KEY (release_id, tag_id)
    REFERENCES published.release_tags (release_id, tag_id)
    ON DELETE CASCADE
    DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX release_tag_assignments_asset_idx
  ON published.release_tag_assignments (release_id, asset_type, asset_id);

-- Backfill existing free-text story tags into canonical tags and join rows.
INSERT INTO reference.tags (slug, label, category)
SELECT DISTINCT ON (slug)
  slug,
  left(btrim(raw_tag), 80) AS label,
  'subject'
FROM (
  SELECT u.raw_tag, reference.slugify_tag(u.raw_tag) AS slug
  FROM reference.stories s
  CROSS JOIN LATERAL unnest(s.tags) AS u(raw_tag)
) t
WHERE slug <> '' AND length(slug) <= 100
ORDER BY slug, length(btrim(raw_tag))
ON CONFLICT (slug) DO NOTHING;

INSERT INTO reference.story_tags (story_id, tag_id, position)
SELECT
  s.id,
  tg.id,
  MIN(u.ord)::integer - 1
FROM reference.stories s
CROSS JOIN LATERAL unnest(s.tags) WITH ORDINALITY AS u(raw_tag, ord)
JOIN reference.tags tg ON tg.slug = reference.slugify_tag(u.raw_tag)
GROUP BY s.id, tg.id
ON CONFLICT (story_id, tag_id) DO NOTHING;

-- Backfill existing entity topicTags (`kind_detail->'classification'->'topicTags'`) into canonical tags.
INSERT INTO reference.tags (slug, label, category)
SELECT DISTINCT ON (slug)
  slug,
  left(btrim(raw_tag), 80) AS label,
  'subject'
FROM (
  SELECT
    elem AS raw_tag,
    reference.slugify_tag(elem) AS slug
  FROM canonical.entities e
  CROSS JOIN LATERAL jsonb_array_elements_text(
    CASE
      WHEN jsonb_typeof(e.kind_detail -> 'classification' -> 'topicTags') = 'array'
        THEN e.kind_detail -> 'classification' -> 'topicTags'
      ELSE '[]'::jsonb
    END
  ) AS elem
) t
WHERE slug <> '' AND length(slug) <= 100
ORDER BY slug, length(btrim(raw_tag))
ON CONFLICT (slug) DO NOTHING;

INSERT INTO canonical.entity_tags (entity_id, tag_id)
SELECT DISTINCT
  e.id,
  tg.id
FROM canonical.entities e
CROSS JOIN LATERAL jsonb_array_elements_text(
  CASE
    WHEN jsonb_typeof(e.kind_detail -> 'classification' -> 'topicTags') = 'array'
      THEN e.kind_detail -> 'classification' -> 'topicTags'
    ELSE '[]'::jsonb
  END
) AS elem
JOIN reference.tags tg ON tg.slug = reference.slugify_tag(elem)
ON CONFLICT (entity_id, tag_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Story Layout Templates, Layout Config, Scheduling & Private Preview Tokens
-- ---------------------------------------------------------------------------
ALTER TABLE reference.stories DISABLE TRIGGER story_version;
ALTER TABLE reference.stories DISABLE TRIGGER story_history;

ALTER TABLE reference.stories
  ADD COLUMN layout text NOT NULL DEFAULT 'chapter' CHECK (
    layout IN ('article', 'chapter', 'entry', 'visual_essay', 'dossier', 'timeline', 'profile')
  ),
  ADD COLUMN layout_config jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (
    jsonb_typeof(layout_config) = 'object'
  ),
  ADD COLUMN scheduled_publish_at timestamptz;

UPDATE reference.stories
SET layout = 'entry'
WHERE format = 'entry' AND layout = 'chapter';

ALTER TABLE reference.stories ENABLE TRIGGER story_version;
ALTER TABLE reference.stories ENABLE TRIGGER story_history;

-- Scheduling an already-approved revision does not alter editorial content, so keep its revision
-- and review status intact when only `scheduled_publish_at` changes.
CREATE OR REPLACE FUNCTION reference.version_story() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.revision := 1;
  ELSIF (to_jsonb(NEW) - ARRAY['revision', 'status', 'row_updated_at', 'created_at', 'scheduled_publish_at'])
        IS DISTINCT FROM
        (to_jsonb(OLD) - ARRAY['revision', 'status', 'row_updated_at', 'created_at', 'scheduled_publish_at']) THEN
    NEW.revision := OLD.revision + 1;
    NEW.status := 'draft';
  ELSE
    NEW.revision := OLD.revision;
  END IF;
  NEW.row_updated_at := clock_timestamp();
  RETURN NEW;
END
$function$;

CREATE TABLE reference.story_preview_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id text NOT NULL REFERENCES reference.stories (id) ON DELETE CASCADE,
  revision bigint NOT NULL,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  label text NOT NULL DEFAULT '' CHECK (length(label) <= 120),
  created_by uuid NOT NULL REFERENCES auth.users (id),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (story_id, revision)
    REFERENCES reference.story_revisions (story_id, revision)
);

CREATE INDEX story_preview_tokens_story_idx
  ON reference.story_preview_tokens (story_id, expires_at DESC)
  WHERE revoked_at IS NULL;

-- ---------------------------------------------------------------------------
-- 5. Least-Privilege RLS & Role Grants
-- ---------------------------------------------------------------------------
-- Private editorial, asset, taxonomy, and preview token tables: never readable by public roles.
ALTER TABLE reference.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE reference.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE reference.story_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE canonical.entity_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE reference.media_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence.source_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE reference.collection_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE reference.contributor_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE reference.story_preview_tokens ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  reference.media_assets,
  reference.tags,
  reference.story_tags,
  canonical.entity_tags,
  reference.media_tags,
  evidence.source_tags,
  reference.collection_tags,
  reference.contributor_tags,
  reference.story_preview_tokens
FROM PUBLIC, anon, authenticated, web_public;

GRANT ALL ON
  reference.media_assets,
  reference.tags,
  reference.story_tags,
  canonical.entity_tags,
  reference.media_tags,
  evidence.source_tags,
  reference.collection_tags,
  reference.contributor_tags,
  reference.story_preview_tokens
TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  reference.media_assets,
  reference.tags,
  reference.story_tags,
  canonical.entity_tags,
  reference.media_tags,
  evidence.source_tags,
  reference.collection_tags,
  reference.contributor_tags,
  reference.story_preview_tokens
TO admin_app;

REVOKE ALL ON FUNCTION reference.slugify_tag(text) FROM PUBLIC, anon, authenticated, web_public;
GRANT EXECUTE ON FUNCTION reference.slugify_tag(text) TO service_role, admin_app;

-- Public release projections: readable by anon/authenticated/web_public ONLY for active release.
ALTER TABLE published.release_contributors ENABLE ROW LEVEL SECURITY;
ALTER TABLE published.release_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE published.release_tag_assignments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  published.release_contributors,
  published.release_tags,
  published.release_tag_assignments
FROM PUBLIC, anon, authenticated, web_public;

GRANT SELECT ON
  published.release_contributors,
  published.release_tags,
  published.release_tag_assignments
TO anon, authenticated, web_public;

GRANT ALL ON
  published.release_contributors,
  published.release_tags,
  published.release_tag_assignments
TO service_role, admin_app;

CREATE POLICY release_contributors_select_active ON published.release_contributors
  FOR SELECT TO anon, authenticated, web_public
  USING (
    EXISTS (
      SELECT 1 FROM published.active_release a
      WHERE a.id = 'active' AND a.release_id = release_contributors.release_id
    )
  );

CREATE POLICY release_tags_select_active ON published.release_tags
  FOR SELECT TO anon, authenticated, web_public
  USING (
    EXISTS (
      SELECT 1 FROM published.active_release a
      WHERE a.id = 'active' AND a.release_id = release_tags.release_id
    )
  );

CREATE POLICY release_tag_assignments_select_active ON published.release_tag_assignments
  FOR SELECT TO anon, authenticated, web_public
  USING (
    EXISTS (
      SELECT 1 FROM published.active_release a
      WHERE a.id = 'active' AND a.release_id = release_tag_assignments.release_id
    )
  );

COMMENT ON COLUMN reference.stories.layout IS
  'Presentation template selected for the story (article, chapter, entry, visual_essay, dossier, timeline, profile).';
COMMENT ON COLUMN reference.stories.layout_config IS
  'Template-specific display options ({coverPosture, showToc, accentMode}); validated by @repo/schemas.';
COMMENT ON TABLE reference.tags IS
  'Canonical editorial filing taxonomy shared across stories, entities, media, sources, collections, and contributors. Grouping only; never implies historical relationships.';

COMMIT;
