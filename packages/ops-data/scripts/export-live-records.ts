/**
 * Writes the live text and citations of named records to a JSON file outside the repo. Drafters
 * and auditors read it as the current record, and it is the before-copy for any correction.
 * Read only.
 *
 *   ... export-live-records.ts --entity-ids=a,b --out=<abs path>
 */
import { writeFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import pg from 'pg';
import { normalizePgConnectionString } from './lib/pg-connection.ts';

const flag = (name: string): string =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const ids = flag('entity-ids').split(',').filter(Boolean);
const out = flag('out');
if (ids.length === 0 || !isAbsolute(out)) throw new Error('--entity-ids and an absolute --out');

const pool = new pg.Pool(normalizePgConnectionString(process.env.DATABASE_URL ?? ''));
try {
  const { rows } = await pool.query<{ entity_id: string }>(
    `SELECT re.entity_id, re.kind, re.display_name, re.summary,
            re.projection->>'historicalContext' AS historical_context,
            re.projection->>'impactStatement' AS impact_statement,
            re.projection->>'livingStatus' AS living_status,
            re.projection->'topicIds' AS topic_ids, re.projection->'eraBuckets' AS era_buckets,
            re.projection->>'recordUpdatedAt' AS record_updated_at, re.claims,
            re.projection->'location' AS location, re.projection->>'locationLabel' AS location_label,
            re.projection->>'jurisdictionLabel' AS jurisdiction_label,
            re.projection->'primaryImage' AS primary_image, re.projection->'visit' AS visit,
            re.projection->>'status' AS status, re.projection->'keywords' AS keywords,
            re.projection->'notabilityBasis' AS notability_basis, re.related
       FROM published.release_entities re
       JOIN published.active_release a ON a.id = 'active' AND a.release_id = re.release_id
      WHERE re.entity_id = ANY($1::text[]) ORDER BY re.entity_id`,
    [ids],
  );
  writeFileSync(out, JSON.stringify(rows, null, 1), { flag: 'wx' });
  const found = new Set(rows.map((row) => row.entity_id));
  console.log(
    JSON.stringify({ out, written: rows.length, notLive: ids.filter((id) => !found.has(id)) }),
  );
} finally {
  await pool.end();
}
