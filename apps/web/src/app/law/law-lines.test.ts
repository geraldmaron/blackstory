/**
 * The eight lines through the law: every key resolves against a fixture built from the published
 * ids, so a typo in `law-lines.ts` fails here; the `line` param filters, composes and is dropped
 * when unknown; a line with too few rows is not offered.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedLegalCatalog } from '../../lib/legal/public-source';
import type { LawRecordInput } from '../../lib/legal/public-law-records';
import { LAW_LINES, MIN_LINE_ROWS, offeredLines } from './law-lines';
import { lawRecordItems } from './law-records';
import { buildLawBrowseViewModel, lawBrowseHref } from './law-view-model';

const source = seedLegalCatalog();

/** The record ids the lines name, as published. The twelve snapshot slugs come from the seed. */
const RECORD_IDS = [
  'ent_law_missouri_compromise_1820',
  'ent_amistad_case_001',
  'ent_creole_case_001',
  'west_oregon_black_exclusion_laws_q39086930',
  'gap_compromise_of_1850',
  'ent_law_fugitive_slave_act_1850',
  'ent_law_indiana_constitution_1851_article_xiii',
  'ent_law_illinois_black_law_1853',
  'ent_law_kansas_nebraska_act_1854',
  'ent_anthony_burns_case_001',
  'ent_law_emancipation_proclamation_1863',
  'ent_law_freedmens_bureau_act_1865',
  'ent_law_virginia_racial_integrity_act_1924',
  'ent_law_reconstruction_act_1867',
  'gap_executive_order_11111',
  'ent_case_bailey_v_alabama_1911',
  'ent_case_batson_v_kentucky_1986',
  'ent_case_berea_college_v_kentucky_1908',
  'ent_case_bolling_v_sharpe_1954',
  'ent_case_boynton_v_virginia_1960',
  'ent_case_buchanan_v_warley_1917',
  'ent_case_civil_rights_cases_1883',
  'ent_case_cooper_v_aaron_1958',
  'ent_case_corrigan_v_buckley_1926',
  'ent_case_dred_scott_v_sandford_1857',
  'ent_case_gomillion_v_lightfoot_1960',
  'ent_case_green_v_new_kent_county_1968',
  'ent_case_griggs_v_duke_power_1971',
  'ent_case_guinn_v_united_states_1915',
  'ent_case_heart_of_atlanta_motel_v_us_1964',
  'ent_case_hernandez_v_texas_1954',
  'ent_case_jones_v_alfred_h_mayer_1968',
  'ent_case_katzenbach_v_mcclung_1964',
  'ent_case_loving_v_virginia_1967',
  'ent_case_mclaurin_v_oklahoma_state_regents_1950',
  'ent_case_milliken_v_bradley_1974',
  'ent_case_missouri_ex_rel_gaines_v_canada_1938',
  'ent_case_norris_v_alabama_1935',
  'ent_case_plessy_v_ferguson_1896',
  'ent_case_powell_v_alabama_1932',
  'ent_case_regents_uc_v_bakke_1978',
  'ent_case_runyon_v_mccrary_1976',
  'ent_case_shelley_v_kraemer_1948',
  'ent_case_sipuel_v_board_of_regents_1948',
  'ent_case_slaughterhouse_cases_1873',
  'ent_case_smith_v_allwright_1944',
  'ent_case_south_carolina_v_katzenbach_1966',
  'ent_case_swann_v_charlotte_mecklenburg_1971',
  'ent_case_sweatt_v_painter_1950',
  'ent_case_terry_v_adams_1953',
  'ent_case_us_v_cruikshank_1876',
  'ent_case_us_v_reese_1876',
  'ent_case_washington_v_davis_1976',
  'ent_law_anti_drug_abuse_act_1986',
  'ent_law_civil_rights_act_1866',
  'ent_law_civil_rights_act_1875',
  'ent_law_civil_rights_act_1957',
  'ent_law_civil_rights_act_1991',
  'ent_law_community_reinvestment_act_1977',
  'ent_law_enforcement_act_1870',
  'ent_law_executive_order_9981_1948',
  'ent_law_fair_labor_standards_act_1938',
  'ent_law_fair_sentencing_act_2010',
  'ent_law_home_owners_loan_act_1933',
  'ent_law_kansas_separate_schools_statute_1879',
  'ent_law_louisiana_separate_car_act_1890',
  'ent_law_massachusetts_school_integration_act_1855',
  'ent_law_mississippi_black_codes_1865',
  'ent_law_national_housing_act_1934',
  'ent_law_national_labor_relations_act_1935',
  'ent_law_new_york_constitution_1821_article_ii',
  'ent_law_new_york_law_against_discrimination_1945',
  'ent_law_oklahoma_grandfather_clause_1910',
  'ent_law_oklahoma_senate_bill_one_1907',
  'ent_law_pennsylvania_constitution_1838_article_iii',
  'ent_law_servicemens_readjustment_act_1944',
  'ent_law_social_security_act_1935',
  'ent_law_south_carolina_black_codes_1865',
  'ent_law_texas_poll_tax_amendment_1902',
  'ent_law_texas_white_primary_statute_1923',
  'gap_1890_land',
  'gap_briggs_v_elliott',
  'gap_browder_v_gayle',
  'gap_brown_ii',
  'gap_davis_v_county_school_board',
  'gap_executive_order_8802',
  'gap_grutter_v_bollinger',
  'gap_hobson_v_gardner',
];

const records: readonly LawRecordInput[] = RECORD_IDS.map((id) => ({
  id,
  kind: /_case_|^gap_(briggs|browder|brown|davis|grutter|hobson)/.test(id) ? 'case' : 'law',
  displayName: id,
  topicTags: [],
}));
const items = lawRecordItems(records, source.snapshots);
const catalogRows = [...source.snapshots.map((s) => ({ id: s.id, slug: s.slug })), ...items];

test('keys are unique within a line', () => {
  for (const line of LAW_LINES) {
    assert.equal(new Set(line.entries).size, line.entries.length, line.id);
  }
});

test('every key in every line resolves to a row', () => {
  const known = new Set(
    catalogRows.flatMap((row) => [row.id, 'slug' in row ? row.slug : undefined]),
  );
  for (const line of LAW_LINES) {
    for (const key of line.entries)
      assert.ok(known.has(key), `${line.id}: ${key} does not resolve`);
  }
  assert.equal(offeredLines(catalogRows).length, LAW_LINES.length);
});

test('an entity-id entry resolves to the snapshot row that covers that entity', () => {
  const rows = [
    'ent_case_bailey_v_alabama_1911',
    'ent_case_powell_v_alabama_1932',
    'ent_case_norris_v_alabama_1935',
  ].map((entityId, index) => ({
    id: `snap_${index}`,
    slug: `slug-${index}`,
    canonicalEntityId: entityId,
  }));
  const punishment = offeredLines(rows).find((line) => line.id === 'punishment');
  assert.deepEqual(punishment?.rowIds, ['snap_0', 'snap_1', 'snap_2']);
});

test('a line with fewer than three resolved rows is not offered; an unresolved key is skipped', () => {
  const some = catalogRows.filter((row) => row.id !== 'ent_case_dred_scott_v_sandford_1857');
  const first = offeredLines(some).find((line) => line.id === 'equal-protection');
  const whole = LAW_LINES.find((line) => line.id === 'equal-protection')!;
  assert.equal(first?.rowIds.length, whole.entries.length - 1);
  const two = catalogRows.filter((row) =>
    ['ent_case_bailey_v_alabama_1911', 'thirteenth-amendment'].includes(
      'slug' in row ? (row.slug ?? row.id) : row.id,
    ),
  );
  assert.equal(
    offeredLines(two).some((line) => line.id === 'punishment'),
    false,
  );
  assert.ok(MIN_LINE_ROWS === 3);
  assert.deepEqual(offeredLines([]), []);
});

test('line filters the chronology, composes with kind, and is dropped when unknown', () => {
  const whole = buildLawBrowseViewModel({}, source, items);
  assert.equal(whole.lines.length, LAW_LINES.length);
  assert.equal(whole.line, 'all');

  const vote = buildLawBrowseViewModel({ line: 'vote' }, source, items);
  assert.equal(vote.isFiltered, true);
  assert.equal(vote.totalMatched, whole.lines.find((l) => l.id === 'vote')!.count);
  assert.equal(vote.totalAvailable, whole.totalAvailable);
  assert.ok(vote.items.some((item) => item.slug === 'fifteenth-amendment'));
  assert.ok(vote.groups.length > 1, 'a line still cuts across the eras');

  const cases = buildLawBrowseViewModel({ line: 'vote', kind: 'case-record' }, source, items);
  assert.ok(cases.totalMatched > 0 && cases.totalMatched < vote.totalMatched);
  assert.ok(cases.items.every((item) => item.kind === 'case-record'));

  const unknown = buildLawBrowseViewModel({ line: 'nonsense' }, source, items);
  assert.equal(unknown.line, 'all');
  assert.equal(unknown.isFiltered, false);
  assert.equal(lawBrowseHref({ line: 'vote', sort: 'recent' }), '/law?line=vote&sort=recent');
});
