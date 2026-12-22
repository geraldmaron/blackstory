/** Versioned collection profiles follow docs/ui/patterns-source-library.md. Server-only. */
import { AdminBadge, type AdminBadgeTone } from '@repo/ui/admin';
import type { SourceLibraryResult } from '@repo/ops-data/source-library';
import { Panel } from '../../../admin/design-system/ui';

const ASSERTION_CLASSES = [
  'record_fact',
  'technical_identity',
  'community_identity',
  'biographical_fact',
  'chronology',
  'place',
  'relationship',
  'legal_status',
  'lived_experience',
  'historical_synthesis',
  'superlative',
] as const;

function reviewStatusTone(status: string): AdminBadgeTone {
  if (status === 'reviewed' || status === 'approved') return 'success';
  if (status === 'needs_recheck' || status === 'provisional') return 'warning';
  return 'muted';
}

/** `keep` carries the publisher table's own params, so searching collections does not reset it. */
export function CollectionGuidance({
  result,
  keep,
}: {
  readonly result: SourceLibraryResult;
  readonly keep: Readonly<Record<string, string>>;
}) {
  const offset = result.query.offset ?? 0;
  const limit = result.query.limit ?? 20;
  const hasFilters = Boolean(
    result.query.question ||
    result.query.assertionClass ||
    result.query.geography ||
    result.query.subject ||
    result.query.period ||
    result.query.reviewStatus,
  );

  const clearHref = (() => {
    const qs = new URLSearchParams(keep).toString();
    return qs ? `/admin/sources?${qs}` : '/admin/sources';
  })();

  const pageHref = (next: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...keep, ...result.query, offset: next })) {
      if (value !== undefined && value !== '') params.set(key, String(value));
    }
    return `/admin/sources?${params}`;
  };

  return (
    <Panel
      title="Collections for research"
      description="Choose collections for the evidence you need. Inspect each document and its context before using it to support an assertion."
      actions={
        <AdminBadge tone={result.total > 0 ? 'accent' : 'muted'}>
          {result.total.toLocaleString()} matching
        </AdminBadge>
      }
    >
      <form
        className="admin-base-controls"
        action="/admin/sources"
        method="get"
        role="search"
        aria-label="Find collections"
      >
        {Object.entries(keep).map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={value} />
        ))}
        <label className="admin-base-controls__search">
          <span className="ds-visually-hidden">Research question</span>
          <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
            <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="m10.5 10.5 3 3"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <input
            name="question"
            type="search"
            defaultValue={result.query.question ?? ''}
            placeholder="School buildings, community memory, legal records..."
          />
        </label>
        <label className="admin-base-controls__field">
          <span>Evidence need</span>
          <select
            name="assertionClass"
            defaultValue={result.query.assertionClass ?? ''}
            aria-label="Evidence need"
          >
            <option value="">Any evidence need</option>
            {ASSERTION_CLASSES.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-base-controls__field">
          <span>Geography</span>
          <input
            type="text"
            name="geography"
            className="ds-adm-input"
            defaultValue={result.query.geography ?? ''}
            placeholder="State, city or region"
          />
        </label>
        <button className="admin-base-controls__apply" type="submit">
          Find collections
        </button>
        {hasFilters ? (
          <a className="sources-desk__clear-link" href={clearHref}>
            Clear
          </a>
        ) : null}
      </form>

      <p className="sources-desk__collection-status" role="status">
        {result.total.toLocaleString()} matching collections. Citation usage is shown separately
        below.
      </p>

      {!result.items.length ? (
        <p className="sources-desk__empty">
          No matching collection guidance. Broaden the query and search beyond the library.
        </p>
      ) : (
        <div className="sources-desk__collection-grid">
          {result.items.map((item) => (
            <article
              key={`${item.policyId}:${item.policyVersion}`}
              className="sources-desk__collection-item"
            >
              <div className="sources-desk__collection-head">
                <h3>{item.collection}</h3>
                <div className="sources-desk__badge-row">
                  <AdminBadge tone={reviewStatusTone(item.guidance.reviewStatus)}>
                    {item.guidance.reviewStatus.replaceAll('_', ' ')}
                  </AdminBadge>
                  <AdminBadge tone="muted">v{item.policyVersion}</AdminBadge>
                </div>
              </div>
              <p className="sources-desk__collection-publisher">
                {item.publisher ?? 'Publisher association not established'}
              </p>
              {item.matchReasons.length > 0 ? (
                <p className="sources-desk__match-reasons">{item.matchReasons.join('. ')}.</p>
              ) : null}
              <dl className="collection-card__facts">
                <dt>Useful for</dt>
                <dd>
                  <div className="sources-desk__badge-row">
                    {item.guidance.suitableEvidenceNeeds.map((need) => (
                      <AdminBadge key={need} tone="default">
                        {need.replaceAll('_', ' ')}
                      </AdminBadge>
                    ))}
                  </div>
                </dd>
                <dt>Limits</dt>
                <dd>{item.guidance.limitations.join(' ')}</dd>
              </dl>
              <details className="sources-desk__collection-details">
                <summary>Search methods, coverage and provenance</summary>
                <p>
                  <strong>Coverage:</strong> {item.guidance.subjects.join(', ')}.{' '}
                  {item.guidance.geography.join(', ')}. {item.guidance.periods.join(', ')}.
                </p>
                <ul>
                  {item.guidance.searchMethods.map((method) => (
                    <li key={method}>{method}</li>
                  ))}
                </ul>
                <p>
                  <strong>Access:</strong> {item.guidance.accessConditions}
                </p>
                <p>
                  <strong>Preservation:</strong> {item.guidance.preservationConditions}
                </p>
                <ul>
                  {item.guidance.provenance.map((url) => (
                    <li key={url}>
                      <a href={url} rel="noreferrer">
                        {url}
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="ds-mono">
                  {item.policyId} · {item.guidance.reviewedAt ?? 'No completed profile review'}
                </p>
              </details>
            </article>
          ))}
        </div>
      )}

      {offset > 0 || result.nextOffset !== null ? (
        <nav aria-label="Collection pages" className="sources-desk__collection-nav">
          {offset > 0 ? (
            <a
              className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm"
              href={pageHref(Math.max(0, offset - limit))}
            >
              Previous collections
            </a>
          ) : (
            <span />
          )}
          {result.nextOffset !== null ? (
            <a
              className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm"
              href={pageHref(result.nextOffset)}
            >
              Next collections
            </a>
          ) : null}
        </nav>
      ) : null}
    </Panel>
  );
}
