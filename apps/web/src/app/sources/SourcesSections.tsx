/**
 * `/sources` body: primary statistical agencies backing `/data`, every publisher cited across all
 * five public surfaces, how a URL becomes a citation, and the kinds of publisher the archive
 * weighs differently.
 */
import React from 'react';
import Link from 'next/link';
import { ContentsList, PageSection } from '../../components/page';
import { TrustFlow } from '../../components/trust';
import { SOURCE_LINEAGE_STAGES, SOURCE_PUBLISHER_KINDS } from '../methodology/methodology-copy';
import type { SourceLibrary } from './source-library';
import { SourcesTable } from './SourcesTable';

void React;

const SOURCES_JUMP = [
  { id: 'data-agencies', label: 'Statistical agencies' },
  { id: 'publishers', label: 'Publishers' },
  { id: 'citation-chain', label: 'Citation chain' },
  { id: 'publisher-kinds', label: 'Kinds of publisher' },
] as const;

const count = (value: number) => value.toLocaleString('en-US');

export function sourcesDek(library: SourceLibrary | undefined): string {
  if (library === undefined) {
    return 'Every public claim on BlackStory traces to a publisher someone can open.';
  }
  const citing =
    library.citingRecords === library.totalRecords
      ? 'every published record'
      : `${count(library.citingRecords)} of the ${count(library.totalRecords)} published records`;
  const agencyNote =
    library.dataAgencies && library.dataAgencies.length > 0
      ? ` Plus ${count(library.dataAgencies.length)} statistical and historical data agencies across Data, Law, Presidents, and Books.`
      : '';
  return `${count(library.rows.length)} publishers across all public surfaces, including citations from ${citing}.${agencyNote}`;
}

export function SourcesSections({ library }: { readonly library: SourceLibrary | undefined }) {
  const agencies = library?.dataAgencies ?? [];

  return (
    <>
      <ContentsList sections={SOURCES_JUMP} />

      <PageSection id="data-agencies" title="Statistical and primary data agencies">
        <p className="ds-trust-lead">
          Federal agencies and historical offices backing the indicators in Data &amp; Lives. Every
          figure link opens the chart, CSV numbers table, and original agency release.
        </p>
        {agencies.length > 0 ? (
          <div className="ds-sources-agencies__wrap">
            <table className="ds-sources-agencies">
              <thead>
                <tr>
                  <th scope="col">Agency or primary office</th>
                  <th scope="col">Series cited</th>
                  <th scope="col">Published figures on /data</th>
                </tr>
              </thead>
              <tbody>
                {agencies.map((agency) => (
                  <tr key={agency.key}>
                    <th scope="row" className="ds-sources-agencies__name">
                      <a href={agency.url} target="_blank" rel="noopener noreferrer">
                        {agency.label}
                      </a>
                      {agency.label.toLowerCase() !== agency.key.toLowerCase() ? (
                        <span className="ds-sources-agencies__domain">{agency.key}</span>
                      ) : null}
                    </th>
                    <td className="ds-sources-agencies__count">{count(agency.seriesCount)}</td>
                    <td>
                      <ul className="ds-sources-agencies__figs">
                        {agency.figures.map((fig) => (
                          <li key={fig.id}>
                            <Link href={`/data#${fig.id}`} title={fig.title}>
                              {fig.id}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="ds-trust-note">
            Agency index loads alongside the public release; open{' '}
            <Link href="/data">Data &amp; Lives</Link> to inspect figures directly.
          </p>
        )}
      </PageSection>

      <PageSection id="publishers" title="Publishers">
        {library === undefined ? (
          <p className="ds-trust-note" role="status">
            <strong>The publisher list could not be loaded just now.</strong> Every record page
            still lists its own sources. Reload this page in a minute, or{' '}
            <Link href="/archive">browse the records</Link>.
          </p>
        ) : library.rows.length === 0 ? (
          <p className="ds-trust-note" role="status">
            No published record cites a source yet.
          </p>
        ) : (
          <SourcesTable rows={library.rows} />
        )}
        <p className="ds-trust-note">
          Kind is read from the web address (.gov, .edu, .org), not from a review of the publisher.
          Wikipedia is listed as Reference only when cited, and it never counts as one of the two
          independent sources a grade needs. How a grade reads these sources is on the{' '}
          <Link href="/methodology#evidence-grades">methodology page</Link>.
        </p>
      </PageSection>

      <PageSection id="citation-chain" title="How a URL becomes a citation">
        <p className="ds-trust-lead">
          A source is captured when it is found, so the reading survives even if the page moves.
        </p>
        <TrustFlow caption="From a research run to a record" steps={SOURCE_LINEAGE_STAGES} />
      </PageSection>

      <PageSection id="publisher-kinds" title="Kinds of publisher">
        <p className="ds-trust-lead">
          A government archive is not the same kind of source as a newsroom or a crowd-edited wiki,
          and a reference source never corroborates a claim alone.
        </p>
        <dl className="ds-trust-dl ds-trust-dl--split" aria-label="Kinds of publisher">
          {SOURCE_PUBLISHER_KINDS.map((entry) => (
            <div key={entry.kind}>
              <dt>{entry.kind}</dt>
              <dd>{entry.body}</dd>
              <dd>For example: {entry.examples}.</dd>
            </div>
          ))}
        </dl>
      </PageSection>
    </>
  );
}
