/** An active, signed-format release for integration tests to publish on top of. */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { generateReleaseArtifacts } from '@repo/domain';
import { redactLocationForPublic } from '@repo/security';
import { createPoolPostgresReleaseStore, activateReleaseAsync } from '@repo/data-access';

export async function seedActiveRelease(pool: pg.Pool): Promise<{
  projection: { id: string };
  mobileStore: ReturnType<typeof createPoolPostgresReleaseStore>;
}> {
  const base = `test_base_${randomUUID()}`;
  await pool.query(
    "INSERT INTO publication.releases(id,status,search_index_version) VALUES($1,'active','test')",
    [base],
  );
  await pool.query(
    "INSERT INTO published.active_release(id,release_id,activated_at) VALUES('active',$1,now()) ON CONFLICT(id) DO UPDATE SET release_id=$1",
    [base],
  );
  await pool.query(
    "INSERT INTO canonical.entities(id,kind,display_name) VALUES('ent_editorial_released_fixture','person','Released editorial test record') ON CONFLICT(id) DO NOTHING",
  );
  const projection = {
    id: 'ent_editorial_released_fixture',
    releaseId: base,
    kind: 'person',
    displayName: 'Released editorial test record',
    nameLower: 'released editorial test record',
    summary:
      'A controlled record for editorial acceptance, including story associations, citations, revision changes and public reading. This fixture makes no historical claim.',
    claims: [],
    related: [],
  };
  const seed = await pool.connect();
  try {
    await seed.query('BEGIN');
    await seed.query(
      "INSERT INTO published.search_index(id,release_id,entity_id,name,name_lower,kind,facets) VALUES($1,$2,$3,$4,$5,'person','{}')",
      [
        `${base}:${projection.id}`,
        base,
        projection.id,
        projection.displayName,
        projection.nameLower,
      ],
    );
    await seed.query(
      'INSERT INTO published.release_entities(release_id,entity_id,projection) VALUES($1,$2,$3::jsonb)',
      [base, projection.id, JSON.stringify(projection)],
    );
    await seed.query('COMMIT');
  } catch (error) {
    await seed.query('ROLLBACK');
    throw error;
  } finally {
    seed.release();
  }
  const mobileStore = createPoolPostgresReleaseStore(pool);
  await activateReleaseAsync(
    mobileStore,
    generateReleaseArtifacts({
      releaseId: base,
      generatedAt: new Date().toISOString(),
      mapEntities: [],
      redactLocation: redactLocationForPublic,
      contentIndex: [],
      entitiesList: [projection],
      searchIndex: [],
      bootstrap: {
        schemaRange: { min: 1, max: 1 },
        compatibility: {
          apiVersion: 'v1',
          minSupportedApiVersion: 'v1',
          deprecationWindowDays: 90,
          minSupportedAppBuild: 1,
        },
        featureFlags: { map: true },
        legalVersions: { privacy: 'local-test' },
        cacheDirectives: {
          bootstrapMaxAgeSeconds: 60,
          bootstrapStaleWhileRevalidateSeconds: 600,
          releaseArtifactImmutableMaxAgeSeconds: 31536000,
        },
      },
    }),
  );
  return { projection, mobileStore };
}
