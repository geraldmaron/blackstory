# DDoS or bot flood

## Trigger and triage

- Trigger on sustained QPS, cache-miss, 429/5xx, queue-depth, or cost burn anomalies.
- Confirm affected routes, regions, fingerprints, and whether origin saturation or data integrity is at risk.
- Compare a healthy window with the affected window. Correlate edge cache outcomes and origin
  responses with function request IDs, deployment, pool rejections, and the actual run receipts for
  scheduled jobs and monitors. Distinguish public request counts from connection attempts and
  repeated log messages. A shared browsing state, source network, or claimed bot name alone does
  not establish identity or intent.

## Contain

1. Engage research campaigns, LLM, geocoding, nearby, uploads, exports, and affected adapters.
2. Engage `corrections-submissions` and `search` if pressure persists.
3. Apply reviewed edge rules and pause affected queues without purging. Measure legitimate and
   automated requests in the affected route group before enforcing a new limit. Check the current
   edge configuration, not just the rule-generation code. Preserve verified indexing and legitimate
   filters; avoid blanket address-, country-, and user-agent-based bans.
4. If origins remain unsafe, engage `public-static-mode` only after verifying that the serving
   path can enforce the active release and retractions without the affected dependency. If that
   cannot be verified, prefer a temporary error to past-release or fixture content.

## Recover

- Tighten quotas/cache policy, remove only verified abusive blocks, and canary dynamic reads before writes.
- Confirm backlog age, billing burn, error rate, and public snapshot health before full resume.
- Preserve request samples with credentials and personal data redacted.

## Verify visitor continuity before a resilience rollout

Use a disposable synthetic data source and normal homepage, entity, place, archive and filter
journeys. Inject dependency unavailability behind the reader; never replay incident traffic
against the public site. Compare the same fixture and request schedule before and after each
change:

- Healthy records, meaningful filter variants, and actual missing records keep their content and
  status. An unavailable dependency is not a missing record. Verify the actual HTTP status and
  visitor-facing error state separately, including server-rendered navigation and a narrow screen.
- Concurrent reads for the same active release share refresh work per runtime instance. A failed
  refresh does not serve expired data or permanently prevent recovery. Verify publication and
  retraction visibility at the existing freshness boundary. Do not add speculative database work
  after a required lookup fails.
- Measure database attempts and cancellations, compute and pool utilization, cache outcomes, normal
  visitor p95 and route error rate. Test lifecycle cleanup and a public-only connection mode change
  separately; keep admin and publisher roles and transactions unchanged. Verify the provider's
  behavior for prepared statements, session settings and timeouts before changing modes.
- Keep the first deployment limited and reversible. Gate edge enforcement on the observed
  false-positive rate for readers and crawlers. Pause or roll back the affected rule or code if
  healthy journeys regress, stale/retracted content appears, or pressure moves to the database.
  Do not roll back the catalog as a side effect of rolling back application code.

References: [Google SRE on cascading failures](https://sre.google/sre-book/addressing-cascading-failures/),
[Vercel function connection pooling](https://vercel.com/kb/guide/connection-pooling-with-functions),
[Supabase pool modes and limits](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits),
and [Cloudflare rate-limit guidance](https://developers.cloudflare.com/waf/rate-limiting-rules/best-practices/).
