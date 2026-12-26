'use client';

/**
 * Interactive flat-matte Cocaine Statutory Thresholds & Correctional Jurisdiction Scale
 * exhibit (`/data`).
 *
 * Implements `docs/ui/patterns-visual-essay.md` and `docs/methodology/juxtaposition-not-causation.md`:
 *   - 2D ruled architectural mass scale (`5g / 28g / 50g / 280g / 500g`) powered deterministically
 *     by `evaluateCocaineStatutoryMinimum` (`21 U.S.C. 841`, badged `Statute on paper`)
 *   - Dynamic yearly federal (~12.5%) vs. state (~87.5%) prisoners under correctional authority
 *     from BJS National Prisoner Statistics (`2020`, `2022`, `2023`) alongside `2013-2023` adult
 *     imprisonment rates and an explicit uninterpolated `1987-2009` archival gap trough
 *   - USSC `FY2013-FY2025` federal crack vs. powder caseload sentences separating `USSG 1B1.3`
 *     conspiracy weight from `STATMIN` statutory floors, plus state penal-code comparators
 *     and scope-locked Tuttle (2026) and Pfaff (2014) studies.
 */
import React, { useMemo, useState } from 'react';
import { evaluateCocaineStatutoryMinimum } from '@repo/domain/statistics/statutory-sentencing-rule';
import type {
  CocaineSentencingExhibitPayload,
  CoverageCellState,
  FrozenEvidenceExhibit,
} from '@repo/domain/statistics';
import './relational-evidence-exhibits.css';

void React;

const GRAM_PRESETS = [5, 28, 50, 280, 500] as const;

type SentencingLens = 'thresholds' | 'custody' | 'comparators';

function formatManifestState(state: CoverageCellState): {
  readonly label: string;
  readonly className: string;
} {
  switch (state) {
    case 'published':
      return {
        label: 'Published (direct federal)',
        className: 'bs-rel-badge bs-rel-badge--observed',
      };
    case 'partial':
      return { label: 'Partial span', className: 'bs-rel-badge bs-rel-badge--observed' };
    case 'suppressed_small_cell':
      return { label: 'Suppressed (n < 10)', className: 'bs-rel-badge bs-rel-badge--gap' };
    case 'rights_gated':
      return { label: 'Held for written permission', className: 'bs-rel-badge bs-rel-badge--gap' };
    case 'not_measured':
      return { label: 'Not measured historically', className: 'bs-rel-badge bs-rel-badge--gap' };
    case 'not_yet_acquired':
      return {
        label: 'Archival gap (never interpolated)',
        className: 'bs-rel-badge bs-rel-badge--gap',
      };
  }
}

export function CocaineJurisdictionAndThresholdExhibit({
  exhibit,
}: {
  readonly exhibit: FrozenEvidenceExhibit<CocaineSentencingExhibitPayload>;
}) {
  const { payload } = exhibit;
  const [lens, setLens] = useState<SentencingLens>('thresholds');
  const [grams, setGrams] = useState<number>(28);
  const [custodyYear, setCustodyYear] = useState<number>(2023);
  const [usscFiscalYear, setUsscFiscalYear] = useState<number>(2024);

  const ruleEval = useMemo(() => {
    const crack1986 = evaluateCocaineStatutoryMinimum({
      regimeId: 'anti_drug_abuse_act_1986',
      form: 'crack',
      quantityGrams: grams,
    });
    const powder1986 = evaluateCocaineStatutoryMinimum({
      regimeId: 'anti_drug_abuse_act_1986',
      form: 'powder',
      quantityGrams: grams,
    });
    const crack2010 = evaluateCocaineStatutoryMinimum({
      regimeId: 'fair_sentencing_act_2010',
      form: 'crack',
      quantityGrams: grams,
    });
    const powder2010 = evaluateCocaineStatutoryMinimum({
      regimeId: 'fair_sentencing_act_2010',
      form: 'powder',
      quantityGrams: grams,
    });
    return { crack1986, powder1986, crack2010, powder2010 };
  }, [grams]);

  const activeCustody =
    payload.custodyHeadcountShares.find((row) => row.year === custodyYear) ??
    payload.custodyHeadcountShares.at(-1)!;
  const activeUssc =
    payload.usscQuickFacts.find((row) => row.fiscalYear === usscFiscalYear) ??
    payload.usscQuickFacts.at(-1)!;

  // Log-scaled horizontal ruler position for 1g..500g so 5g, 28g, 50g, 280g, 500g are all legible
  const gramToX = (g: number): number => {
    const clamped = Math.min(500, Math.max(1, g));
    const ratio = Math.log10(clamped) / Math.log10(500);
    return 44 + ratio * 532;
  };

  return (
    <article id="cocaine-sentencing" className="bs-rel-exhibit" aria-labelledby="cs-exhibit-title">
      <header className="bs-rel-head">
        <div className="bs-rel-kicker-row">
          <span className="bs-rel-kicker">
            Relational Evidence Exhibit · Law, Dockets & Custody
          </span>
          <span className="bs-rel-hash">
            21 U.S.C. 841 · USSC federal dockets · BJS state & federal custody
          </span>
        </div>
        <h2 id="cs-exhibit-title" className="bs-rel-title">
          {exhibit.title}
        </h2>
        <p className="bs-rel-subtitle">{exhibit.subtitle}</p>
      </header>

      <div className="bs-rel-lanes" role="note" aria-label="In-frame evidence lane key">
        <span className="bs-rel-lanes__title">Evidence lanes</span>
        <span className="bs-rel-badge bs-rel-badge--rule">
          <span className="bs-rel-swatch bs-rel-swatch--rule" aria-hidden="true" />
          Statute on paper (21 U.S.C. 841)
        </span>
        <span className="bs-rel-badge bs-rel-badge--observed">
          <span className="bs-rel-swatch bs-rel-swatch--observed" aria-hidden="true" />
          Observed BJS & USSC federal records
        </span>
        <span className="bs-rel-badge bs-rel-badge--study">
          <span className="bs-rel-swatch bs-rel-swatch--study" aria-hidden="true" />
          Scoped bunching & state decomposition
        </span>
        <span className="bs-rel-badge bs-rel-badge--gap">
          <span className="bs-rel-swatch bs-rel-swatch--gap" aria-hidden="true" />
          1987 to 2009 rate gap & n &lt; 10 suppression
        </span>
      </div>

      <p className="bs-rel-framing">{exhibit.framingNote}</p>

      <div className="bs-rel-toolbar">
        <div className="bs-rel-pills" role="tablist" aria-label="Sentencing exhibit lens">
          <button
            type="button"
            role="tab"
            aria-selected={lens === 'thresholds'}
            className={`bs-rel-pill ${lens === 'thresholds' ? 'is-active' : ''}`}
            onClick={() => setLens('thresholds')}
          >
            1. Two Pennies vs. Half a Kilogram (21 U.S.C. 841)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lens === 'custody'}
            className={`bs-rel-pill ${lens === 'custody' ? 'is-active' : ''}`}
            onClick={() => setLens('custody')}
          >
            2. Who Stood in Court & the 88% State Reality
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lens === 'comparators'}
            className={`bs-rel-pill ${lens === 'comparators' ? 'is-active' : ''}`}
            onClick={() => setLens('comparators')}
          >
            3. State Drug Laws, Charging Cliffs & Coverage
          </button>
        </div>
      </div>

      {lens === 'thresholds' ? (
        <div className="bs-rel-grid">
          <div className="bs-rel-plate bs-rel-plate--blueprint">
            <div className="bs-rel-plate__head">
              <span className="bs-rel-plate__label">Quantity Input: {grams} grams</span>
              <span className="bs-rel-badge bs-rel-badge--rule">Statute on paper</span>
            </div>

            <p className="bs-rel-study__body">
              From 1986 to 2010, 5 grams of crack cocaine (about two pennies in weight, a street
              retail amount policed heavily in Black neighborhoods) triggered the same 5-year
              federal mandatory prison floor as 500 grams (half a kilogram) of powder cocaine. The
              2010 Fair Sentencing Act moved the crack trigger to 28 grams (an 18-to-1 penalty
              rather than 1-to-1), and prisoners sentenced before August 2010 waited until December
              2018 for retroactive relief.
            </p>

            <div className="bs-rel-pills" aria-label="Statutory threshold presets">
              {GRAM_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`bs-rel-pill ${grams === preset ? 'is-active' : ''}`}
                  onClick={() => setGrams(preset)}
                >
                  {preset}g
                </button>
              ))}
            </div>

            <div className="bs-rel-slider-row">
              <label htmlFor="cs-gram-slider" className="bs-rel-slider-label">
                <span>1g</span>
                <span>Baseline first-offense mass ({grams}g)</span>
                <span>500g</span>
              </label>
              <input
                id="cs-gram-slider"
                className="bs-rel-range"
                type="range"
                min={1}
                max={500}
                step={1}
                value={grams}
                onChange={(event) => setGrams(Number(event.target.value))}
              />
            </div>

            <div className="bs-rel-kpis">
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">1986 Act · Crack ({grams}g)</span>
                <span className="bs-rel-kpi__value bs-rel-kpi__value--accent">
                  {ruleEval.crack1986.mandatoryMinimumMonths} mo
                </span>
                <span className="bs-rel-kpi__sub">5g = 60 mo · 50g = 120 mo (100:1)</span>
              </div>
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">1986 Act · Powder ({grams}g)</span>
                <span className="bs-rel-kpi__value">
                  {ruleEval.powder1986.mandatoryMinimumMonths} mo
                </span>
                <span className="bs-rel-kpi__sub">500g = 60 mo · 5,000g = 120 mo</span>
              </div>
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">2010 FSA · Crack ({grams}g)</span>
                <span className="bs-rel-kpi__value bs-rel-kpi__value--accent">
                  {ruleEval.crack2010.mandatoryMinimumMonths} mo
                </span>
                <span className="bs-rel-kpi__sub">28g = 60 mo · 280g = 120 mo (17.86:1)</span>
              </div>
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">2018 First Step Act sec. 404</span>
                <span className="bs-rel-kpi__value">Retroactive</span>
                <span className="bs-rel-kpi__sub">
                  Applies 28g/280g triggers to pre-Aug. 2010 federal sentences
                </span>
              </div>
            </div>
          </div>

          <div className="bs-rel-plate bs-rel-plate--blueprint">
            <div className="bs-rel-plate__head">
              <span className="bs-rel-plate__label">
                2D Ruled Statutory Mass Calibration (Log Scale 1g to 500g · No Simulated 3D Volume)
              </span>
              <span className="bs-rel-badge bs-rel-badge--rule">21 U.S.C. 841(b)(1)</span>
            </div>

            <svg
              className="bs-rel-svg"
              viewBox="0 0 620 185"
              role="img"
              aria-label="Two-dimensional ruled statutory gram threshold scale comparing 1986 and 2010 federal crack and powder mandatory minimums"
            >
              <line
                x1={44}
                y1={56}
                x2={576}
                y2={56}
                stroke="var(--ds-border-control)"
                strokeWidth={2}
              />
              <line
                x1={44}
                y1={116}
                x2={576}
                y2={116}
                stroke="var(--ds-border-control)"
                strokeWidth={2}
              />
              <text
                x={44}
                y={38}
                fontSize="10"
                fontFamily="var(--ds-font-mono), monospace"
                fill="var(--ds-ink)"
              >
                1986 Anti-Drug Abuse Act (Pub. L. 99-570 · 100:1): Crack 5g (5 yr) / 50g (10 yr)
              </text>
              <text
                x={44}
                y={98}
                fontSize="10"
                fontFamily="var(--ds-font-mono), monospace"
                fill="var(--ds-ink)"
              >
                2010 Fair Sentencing Act (Pub. L. 111-220 · 18:1): Crack 28g (5 yr) / 280g (10 yr) ·
                Powder 500g (5 yr)
              </text>

              {GRAM_PRESETS.map((tick) => {
                const tx = gramToX(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={tx}
                      y1={46}
                      x2={tx}
                      y2={132}
                      stroke="var(--ds-border)"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={tx}
                      cy={56}
                      r={tick === 5 || tick === 50 || tick === 500 ? 5 : 3}
                      fill={tick === 5 || tick === 50 ? 'var(--ds-accent)' : 'var(--ds-ink-muted)'}
                    />
                    <circle
                      cx={tx}
                      cy={116}
                      r={tick === 28 || tick === 280 || tick === 500 ? 5 : 3}
                      fill={
                        tick === 28 || tick === 280 ? 'var(--ds-accent)' : 'var(--ds-ink-muted)'
                      }
                    />
                    <text
                      x={tx}
                      y={152}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="var(--ds-font-mono), monospace"
                      fill="var(--ds-ink)"
                    >
                      {tick}g
                    </text>
                  </g>
                );
              })}

              <line
                x1={gramToX(grams)}
                y1={24}
                x2={gramToX(grams)}
                y2={138}
                stroke="var(--ds-accent)"
                strokeWidth={2.5}
              />
              <text
                x={Math.min(560, Math.max(60, gramToX(grams)))}
                y={172}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--ds-font-mono), monospace"
                fill="var(--ds-accent)"
              >
                Selected: {grams}g
              </text>
            </svg>

            <div className="bs-rel-table-wrap">
              <table className="bs-rel-table">
                <thead>
                  <tr>
                    <th scope="col" className="bs-rel-num">
                      Quantity
                    </th>
                    <th scope="col" className="bs-rel-num">
                      1986 Crack Floor
                    </th>
                    <th scope="col" className="bs-rel-num">
                      2010 Crack Floor
                    </th>
                    <th scope="col" className="bs-rel-num">
                      Powder Floor (1986 & 2010)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {payload.statutoryCliffs.map((row) => (
                    <tr key={row.quantityGrams}>
                      <td className="bs-rel-num">{row.quantityGrams.toLocaleString('en-US')}g</td>
                      <td className="bs-rel-num">{row.crack1986Months} mo</td>
                      <td className="bs-rel-num">{row.crack2010Months} mo</td>
                      <td className="bs-rel-num">{row.powder2010Months} mo</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {lens === 'custody' ? (
        <div className="bs-rel-grid">
          <div className="bs-rel-plate">
            <div className="bs-rel-plate__head">
              <span className="bs-rel-plate__label">
                BJS Prisoners Under Correctional Authority ({activeCustody.year})
              </span>
              <div className="bs-rel-pills">
                {payload.custodyHeadcountShares.map((row) => (
                  <button
                    key={row.year}
                    type="button"
                    className={`bs-rel-pill ${custodyYear === row.year ? 'is-active' : ''}`}
                    onClick={() => setCustodyYear(row.year)}
                  >
                    {row.year}
                  </button>
                ))}
              </div>
            </div>

            <div className="bs-rel-kpis">
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">State prisons ({activeCustody.year})</span>
                <span className="bs-rel-kpi__value">{activeCustody.stateSharePct.toFixed(2)}%</span>
                <span className="bs-rel-kpi__sub">
                  {activeCustody.stateTotal.toLocaleString('en-US')} prisoners (
                  {activeCustody.stateShareOfBlackPrisonersPct}% of Black prisoners)
                </span>
              </div>
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">Federal BOP ({activeCustody.year})</span>
                <span className="bs-rel-kpi__value bs-rel-kpi__value--accent">
                  {activeCustody.federalSharePct.toFixed(2)}%
                </span>
                <span className="bs-rel-kpi__sub">
                  {activeCustody.federalTotal.toLocaleString('en-US')} prisoners (
                  {activeCustody.federalShareOfBlackPrisonersPct}% of Black prisoners)
                </span>
              </div>
            </div>

            <p className="bs-rel-study__body">
              Nearly nine in ten imprisoned Black Americans (
              {activeCustody.stateShareOfBlackPrisonersPct}% in {activeCustody.year}, or{' '}
              {activeCustody.stateBlack.toLocaleString('en-US')} people vs.{' '}
              {activeCustody.federalBlack.toLocaleString('en-US')} in federal custody) sit in state
              prisons, which is why federal crack reform alone left most incarcerated Black families
              untouched.
            </p>

            <div className="bs-rel-plate bs-rel-plate--gap">
              <span className="bs-rel-plate__label">Archival Gap & Vintage Seam</span>
              <p className="bs-rel-study__body">
                1926 to 1986 BJS series track Black share of admissions; 1987 to 2009 annual
                national per-race imprisonment rates are unacquired and never interpolated; 2010 to
                2012 CSAT rates use all-ages denominators before 2013 to 2023 Table 6 adult (18+)
                rates.
              </p>
            </div>
          </div>

          <div className="bs-rel-plate">
            <div className="bs-rel-plate__head">
              <span className="bs-rel-plate__label">
                USSC Federal Trafficking Quick Facts (FY{activeUssc.fiscalYear})
              </span>
              <div className="bs-rel-pills">
                {[2013, 2016, 2018, 2020, 2022, 2023, 2024, 2025].map((fy) => (
                  <button
                    key={fy}
                    type="button"
                    className={`bs-rel-pill ${usscFiscalYear === fy ? 'is-active' : ''}`}
                    onClick={() => setUsscFiscalYear(fy)}
                  >
                    FY{String(fy).slice(2)}
                  </button>
                ))}
              </div>
            </div>

            <div className="bs-rel-kpis">
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">Avg. crack sentence</span>
                <span className="bs-rel-kpi__value bs-rel-kpi__value--accent">
                  {activeUssc.crackAverageSentenceMonths} mo
                </span>
                <span className="bs-rel-kpi__sub">
                  Powder avg:{' '}
                  {activeUssc.powderAverageSentenceMonths !== null
                    ? `${activeUssc.powderAverageSentenceMonths} mo`
                    : 'Not in FY13 Quick Facts'}
                </span>
              </div>
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">Black share of crack docket</span>
                <span className="bs-rel-kpi__value">
                  {activeUssc.crackBlackDefendantSharePct !== null
                    ? `${activeUssc.crackBlackDefendantSharePct}%`
                    : 'Not printed'}
                </span>
                <span className="bs-rel-kpi__sub">
                  Post-Booker (2005+) advisory guidelines; USSG 1B1.3 mixture weight != STATMIN
                </span>
              </div>
            </div>

            <p className="bs-rel-study__body">
              Black defendants made up three-quarters to four-fifths of sentenced federal crack
              cases across reported years. Post-2014 monthly averages look close only because an
              18-to-1 statute still gives ounce-level crack cases the same mandatory floor as
              half-kilogram powder cases.
            </p>

            <div className="bs-rel-table-wrap">
              <table className="bs-rel-table">
                <thead>
                  <tr>
                    <th scope="col">Year</th>
                    <th scope="col" className="bs-rel-num">
                      Federal Adult Rate
                    </th>
                    <th scope="col" className="bs-rel-num">
                      State Adult Rate
                    </th>
                    <th scope="col" className="bs-rel-num">
                      Black Adult Rate
                    </th>
                    <th scope="col" className="bs-rel-num">
                      White Adult Rate
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {payload.adultImprisonmentRates2013To2023
                    .filter((r) => [2013, 2016, 2019, 2020, 2022, 2023].includes(r.year))
                    .map((r) => (
                      <tr key={r.year}>
                        <td>{r.year}</td>
                        <td className="bs-rel-num">{r.federalPer100kAdults} / 100k</td>
                        <td className="bs-rel-num">{r.statePer100kAdults} / 100k</td>
                        <td className="bs-rel-num">
                          {r.blackPer100kAdults.toLocaleString('en-US')} / 100k
                        </td>
                        <td className="bs-rel-num">{r.whitePer100kAdults} / 100k</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {lens === 'comparators' ? (
        <div className="bs-rel-plate">
          <div className="bs-rel-plate__head">
            <span className="bs-rel-plate__label">
              How State Drug Codes & Prosecutorial Charging Cliffs Compare
            </span>
          </div>
          <p className="bs-rel-study__body">
            States followed distinct statutory rules. New York&apos;s 1973 Rockefeller Drug Laws
            punished crack and powder at a 1-to-1 weight ratio under severe mandatory floors, while
            California kept a steeper prison triad for cocaine base until 2015. In federal courts,
            Tuttle (2026) finds that after Congress moved the 10-year crack floor to 280 grams in
            2010, recorded weights bunched disproportionately just above 280 grams for Black
            defendants.
          </p>
          <div className="bs-rel-table-wrap">
            <table className="bs-rel-table">
              <thead>
                <tr>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Regime / Seam</th>
                  <th scope="col">Statutory Rule or Administrative Reporting Boundary</th>
                </tr>
              </thead>
              <tbody>
                {payload.jurisdictionComparators.map((comp) => (
                  <tr key={comp.id}>
                    <td>{comp.jurisdictionLabel}</td>
                    <td>{comp.ratioOrCaveatBadge}</td>
                    <td>
                      {comp.ruleSummary} ({comp.citation})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bs-rel-studies">
            {exhibit.studies.map((study) => (
              <div key={study.id} className="bs-rel-study">
                <span className="bs-rel-badge bs-rel-badge--study">
                  {study.clearsCausalGate
                    ? 'Quasi-experimental bunching design (federal docket)'
                    : 'Descriptive state admissions decomposition (non-causal)'}
                </span>
                <h3 className="bs-rel-study__title">{study.title}</h3>
                <span className="bs-rel-study__meta">{study.citationShort}</span>
                <p className="bs-rel-study__body">{study.treatmentSummary}.</p>
                <p className="bs-rel-study__limit">
                  <strong>Scope boundary:</strong> {study.limitations[0]} Rival context:{' '}
                  {study.rivalContextNote}
                </p>
              </div>
            ))}
          </div>

          <div className="bs-rel-manifest">
            {exhibit.expectedManifestCells.map((cellKey) => {
              const state = exhibit.coverageManifest.cells[cellKey] ?? 'not_yet_acquired';
              const badge = formatManifestState(state);
              const note = exhibit.coverageManifest.notes?.[cellKey];
              return (
                <div key={cellKey} className="bs-rel-manifest__cell">
                  <span className={badge.className}>{badge.label}</span>
                  <span className="bs-rel-manifest__key">{cellKey}</span>
                  {note ? <span className="bs-rel-manifest__note">{note}</span> : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <footer className="bs-rel-citations" aria-label="Cocaine sentencing exhibit sources">
        <span className="bs-rel-citations__title">
          Primary Public Records & Peer-Reviewed DOIs · Snapshot {exhibit.contentHash.slice(0, 12)}{' '}
          ({(exhibit.uncompressedBytes / 1024).toFixed(1)} KB)
        </span>
        <ul className="bs-rel-citations__list">
          {exhibit.citations.map((cite) => (
            <li key={cite.id}>
              <a href={cite.url} target="_blank" rel="noopener noreferrer" className="bs-rel-link">
                {cite.label}
              </a>{' '}
              ({cite.citationKind === 'primary_public_record' ? 'Open public record' : 'DOI'})
            </li>
          ))}
        </ul>
      </footer>
    </article>
  );
}
