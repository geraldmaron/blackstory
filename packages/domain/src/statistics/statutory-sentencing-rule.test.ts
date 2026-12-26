import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  compareCocaineStatutoryFloors,
  evaluateCocaineStatutoryMinimum,
} from './statutory-sentencing-rule.js';

describe('evaluateCocaineStatutoryMinimum (21 U.S.C. 841 statutory_rule)', () => {
  it('computes 1986 Anti-Drug Abuse Act 100:1 statutory triggers accurately', () => {
    const crack5g = evaluateCocaineStatutoryMinimum({
      regimeId: 'anti_drug_abuse_act_1986',
      form: 'crack',
      quantityGrams: 5,
    });
    const powder5g = evaluateCocaineStatutoryMinimum({
      regimeId: 'anti_drug_abuse_act_1986',
      form: 'powder',
      quantityGrams: 5,
    });
    const crack50g = evaluateCocaineStatutoryMinimum({
      regimeId: 'anti_drug_abuse_act_1986',
      form: 'crack',
      quantityGrams: 50,
    });

    assert.equal(crack5g.status, 'statutory_rule');
    assert.equal(crack5g.mandatoryMinimumMonths, 60);
    assert.equal(crack5g.exactPowderToCrackRatio, 100);
    assert.equal(crack5g.equivalentPowderGramsForSameTier, 500);
    assert.equal(powder5g.mandatoryMinimumMonths, 0);
    assert.equal(crack50g.mandatoryMinimumMonths, 120);
    assert.equal(crack50g.triggeredTier, 'ten_year_b1A');
  });

  it('shows that 28g crack still triggers a 60-month floor after the 2010 Fair Sentencing Act', () => {
    const crack28g = evaluateCocaineStatutoryMinimum({
      regimeId: 'fair_sentencing_act_2010',
      form: 'crack',
      quantityGrams: 28,
    });
    const crack27g = evaluateCocaineStatutoryMinimum({
      regimeId: 'fair_sentencing_act_2010',
      form: 'crack',
      quantityGrams: 27,
    });
    const powder28g = evaluateCocaineStatutoryMinimum({
      regimeId: 'fair_sentencing_act_2010',
      form: 'powder',
      quantityGrams: 28,
    });

    assert.equal(crack28g.mandatoryMinimumMonths, 60);
    assert.equal(crack28g.exactPowderToCrackRatio, 17.86);
    assert.equal(crack27g.mandatoryMinimumMonths, 0);
    assert.equal(powder28g.mandatoryMinimumMonths, 0);
  });

  it('compares canonical quantities across 1986 and 2010 statutes', () => {
    const rows = compareCocaineStatutoryFloors([5, 28, 50, 280, 500]);
    assert.equal(rows.length, 5);
    assert.equal(rows[0]?.delta1986CrackMinusPowderMonths, 60);
    assert.equal(rows[0]?.delta2010CrackMinusPowderMonths, 0);
    assert.equal(rows[1]?.delta2010CrackMinusPowderMonths, 60);
    assert.equal(rows[2]?.crack1986Months, 120);
    assert.equal(rows[2]?.crack2010Months, 60);
    assert.equal(rows[4]?.powder1986Months, 60);
    assert.equal(rows[4]?.powder2010Months, 60);
  });

  it('rejects negative or non-finite quantities', () => {
    assert.throws(
      () =>
        evaluateCocaineStatutoryMinimum({
          regimeId: 'fair_sentencing_act_2010',
          form: 'crack',
          quantityGrams: -1,
        }),
      /non-negative/,
    );
  });
});
