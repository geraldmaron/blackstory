/**
 * Footprint: where the published archive stands, state by state, and how complete its records
 * are. A server component with no client JS; every count links to the catalog records it counts,
 * through the same state attribution the catalog filter uses (footprint-attribution.ts).
 *
 * The map is decorative. The table carries the same information and is the accessible content.
 */
import Link from 'next/link';
import { AdminBadge, type AdminBadgeTone } from '@repo/ui/admin';
import { DeskTitleBar, Panel, StatGrid, StatTile } from '../../../admin/design-system/ui';
import { readPostgresOrDegrade } from '../../../admin/lib/canonical-postgres-client';
import { entityQueryHref } from '../../../admin/lib/entity-query-params';
import { FOOTPRINT_STATES, UNASSIGNED_STATE } from '../../../admin/lib/footprint-attribution';
import { readFootprint } from '../../../admin/lib/footprint-store';
import './footprint.css';

export const dynamic = 'force-dynamic';

const CATALOG_PATH = '/admin/catalog';

/** The canvas is 960 x 500, so 100 units wide is 52.083 tall; percent coordinates map straight across. */
const CANVAS_HEIGHT = (500 / 960) * 100;
const MIN_RADIUS = 0.45;
const MAX_RADIUS = 2.4;

function catalogHref(state: string): string {
  return entityQueryHref(CATALOG_PATH, {}, { state });
}

function percentNumber(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function percent(part: number, whole: number): string {
  return `${percentNumber(part, whole)}%`;
}

function barWidth(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0;
  return Math.max(4, Math.min(100, Math.round((count / max) * 100)));
}

function minimumShareTone(sharePct: number): AdminBadgeTone {
  if (sharePct >= 80) return 'warning';
  if (sharePct < 40) return 'success';
  return 'default';
}

function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/^./, (character) => character.toUpperCase());
}

export default async function FootprintPage() {
  const outcome = await readPostgresOrDegrade(() => readFootprint(), 'footprint');

  if (outcome.status === 'degraded') {
    return (
      <main className="ds-container ds-page" id="main">
        <DeskTitleBar eyebrow="Catalog" title="Footprint" />
        <p className="story-review__alert" role="alert">
          The catalog database did not answer, so this page is showing nothing rather than waiting.
          Reload to retry. <span className="ds-mono">{outcome.reason}</span>
        </p>
      </main>
    );
  }

  const footprint = outcome.value;
  const drawn = footprint.mapBins.reduce((sum, bin) => sum + bin.count, 0);
  const maxBin = footprint.mapBins.reduce((max, bin) => Math.max(max, bin.count), 1);
  const maxStateTotal = footprint.states.reduce((max, state) => Math.max(max, state.total), 1);
  const maxKindCount = footprint.kinds.reduce((max, entry) => Math.max(max, entry.count), 1);
  const coveragePct = percentNumber(footprint.states.length, FOOTPRINT_STATES.length);

  // Area, not radius, tracks the count, so a bin with four times the records is twice as wide.
  const radiusFor = (count: number): number =>
    Math.min(MAX_RADIUS, MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * Math.sqrt(count / maxBin));

  return (
    <main className="ds-container ds-page footprint" id="main">
      <DeskTitleBar
        eyebrow="Catalog"
        title="Footprint"
        meta={
          <>
            <AdminBadge>{footprint.publishedTotal.toLocaleString()} published</AdminBadge>
            <AdminBadge tone={coveragePct === 100 ? 'success' : 'accent'}>
              {coveragePct}% state coverage
            </AdminBadge>
          </>
        }
        description="Where the published archive stands, state by state, and how complete its records are. Every count links to the catalog records it counts."
        actions={
          <Link className="ds-adm-btn ds-adm-btn--secondary ds-adm-btn--sm" href={CATALOG_PATH}>
            Browse catalog
          </Link>
        }
      />

      <StatGrid label="Footprint totals">
        <StatTile label="Published records" value={footprint.publishedTotal.toLocaleString()} />
        <StatTile
          label="States covered"
          value={`${footprint.states.length} of ${FOOTPRINT_STATES.length}`}
          hint={
            footprint.emptyStates.length > 0
              ? `${footprint.emptyStates.length} without published records`
              : 'All jurisdictions covered'
          }
        />
        <StatTile
          label="No state assigned"
          value={footprint.unassigned.toLocaleString()}
          href={catalogHref(UNASSIGNED_STATE)}
          tone={footprint.unassigned > 0 ? 'attention' : 'muted'}
          hint={footprint.unassigned > 0 ? 'Click to filter in catalog' : 'Every record placed'}
        />
        <StatTile
          label="Not in active release"
          value={footprint.unpublishedCanonical.toLocaleString()}
          hint="Canonical records awaiting release"
        />
        <StatTile
          label="Minimum-record share"
          value={percent(footprint.minimumRecordTotal, footprint.publishedTotal)}
          tone={
            percentNumber(footprint.minimumRecordTotal, footprint.publishedTotal) >= 75
              ? 'attention'
              : 'default'
          }
          hint="of all published records"
        />
      </StatGrid>

      <Panel
        title="Map"
        actions={
          <AdminBadge tone="muted">
            {drawn.toLocaleString()} mapped · {footprint.offMap.toLocaleString()} off-map
          </AdminBadge>
        }
      >
        <div className="footprint__map" aria-hidden="true">
          <span className="footprint__ground" />
          <svg
            className="footprint__bins"
            viewBox={`0 0 100 ${CANVAS_HEIGHT}`}
            preserveAspectRatio="none"
          >
            {footprint.mapBins.map((bin) => (
              <circle
                key={`${bin.x}:${bin.y}`}
                className="footprint__bin"
                cx={bin.x}
                cy={(bin.y / 100) * CANVAS_HEIGHT}
                r={radiusFor(bin.count)}
              />
            ))}
          </svg>
        </div>
        <p className="footprint__caption">
          {drawn.toLocaleString()} records drawn; {footprint.offMap.toLocaleString()} have no
          position on this map. Positions are held to city precision.
        </p>
      </Panel>

      {/* The explanation is the panel's description, not the table caption: a caption scrolls
          sideways with a wide table and is cut off on a phone. Screen readers keep a caption. */}
      <Panel
        title="By state"
        description="Published records by state, with proportional density bars and record maturity. Share at minimum is the part of a state's records still at the minimum record."
        actions={<AdminBadge>{footprint.states.length} jurisdictions</AdminBadge>}
        flush
      >
        <table className="footprint__table">
          <caption className="ds-visually-hidden">
            Published records by state and record maturity
          </caption>
          <thead>
            <tr>
              <th scope="col">State</th>
              <th scope="col" className="footprint__num">
                Records
              </th>
              <th scope="col" className="footprint__num">
                Minimum record
              </th>
              <th scope="col" className="footprint__num">
                Partial enrichment
              </th>
              <th scope="col" className="footprint__num">
                Other
              </th>
              <th scope="col" className="footprint__num">
                Share at minimum
              </th>
            </tr>
          </thead>
          <tbody>
            {footprint.states.map((state) => {
              const width = barWidth(state.total, maxStateTotal);
              const minPct = percentNumber(state.minimumRecord, state.total);
              return (
                <tr key={state.postalCode}>
                  <th scope="row">
                    <Link href={catalogHref(state.postalCode)}>
                      <span className="footprint__state-code">{state.postalCode}</span>
                      {state.name}
                    </Link>
                  </th>
                  <td className="footprint__num ds-mono">
                    <span className="footprint__density-cell">
                      <span className="footprint__bar-track" aria-hidden="true">
                        <span className="footprint__bar-fill" style={{ width: `${width}%` }} />
                      </span>
                      <span>{state.total.toLocaleString()}</span>
                    </span>
                  </td>
                  <td className="footprint__num ds-mono">{state.minimumRecord.toLocaleString()}</td>
                  <td className="footprint__num ds-mono">
                    {state.partialEnrichment.toLocaleString()}
                  </td>
                  <td className="footprint__num ds-mono">{state.otherMaturity.toLocaleString()}</td>
                  <td className="footprint__num">
                    <AdminBadge tone={minimumShareTone(minPct)}>{minPct}%</AdminBadge>
                  </td>
                </tr>
              );
            })}
            <tr>
              <th scope="row">
                <Link href={catalogHref(UNASSIGNED_STATE)}>No state assigned</Link>
              </th>
              <td className="footprint__num ds-mono">
                <span className="footprint__density-cell">
                  <span className="footprint__bar-track" aria-hidden="true">
                    <span
                      className="footprint__bar-fill footprint__bar-fill--muted"
                      style={{ width: `${barWidth(footprint.unassigned, maxStateTotal)}%` }}
                    />
                  </span>
                  <span>{footprint.unassigned.toLocaleString()}</span>
                </span>
              </td>
              <td colSpan={4} />
            </tr>
          </tbody>
        </table>
      </Panel>

      <Panel
        title="No published records"
        description="Jurisdictions with zero records in the active release. Click any jurisdiction to check unpublished canonical records."
        actions={
          <AdminBadge tone={footprint.emptyStates.length > 0 ? 'warning' : 'success'}>
            {footprint.emptyStates.length} empty
          </AdminBadge>
        }
      >
        {footprint.emptyStates.length === 0 ? (
          <p>Every state has at least one published record.</p>
        ) : (
          <ul className="footprint__chips">
            {footprint.emptyStates.map((state) => (
              <li key={state.postalCode}>
                <Link className="footprint__chip-link" href={catalogHref(state.postalCode)}>
                  <span className="ds-mono">{state.postalCode}</span>
                  <span>{state.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="By kind"
        description="Distribution of published records by canonical entity kind."
        actions={<AdminBadge>{footprint.kinds.length} kinds</AdminBadge>}
      >
        <ul className="footprint__kinds">
          {footprint.kinds.map((entry) => {
            const width = barWidth(entry.count, maxKindCount);
            const share = percent(entry.count, footprint.publishedTotal);
            return (
              <li key={entry.kind}>
                <span>{titleCase(entry.kind)}</span>
                <span className="footprint__kind-bar-track" aria-hidden="true">
                  <span className="footprint__bar-fill" style={{ width: `${width}%` }} />
                </span>
                <span className="footprint__kind-meta footprint__num">
                  <strong>{entry.count.toLocaleString()}</strong>
                  <span className="footprint__kind-share">({share})</span>
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </main>
  );
}
