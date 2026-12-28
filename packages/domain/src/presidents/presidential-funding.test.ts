import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ED_HBCU_APPROPRIATIONS_2016_2024,
  FISCAL_REGIMES,
  NCSES_HBCU_OBLIGATIONS_2008_2024,
  PRESIDENTIAL_SCORECARDS,
  formatUsdCompact,
  getAllFiscalSlugs,
  getFiscalRegimeMeta,
  getPresidentialFiscalLedger,
  listModernComparableAdministrations,
} from './index.js';

const ALLOWED_T1_T2_HOSTS = new Set([
  'www.ed.gov',
  'ed.gov',
  'www.govinfo.gov',
  'govinfo.gov',
  'ncses.nsf.gov',
  'www.archives.gov',
  'archives.gov',
  'www.whitehouse.gov',
  'www.federalregister.gov',
  'www.congress.gov',
]);

describe('presidential-funding ledger (P-02 Evidence Honesty)', () => {
  it('assigns a period-honest fiscal regime to all 45 presidents matching PRESIDENTIAL_SCORECARDS', () => {
    const scorecardSlugs = new Set(PRESIDENTIAL_SCORECARDS.map((p) => p.slug));
    const fiscalSlugs = new Set(getAllFiscalSlugs());
    assert.equal(fiscalSlugs.size, 45);
    for (const slug of scorecardSlugs) {
      assert.ok(fiscalSlugs.has(slug), `Missing fiscal regime for ${slug}`);
      const ledger = getPresidentialFiscalLedger(slug);
      assert.ok(ledger, `Ledger undefined for ${slug}`);
      assert.ok(FISCAL_REGIMES[ledger.regime], `Invalid regime for ${slug}`);
      assert.deepEqual(getFiscalRegimeMeta(ledger.regime), ledger.regimeMeta);
    }
  });

  it('never allows pre-1965 regimes into the modern dollar comparison leaderboard', () => {
    const comparable = listModernComparableAdministrations();
    assert.ok(comparable.length >= 4);
    for (const row of comparable) {
      const ledger = getPresidentialFiscalLedger(row.slug);
      assert.equal(ledger?.regime, 'modern_hbcu_audited');
      assert.equal(ledger?.regimeMeta.allowsDollarComparison, true);
    }

    const washington = getPresidentialFiscalLedger('george-washington');
    assert.equal(washington?.regime, 'structurally_excluded');
    assert.equal(washington?.regimeMeta.allowsDollarComparison, false);
    assert.equal(washington?.annualizedNcsesRealUsd, undefined);
    assert.equal(washington?.annualizedEdBaselineRealUsd, undefined);
  });

  it('strictly isolates emergency HEERF and Capital Financing debt discharge from recurring ED Title III baselines', () => {
    const biden = getPresidentialFiscalLedger('joe-biden');
    assert.ok(biden);
    assert.ok((biden.annualizedEdBaselineRealUsd ?? 0) > 400_000_000);
    assert.ok(
      (biden.annualizedEdBaselineRealUsd ?? 0) < 600_000_000,
      'Recurring baseline must not absorb $2.7B ARP HEERF or $1.6B debt discharge',
    );
    assert.ok(biden.isolatedEmergencyRealUsd > 3_000_000_000);
    assert.ok(biden.isolatedDebtDischargeRealUsd > 1_800_000_000);

    const trump = getPresidentialFiscalLedger('donald-trump');
    assert.ok(trump);
    assert.ok((trump.annualizedEdBaselineRealUsd ?? 0) > 400_000_000);
    assert.ok(
      (trump.annualizedEdBaselineRealUsd ?? 0) < 500_000_000,
      'Recurring baseline must not absorb $562M CARES Act HEERF I',
    );
    assert.ok(trump.isolatedEmergencyRealUsd > 600_000_000);
  });

  it('tracks enacted-by vs executed-by attribution on FY transition and debt discharge rows', () => {
    const discharge = ED_HBCU_APPROPRIATIONS_2016_2024.find(
      (r) => r.programCode === 'ed_hbcu_capital_financing_discharge',
    );
    assert.ok(discharge);
    assert.equal(discharge.enactedBySlug, 'donald-trump');
    assert.equal(discharge.executedBySlug, 'joe-biden');
    assert.equal(discharge.streamClass, 'debt_discharge_or_capital');
  });

  it('cites only T1/T2 primary federal hosts and contains zero em dashes in copy', () => {
    for (const row of NCSES_HBCU_OBLIGATIONS_2008_2024) {
      const host = new URL(row.sourceUrl).hostname;
      assert.ok(ALLOWED_T1_T2_HOSTS.has(host), `Non-T1/T2 host: ${host}`);
      assert.ok(!row.sourceLabel.includes('—'), 'Em dash in NCSES label');
    }
    for (const row of ED_HBCU_APPROPRIATIONS_2016_2024) {
      const host = new URL(row.sourceUrl).hostname;
      assert.ok(ALLOWED_T1_T2_HOSTS.has(host), `Non-T1/T2 host: ${host}`);
      assert.ok(!row.sourceLabel.includes('—'), 'Em dash in ED sourceLabel');
      assert.ok(!row.note.includes('—'), 'Em dash in ED note');
    }
    for (const row of listModernComparableAdministrations()) {
      assert.ok(!row.label.includes('—'), `Em dash in modern label for ${row.slug}`);
      assert.ok(!row.span.includes('—'), `Em dash in modern span for ${row.slug}`);
      assert.ok(!row.attributionNote.includes('—'), `Em dash in attributionNote for ${row.slug}`);
    }
    for (const slug of getAllFiscalSlugs()) {
      const ledger = getPresidentialFiscalLedger(slug)!;
      assert.ok(!ledger.coverageNote.includes('—'), `Em dash in coverageNote for ${slug}`);
      assert.ok(!ledger.regimeMeta.label.includes('—'), 'Em dash in regimeMeta.label');
      assert.ok(!ledger.regimeMeta.span.includes('—'), 'Em dash in regimeMeta.span');
      assert.ok(!ledger.regimeMeta.badgeLabel.includes('—'), 'Em dash in regimeMeta.badgeLabel');
      assert.ok(!ledger.regimeMeta.methodologyNote.includes('—'), 'Em dash in methodologyNote');
      for (const m of ledger.milestones) {
        const host = new URL(m.sourceUrl).hostname;
        assert.ok(ALLOWED_T1_T2_HOSTS.has(host), `Non-T1/T2 milestone host: ${host}`);
        assert.ok(!m.title.includes('—'), `Em dash in milestone title for ${slug}`);
        assert.ok(!m.role.includes('—'), `Em dash in milestone role for ${slug}`);
        assert.ok(!m.detail.includes('—'), `Em dash in milestone detail for ${slug}`);
        assert.ok(!m.sourceLabel.includes('—'), `Em dash in milestone sourceLabel for ${slug}`);
      }
    }
  });

  it('formats USD compactly for display', () => {
    assert.equal(formatUsdCompact(1_600_000_000), '$1.60B');
    assert.equal(formatUsdCompact(694_646_408), '$694.6M');
    assert.equal(formatUsdCompact(10_000), '$10K');
  });
});
