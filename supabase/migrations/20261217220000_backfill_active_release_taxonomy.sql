-- Phase 3 idempotent backfill: populate active release contributor & canonical tag projections
-- so public `/authors/[slug]`, `/topics/[slug]`, `/stories`, and `StoryDetail` render live data
-- immediately without waiting for the next editorial release.

DO $$
DECLARE
  v_release_id text;
BEGIN
  SELECT release_id INTO v_release_id
  FROM published.active_release
  WHERE id = 'active';

  IF v_release_id IS NULL THEN
    RETURN;
  END IF;

  -- 1. Public contributor profiles for active release
  INSERT INTO published.release_contributors (release_id, contributor_id, payload, content_hash)
  SELECT
    v_release_id,
    c.id,
    payload_doc,
    encode(sha256(convert_to(payload_doc::text, 'UTF8')), 'hex')
  FROM (
    SELECT
      c.id,
      jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'kind', c.kind,
        'displayTitle', COALESCE(c.display_title, ''),
        'shortBio', COALESCE(c.short_bio, ''),
        'biography', COALESCE(c.biography, ''),
        'location', COALESCE(c.location, ''),
        'links', COALESCE(c.links, '[]'::jsonb),
        'expertiseTags', COALESCE(
          (
            SELECT jsonb_agg(jsonb_build_object('slug', t.slug, 'label', t.label) ORDER BY t.label)
            FROM reference.contributor_tags ct
            JOIN reference.tags t ON t.id = ct.tag_id AND t.archived_at IS NULL
            WHERE ct.contributor_id = c.id
          ),
          '[]'::jsonb
        )
      ) AS payload_doc
    FROM reference.contributors c
    WHERE c.is_public = true AND c.archived_at IS NULL
  ) c
  ON CONFLICT (release_id, contributor_id) DO NOTHING;

  -- 2. Canonical public taxonomy tags for active release
  INSERT INTO published.release_tags (
    release_id, tag_id, slug, category, featured, payload, content_hash
  )
  SELECT
    v_release_id,
    t.id,
    t.slug,
    t.category,
    t.featured,
    payload_doc,
    encode(sha256(convert_to(payload_doc::text, 'UTF8')), 'hex')
  FROM (
    SELECT
      t.id,
      t.slug,
      t.category,
      t.featured,
      jsonb_build_object(
        'id', t.id::text,
        'slug', t.slug,
        'label', t.label,
        'description', COALESCE(t.description, ''),
        'category', t.category,
        'aliases', to_jsonb(COALESCE(t.aliases, '{}'::text[])),
        'featured', t.featured
      ) AS payload_doc
    FROM reference.tags t
    WHERE t.archived_at IS NULL
  ) t
  ON CONFLICT (release_id, tag_id) DO NOTHING;

  -- 3. Story tag assignments scoped to stories present in active release
  INSERT INTO published.release_tag_assignments (release_id, tag_id, asset_type, asset_id, position)
  SELECT v_release_id, st.tag_id, 'story', rs.story_id, st.position
  FROM reference.story_tags st
  JOIN published.release_stories rs ON rs.release_id = v_release_id AND rs.story_id = st.story_id
  JOIN published.release_tags rt ON rt.release_id = v_release_id AND rt.tag_id = st.tag_id
  ON CONFLICT DO NOTHING;

  -- 4. Entity tag assignments scoped to entities present in active release
  INSERT INTO published.release_tag_assignments (release_id, tag_id, asset_type, asset_id, position)
  SELECT v_release_id, et.tag_id, 'entity', re.entity_id, 0
  FROM canonical.entity_tags et
  JOIN published.release_entities re ON re.release_id = v_release_id AND re.entity_id = et.entity_id
  JOIN published.release_tags rt ON rt.release_id = v_release_id AND rt.tag_id = et.tag_id
  ON CONFLICT DO NOTHING;
END $$;
