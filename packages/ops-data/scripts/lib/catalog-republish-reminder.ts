/**
 * After in-place release or search writes, remind the operator to regenerate catalog artifacts.
 * The release id alone cannot detect stale content. The workflow holds the R2 credentials that
 * production's artifact host needs; a local run without them uploads somewhere production does not
 * read. No scheduled run repairs a forgotten publication.
 */
export function remindToRepublishCatalogArtifacts(changedRowCount: number): void {
  if (changedRowCount <= 0) return;
  console.log('');
  console.log(
    'CDN CATALOG ARTIFACT IS NOW STALE. This run wrote to published directly, and the published ' +
      'entities.json / search-index.json do not know about it yet — readers keep seeing ' +
      'pre-run data until the artifact is republished.',
  );
  console.log('Run this now:');
  console.log('  gh workflow run publish-release-catalog-artifacts.yml --ref main -f force=true');
  console.log(
    'Do NOT run publish-release-catalog-artifacts.ts locally: production reads the artifact from ' +
      'Cloudflare R2, and without R2_* settings a local run uploads to Supabase Storage and marks ' +
      'the shared watermark clean, which hides the miss.',
  );
  console.log('Nothing runs this on a schedule. Check that its log names Cloudflare R2.');
  console.log(
    'Then purge the Cloudflare zone: public documents are edge-cached for an hour, so the ' +
      'corrected record keeps its old HTML at the edge until you do (CLAUDE.md, "Republishing ' +
      'the CDN catalog"). Vercel\'s own CDN copy refreshes within five minutes by itself.',
  );
}
