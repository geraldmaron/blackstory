/**
 * Deterministic statutory-mechanic calculator for federal cocaine mandatory minimums
 * under 21 U.S.C. 841(b)(1)(A) and (b)(1)(B).
 *
 * Epistemic lane: `statutory_rule` (docs/methodology/juxtaposition-not-causation.md).
 * Computes only the written statutory floor for a baseline first offense without prior
 * felony drug enhancements, safety-valve relief, or death/serious-bodily-injury enhancements.
 * Never asserts empirical causation or observed sentence outcomes.
 */

export type CocaineForm = 'crack' | 'powder';

export type CocaineStatuteRegimeId =
  'anti_drug_abuse_act_1986' | 'fair_sentencing_act_2010' | 'first_step_act_2018';

export type CocaineStatuteRegime = {
  readonly id: CocaineStatuteRegimeId;
  readonly statuteName: string;
  readonly publicLaw: string;
  readonly effectiveDate: string;
  readonly citation: string;
  readonly sourceUrl: string;
  readonly fiveYearTriggerGrams: Readonly<Record<CocaineForm, number>>;
  readonly tenYearTriggerGrams: Readonly<Record<CocaineForm, number>>;
  readonly retroactiveToPre2010: boolean;
  readonly nominalRatioLabel: string;
};

export const COCAINE_STATUTE_REGIMES: Readonly<
  Record<CocaineStatuteRegimeId, CocaineStatuteRegime>
> = Object.freeze({
  anti_drug_abuse_act_1986: Object.freeze({
    id: 'anti_drug_abuse_act_1986',
    statuteName: 'Anti-Drug Abuse Act of 1986',
    publicLaw: 'Pub. L. 99-570',
    effectiveDate: '1986-10-27',
    citation: 'Anti-Drug Abuse Act of 1986, Pub. L. 99-570, 100 Stat. 3207; 21 U.S.C. 841(b)(1)',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-100/pdf/STATUTE-100-Pg3207.pdf',
    fiveYearTriggerGrams: Object.freeze({ crack: 5, powder: 500 }),
    tenYearTriggerGrams: Object.freeze({ crack: 50, powder: 5000 }),
    retroactiveToPre2010: false,
    nominalRatioLabel: '100:1',
  }),
  fair_sentencing_act_2010: Object.freeze({
    id: 'fair_sentencing_act_2010',
    statuteName: 'Fair Sentencing Act of 2010',
    publicLaw: 'Pub. L. 111-220',
    effectiveDate: '2010-08-03',
    citation: 'Fair Sentencing Act of 2010, Pub. L. 111-220, 124 Stat. 2372; 21 U.S.C. 841(b)(1)',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-124/pdf/STATUTE-124-Pg2372.pdf',
    fiveYearTriggerGrams: Object.freeze({ crack: 28, powder: 500 }),
    tenYearTriggerGrams: Object.freeze({ crack: 280, powder: 5000 }),
    retroactiveToPre2010: false,
    nominalRatioLabel: '18:1',
  }),
  first_step_act_2018: Object.freeze({
    id: 'first_step_act_2018',
    statuteName: 'First Step Act of 2018 (Section 404)',
    publicLaw: 'Pub. L. 115-391',
    effectiveDate: '2018-12-21',
    citation:
      'First Step Act of 2018, Pub. L. 115-391, 132 Stat. 5194, sec. 404; 21 U.S.C. 841(b)(1)',
    sourceUrl: 'https://www.govinfo.gov/content/pkg/STATUTE-132/pdf/STATUTE-132-Pg5194.pdf',
    fiveYearTriggerGrams: Object.freeze({ crack: 28, powder: 500 }),
    tenYearTriggerGrams: Object.freeze({ crack: 280, powder: 5000 }),
    retroactiveToPre2010: true,
    nominalRatioLabel: '18:1 (retroactive)',
  }),
});

export type StatutoryCocaineMinimumResult = {
  readonly status: 'statutory_rule';
  readonly regimeId: CocaineStatuteRegimeId;
  readonly statuteName: string;
  readonly citation: string;
  readonly sourceUrl: string;
  readonly form: CocaineForm;
  readonly quantityGrams: number;
  readonly mandatoryMinimumMonths: 0 | 60 | 120;
  readonly triggeredTier: 'none' | 'five_year_b1B' | 'ten_year_b1A';
  readonly fiveYearTriggerGrams: number;
  readonly tenYearTriggerGrams: number;
  readonly exactPowderToCrackRatio: number;
  readonly nominalRatioLabel: string;
  readonly equivalentPowderGramsForSameTier: number;
  readonly formula: string;
  readonly scopeNote: string;
};

const SCOPE_NOTE =
  'Deterministic federal statutory floor under 21 U.S.C. 841(b)(1) for a baseline first offense without prior felony drug enhancements, safety-valve relief, or death/serious-injury enhancements. Does not model U.S. Sentencing Guidelines ranges, judicial departures, prosecutorial charging discretion, or state sentencing systems.';

export function evaluateCocaineStatutoryMinimum(input: {
  readonly regimeId: CocaineStatuteRegimeId;
  readonly form: CocaineForm;
  readonly quantityGrams: number;
}): StatutoryCocaineMinimumResult {
  if (!Number.isFinite(input.quantityGrams) || input.quantityGrams < 0) {
    throw new Error('quantityGrams must be a finite non-negative number');
  }

  const regime = COCAINE_STATUTE_REGIMES[input.regimeId];
  const fiveYear = regime.fiveYearTriggerGrams[input.form];
  const tenYear = regime.tenYearTriggerGrams[input.form];
  const exactRatio = Number(
    (regime.fiveYearTriggerGrams.powder / regime.fiveYearTriggerGrams.crack).toFixed(2),
  );

  let mandatoryMinimumMonths: 0 | 60 | 120 = 0;
  let triggeredTier: 'none' | 'five_year_b1B' | 'ten_year_b1A' = 'none';
  if (input.quantityGrams >= tenYear) {
    mandatoryMinimumMonths = 120;
    triggeredTier = 'ten_year_b1A';
  } else if (input.quantityGrams >= fiveYear) {
    mandatoryMinimumMonths = 60;
    triggeredTier = 'five_year_b1B';
  }

  const equivalentPowderGramsForSameTier =
    input.form === 'crack'
      ? Number(
          (
            input.quantityGrams *
            (regime.fiveYearTriggerGrams.powder / regime.fiveYearTriggerGrams.crack)
          ).toFixed(2),
        )
      : input.quantityGrams;

  return Object.freeze({
    status: 'statutory_rule',
    regimeId: regime.id,
    statuteName: regime.statuteName,
    citation: regime.citation,
    sourceUrl: regime.sourceUrl,
    form: input.form,
    quantityGrams: input.quantityGrams,
    mandatoryMinimumMonths,
    triggeredTier,
    fiveYearTriggerGrams: fiveYear,
    tenYearTriggerGrams: tenYear,
    exactPowderToCrackRatio: exactRatio,
    nominalRatioLabel: regime.nominalRatioLabel,
    equivalentPowderGramsForSameTier,
    formula: `21 U.S.C. 841(b)(1) [${regime.publicLaw}]: ${input.form} ${input.quantityGrams}g vs triggers (${fiveYear}g -> 60m, ${tenYear}g -> 120m)`,
    scopeNote: SCOPE_NOTE,
  });
}

export type StatutoryComparisonRow = {
  readonly quantityGrams: number;
  readonly crack1986Months: 0 | 60 | 120;
  readonly powder1986Months: 0 | 60 | 120;
  readonly crack2010Months: 0 | 60 | 120;
  readonly powder2010Months: 0 | 60 | 120;
  readonly delta1986CrackMinusPowderMonths: number;
  readonly delta2010CrackMinusPowderMonths: number;
};

/** Compare crack vs. powder statutory floors across the 1986 and 2010 federal thresholds. */
export function compareCocaineStatutoryFloors(
  quantitiesGrams: readonly number[] = [5, 28, 50, 280, 500],
): readonly StatutoryComparisonRow[] {
  return Object.freeze(
    quantitiesGrams.map((quantityGrams) => {
      const crack1986 = evaluateCocaineStatutoryMinimum({
        regimeId: 'anti_drug_abuse_act_1986',
        form: 'crack',
        quantityGrams,
      });
      const powder1986 = evaluateCocaineStatutoryMinimum({
        regimeId: 'anti_drug_abuse_act_1986',
        form: 'powder',
        quantityGrams,
      });
      const crack2010 = evaluateCocaineStatutoryMinimum({
        regimeId: 'fair_sentencing_act_2010',
        form: 'crack',
        quantityGrams,
      });
      const powder2010 = evaluateCocaineStatutoryMinimum({
        regimeId: 'fair_sentencing_act_2010',
        form: 'powder',
        quantityGrams,
      });

      return Object.freeze({
        quantityGrams,
        crack1986Months: crack1986.mandatoryMinimumMonths,
        powder1986Months: powder1986.mandatoryMinimumMonths,
        crack2010Months: crack2010.mandatoryMinimumMonths,
        powder2010Months: powder2010.mandatoryMinimumMonths,
        delta1986CrackMinusPowderMonths:
          crack1986.mandatoryMinimumMonths - powder1986.mandatoryMinimumMonths,
        delta2010CrackMinusPowderMonths:
          crack2010.mandatoryMinimumMonths - powder2010.mandatoryMinimumMonths,
      });
    }),
  );
}
