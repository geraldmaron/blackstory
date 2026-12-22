/**
 * Upload the invention schematic clips to Cloudflare R2 under content-addressed, immutable keys.
 *
 * Reads docs/ui/prototypes/<slug>/<slug>.mp4 and writes exhibits/<slug>-<digest>/<slug>.mp4, the
 * same path apps/web/src/lib/invention-exhibit-media.ts expects. A changed clip gets a new key, so
 * nothing is ever overwritten with different bytes.
 *
 * Dry run by default. To write: EXHIBIT_VIDEOS_APPLY=1 with R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
 * R2_SECRET_ACCESS_KEY, R2_BUCKET and R2_PUBLIC_BASE_URL set.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolveR2UploadConfig, uploadArtifactToR2 } from './lib/r2-artifact-upload.ts';

const SOURCE = new URL('../../../docs/ui/prototypes/', import.meta.url);

async function main(): Promise<void> {
  const clips = readdirSync(SOURCE)
    .filter((slug) => existsSync(new URL(`${slug}/exhibit.json`, SOURCE)))
    .map((slug) => {
      const file = `${slug}.mp4`;
      const body = readFileSync(new URL(`${slug}/${file}`, SOURCE));
      const digest = createHash('sha256').update(file).update(body).digest('hex').slice(0, 12);
      return { key: `exhibits/${slug}-${digest}/${file}`, body };
    });
  const bytes = clips.reduce((sum, clip) => sum + clip.body.length, 0);
  console.log(`${clips.length} clips, ${(bytes / 1e6).toFixed(1)} MB`);
  if (process.env.EXHIBIT_VIDEOS_APPLY !== '1') {
    for (const clip of clips) console.log(`would upload ${clip.key}`);
    console.log('DRY RUN: nothing uploaded.');
    return;
  }
  const config = resolveR2UploadConfig(process.env, 'public, max-age=31536000, immutable');
  if (!config) throw new Error('R2 is not configured');
  for (const clip of clips) {
    await uploadArtifactToR2(clip.key, clip.body, { ...config, contentType: 'video/mp4' });
    console.log(`uploaded ${clip.key}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
