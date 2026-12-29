'use client';

/**
 * Parallel Federal HBCU & Institutional Funding Ledger for `/presidents`.
 *
 * Strictly enforces P-02 Evidence Honesty:
 * - Only compares administrations within the Modern Audited HBCU Framework (1965 to present)
 *   on a dollar axis.
 * - Separates recurring baseline appropriations/obligations from one-time emergency relief
 *   (HEERF 84.425J) and Capital Financing debt discharge.
 * - Explains how pre-1965 eras are measured via period-honest statutory regimes rather than
 *   plotting them as $0 on a modern chart.
 */
import React from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLandmark } from '@fortawesome/free-solid-svg-icons';
import {
  FISCAL_REGIMES,
  formatUsdCompact,
  listModernComparableAdministrations,
} from '@repo/domain/presidents';
import { getPlainMeaning } from '@repo/public-contracts/plain-meaning';
import { WhatThisMeans } from '@repo/ui';
import './presidents-story-stage.css';

void React;

export function PresidentsFundingLedger() {
  const comparable = listModernComparableAdministrations();
  const maxNcses = Math.max(...comparable.map((r) => r.annualizedNcsesRealUsd), 1);

  return (
    <section className="bs-pres-funding" aria-labelledby="pres-funding-heading">
      <header className="bs-pres-funding__head">
        <p className="bs-kicker bs-kicker--light">
          <FontAwesomeIcon icon={faLandmark} className="bs-ico bs-ico--copper" aria-hidden="true" />
          <span>Federal HBCU Funding Ledger · Tracked separately from the scorecard</span>
        </p>
        <h2 id="pres-funding-heading" className="bs-pres-funding__title">
          Federal HBCU &amp; Black-serving institutional funding
        </h2>
        <p className="bs-pres-funding__lead">
          Congress sets the budget; presidents propose funding, sign or veto bills, and agencies
          spend it. Dollar comparisons below cover audited NSF/NCSES science funding (FY 2008 to FY
          2024) and Dept. of Education Title III HBCU funding (FY 2016 to FY 2024), adjusted to 2024
          dollars and shown as a share of the federal non-defense budget. Observed fiscal-year
          counts (n) appear beside every average; one-time pandemic relief and debt forgiveness are
          counted separately.
        </p>
        <WhatThisMeans {...getPlainMeaning('hbcuFunding')} compact />
      </header>

      <div className="bs-pres-matrix-table-wrap bs-pres-funding__table-wrap">
        <table
          className="bs-pres-matrix-table bs-pres-funding__table"
          aria-label="Modern audited federal HBCU funding comparison by administration"
        >
          <thead>
            <tr>
              <th scope="col" className="bs-pres-matrix-table__sticky">
                Administration (audited FY 2008 to FY 2024)
              </th>
              <th scope="col">Federal science &amp; research (FY 2008 to 2024, 2024 $/yr)</th>
              <th scope="col">% of non-defense budget</th>
              <th scope="col">Dept. of Education HBCU funding (FY 2016 to 2024, 2024 $/yr)</th>
              <th scope="col">One-time pandemic relief (2024 $)</th>
              <th scope="col">One-time debt discharge (2024 $)</th>
            </tr>
          </thead>
          <tbody>
            {comparable.map((row) => {
              const barPct = Math.max(4, Math.round((row.annualizedNcsesRealUsd / maxNcses) * 100));
              return (
                <tr key={row.slug}>
                  <th scope="row" className="bs-pres-matrix-table__sticky">
                    <Link
                      href={`/presidents/${row.slug}#fiscal-ledger`}
                      prefetch={false}
                      className="bs-pres-card__name-link"
                    >
                      <strong>{row.label}</strong>
                    </Link>
                    <div className="bs-pres-funding__sub">{row.span}</div>
                    <p className="bs-pres-funding__note">{row.attributionNote}</p>
                  </th>
                  <td>
                    <div className="bs-pres-funding__val">
                      {formatUsdCompact(row.annualizedNcsesRealUsd)}/yr
                    </div>
                    <div className="bs-pres-funding__bar" aria-hidden="true">
                      <span style={{ width: `${barPct}%` }} />
                    </div>
                    <div className="bs-pres-funding__sub">
                      NSF/NCSES · n = {row.ncsesFyCount} FY{row.ncsesFyCount === 1 ? '' : 's'}
                      {row.annualizedNcsesExStimulusRealUsd !== undefined
                        ? ` · ${formatUsdCompact(row.annualizedNcsesExStimulusRealUsd)}/yr ex-ARRA (n = ${row.ncsesExStimulusFyCount})`
                        : ''}
                    </div>
                  </td>
                  <td>
                    <div className="bs-pres-funding__val">
                      {row.avgNcsesShareNddPct.toFixed(3)}%
                    </div>
                    <div className="bs-pres-funding__sub">OMB Table 8.1</div>
                  </td>
                  <td>
                    {row.annualizedEdBaselineRealUsd !== undefined ? (
                      <>
                        <div className="bs-pres-funding__val">
                          {formatUsdCompact(row.annualizedEdBaselineRealUsd)}/yr
                        </div>
                        <div className="bs-pres-funding__sub">
                          Part B + Part F · n = {row.edBaselineFyCount} FY
                          {row.edBaselineFyCount === 1 ? '' : 's'}
                        </div>
                      </>
                    ) : (
                      <span className="bs-pres-funding__sub">Not yet entered</span>
                    )}
                  </td>
                  <td>
                    {row.isolatedEmergencyRealUsd > 0 ? (
                      <>
                        <div className="bs-pres-funding__val">
                          {formatUsdCompact(row.isolatedEmergencyRealUsd)}
                        </div>
                        <div className="bs-pres-funding__sub">
                          HEERF executed (one-time)
                          {row.enactedSplitEmergencyRealUsd > 0
                            ? ` · +${formatUsdCompact(row.enactedSplitEmergencyRealUsd)} enacted Dec. 2020 (exec. FY21)`
                            : ''}
                        </div>
                      </>
                    ) : row.enactedSplitEmergencyRealUsd > 0 ? (
                      <>
                        <div className="bs-pres-funding__val">
                          {formatUsdCompact(row.enactedSplitEmergencyRealUsd)}
                        </div>
                        <div className="bs-pres-funding__sub">Enacted Dec. 2020; executed FY21</div>
                      </>
                    ) : (
                      <span className="bs-pres-funding__sub">None</span>
                    )}
                  </td>
                  <td>
                    {row.isolatedDebtDischargeRealUsd > 0 ? (
                      <>
                        <div className="bs-pres-funding__val">
                          {formatUsdCompact(row.isolatedDebtDischargeRealUsd)}
                        </div>
                        <div className="bs-pres-funding__sub">Enacted Dec. 2020; executed 2021</div>
                      </>
                    ) : row.enactedSplitDebtDischargeRealUsd > 0 ? (
                      <>
                        <div className="bs-pres-funding__val">
                          {formatUsdCompact(row.enactedSplitDebtDischargeRealUsd)}
                        </div>
                        <div className="bs-pres-funding__sub">
                          Enacted Dec. 2020 (P.L. 116-260); executed FY21
                        </div>
                      </>
                    ) : (
                      <span className="bs-pres-funding__sub">None</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Stacked mobile cards (< 48rem) so attribution prose and dollar figures never crush into a sticky column */}
      <ul
        className="bs-pres-funding__cards"
        aria-label="Modern audited federal HBCU funding comparison by administration"
      >
        {comparable.map((row) => {
          const barPct = Math.max(4, Math.round((row.annualizedNcsesRealUsd / maxNcses) * 100));
          return (
            <li key={row.slug} className="bs-pres-funding__card">
              <div className="bs-pres-funding__card-head">
                <Link
                  href={`/presidents/${row.slug}#fiscal-ledger`}
                  prefetch={false}
                  className="bs-pres-funding__card-link"
                >
                  {row.label}
                </Link>
                <span className="bs-pres-funding__card-span">{row.span}</span>
              </div>

              <div className="bs-pres-funding__card-primary">
                <span className="bs-pres-funding__card-kicker">
                  Multi-Agency S&amp;E (Real FY24 $/yr)
                </span>
                <div className="bs-pres-funding__val">
                  {formatUsdCompact(row.annualizedNcsesRealUsd)}/yr
                </div>
                <div className="bs-pres-funding__bar" aria-hidden="true">
                  <span style={{ width: `${barPct}%` }} />
                </div>
                <div className="bs-pres-funding__sub">
                  NSF/NCSES · {row.ncsesFyCount} audited FY{row.ncsesFyCount === 1 ? '' : 's'}
                  {row.annualizedNcsesExStimulusRealUsd !== undefined
                    ? ` · ${formatUsdCompact(row.annualizedNcsesExStimulusRealUsd)}/yr ex-ARRA`
                    : ''}
                </div>
              </div>

              <dl className="bs-pres-funding__card-grid">
                <div className="bs-pres-funding__card-metric">
                  <dt>ED Title III Baseline</dt>
                  <dd>
                    {row.annualizedEdBaselineRealUsd !== undefined ? (
                      <>
                        <div className="bs-pres-funding__val">
                          {formatUsdCompact(row.annualizedEdBaselineRealUsd)}/yr
                        </div>
                        <div className="bs-pres-funding__sub">
                          Part B + Part F · n = {row.edBaselineFyCount} FY
                          {row.edBaselineFyCount === 1 ? '' : 's'}
                        </div>
                      </>
                    ) : (
                      <span className="bs-pres-funding__sub">Not yet entered</span>
                    )}
                  </dd>
                </div>

                <div className="bs-pres-funding__card-metric">
                  <dt>% Non-Defense Discr.</dt>
                  <dd>
                    <div className="bs-pres-funding__val">
                      {row.avgNcsesShareNddPct.toFixed(3)}%
                    </div>
                    <div className="bs-pres-funding__sub">OMB Table 8.1</div>
                  </dd>
                </div>

                <div className="bs-pres-funding__card-metric">
                  <dt>Isolated Emergency Relief</dt>
                  <dd>
                    {row.isolatedEmergencyRealUsd > 0 ? (
                      <>
                        <div className="bs-pres-funding__val">
                          {formatUsdCompact(row.isolatedEmergencyRealUsd)}
                        </div>
                        <div className="bs-pres-funding__sub">
                          HEERF executed (one-time)
                          {row.enactedSplitEmergencyRealUsd > 0
                            ? ` · +${formatUsdCompact(row.enactedSplitEmergencyRealUsd)} enacted Dec. 2020`
                            : ''}
                        </div>
                      </>
                    ) : (
                      <span className="bs-pres-funding__sub">None</span>
                    )}
                  </dd>
                </div>

                <div className="bs-pres-funding__card-metric">
                  <dt>Isolated Debt Discharge</dt>
                  <dd>
                    {row.isolatedDebtDischargeRealUsd > 0 ? (
                      <>
                        <div className="bs-pres-funding__val">
                          {formatUsdCompact(row.isolatedDebtDischargeRealUsd)}
                        </div>
                        <div className="bs-pres-funding__sub">Enacted Dec. 2020; executed 2021</div>
                      </>
                    ) : row.enactedSplitDebtDischargeRealUsd > 0 ? (
                      <>
                        <div className="bs-pres-funding__val">
                          {formatUsdCompact(row.enactedSplitDebtDischargeRealUsd)}
                        </div>
                        <div className="bs-pres-funding__sub">
                          Enacted Dec. 2020 (P.L. 116-260); executed FY21
                        </div>
                      </>
                    ) : (
                      <span className="bs-pres-funding__sub">None</span>
                    )}
                  </dd>
                </div>
              </dl>

              <p className="bs-pres-funding__card-note">{row.attributionNote}</p>
            </li>
          );
        })}
      </ul>

      <div className="bs-pres-funding__regimes">
        <h3 className="bs-pres-funding__subhead">
          How earlier presidencies are measured (5 period-honest fiscal regimes)
        </h3>
        <div className="bs-pres-eras-grid">
          {Object.values(FISCAL_REGIMES).map((regime) => (
            <div key={regime.id} className="bs-pres-era-box">
              <div className="bs-pres-era-box__top">
                <strong>{regime.label}</strong>
                <span>{regime.span}</span>
              </div>
              <p>{regime.methodologyNote}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
