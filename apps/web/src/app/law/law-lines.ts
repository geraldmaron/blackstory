/**
 * Lines through the law: named, ordered paths through rows the catalog already holds, cutting
 * across the eras. A line orders entries the catalog already holds; it states no cause between
 * them, and its lede says only what the list covers. A key is a snapshot slug or an entity id; a
 * key that does not resolve (a record can be unpublished) is skipped.
 */

export type LawLine = {
  readonly id: string;
  readonly title: string;
  readonly lede: string;
  readonly entries: readonly string[];
};

export const LAW_LINES: readonly LawLine[] = [
  {
    id: 'slavery',
    title: 'Slavery and freedom',
    lede: 'Laws and cases on slavery and on where Black people could live free, from the Missouri Compromise in 1820 to the Thirteenth Amendment in 1865.',
    entries: [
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
      'ent_case_dred_scott_v_sandford_1857',
      'ent_law_emancipation_proclamation_1863',
      'ent_law_freedmens_bureau_act_1865',
      'thirteenth-amendment',
    ],
  },
  {
    id: 'equal-protection',
    title: 'Citizenship and equal protection',
    lede: 'From Dred Scott, which held that Black Americans could not be citizens, to the Fourteenth Amendment and the rulings that have read it since.',
    entries: [
      'ent_case_dred_scott_v_sandford_1857',
      'ent_law_civil_rights_act_1866',
      'fourteenth-amendment',
      '42-usc-1983',
      'ent_case_slaughterhouse_cases_1873',
      'ent_law_civil_rights_act_1875',
      'ent_case_us_v_cruikshank_1876',
      'ent_case_civil_rights_cases_1883',
      'ent_case_plessy_v_ferguson_1896',
      'ent_law_virginia_racial_integrity_act_1924',
      'ent_case_hernandez_v_texas_1954',
      'brown-v-board-of-education',
      'ent_case_bolling_v_sharpe_1954',
      'ent_case_loving_v_virginia_1967',
      'ent_case_washington_v_davis_1976',
      'ent_case_regents_uc_v_bakke_1978',
      'gap_grutter_v_bollinger',
      'students-for-fair-admissions-v-harvard',
    ],
  },
  {
    id: 'vote',
    title: 'The vote',
    lede: 'Who could vote, from the New York and Pennsylvania constitutions that restricted or ended Black men’s vote in 1821 and 1838 to the rulings and statutes since the Voting Rights Act.',
    entries: [
      'ent_law_new_york_constitution_1821_article_ii',
      'ent_law_pennsylvania_constitution_1838_article_iii',
      'ent_law_reconstruction_act_1867',
      'fifteenth-amendment',
      'ent_law_enforcement_act_1870',
      'ent_case_us_v_reese_1876',
      'ent_case_us_v_cruikshank_1876',
      'ent_law_texas_poll_tax_amendment_1902',
      'ent_law_oklahoma_grandfather_clause_1910',
      'ent_case_guinn_v_united_states_1915',
      'ent_law_texas_white_primary_statute_1923',
      'ent_case_smith_v_allwright_1944',
      'ent_case_terry_v_adams_1953',
      'ent_law_civil_rights_act_1957',
      'ent_case_gomillion_v_lightfoot_1960',
      'voting-rights-act-1965',
      'ent_case_south_carolina_v_katzenbach_1966',
      'shelby-county-v-holder',
      'georgia-sb202-2021',
    ],
  },
  {
    id: 'schools',
    title: 'Schools',
    lede: 'Laws and rulings on who could attend which school, from Massachusetts in 1855 to college admissions in 2023.',
    entries: [
      'ent_law_massachusetts_school_integration_act_1855',
      'ent_law_kansas_separate_schools_statute_1879',
      'gap_1890_land',
      'ent_case_berea_college_v_kentucky_1908',
      'ent_case_missouri_ex_rel_gaines_v_canada_1938',
      'ent_case_sipuel_v_board_of_regents_1948',
      'ent_case_sweatt_v_painter_1950',
      'ent_case_mclaurin_v_oklahoma_state_regents_1950',
      'gap_briggs_v_elliott',
      'gap_davis_v_county_school_board',
      'brown-v-board-of-education',
      'ent_case_bolling_v_sharpe_1954',
      'gap_brown_ii',
      'ent_case_cooper_v_aaron_1958',
      'gap_executive_order_11111',
      'gap_hobson_v_gardner',
      'ent_case_green_v_new_kent_county_1968',
      'ent_case_swann_v_charlotte_mecklenburg_1971',
      'ent_case_milliken_v_bradley_1974',
      'ent_case_runyon_v_mccrary_1976',
      'ent_case_regents_uc_v_bakke_1978',
      'gap_grutter_v_bollinger',
      'students-for-fair-admissions-v-harvard',
    ],
  },
  {
    id: 'punishment',
    title: 'Crime and punishment',
    lede: 'The Thirteenth Amendment ended slavery “except as a punishment for crime.” These are the laws and rulings on forced labor, trials, juries and sentences.',
    entries: [
      'thirteenth-amendment',
      'ent_law_mississippi_black_codes_1865',
      'ent_law_south_carolina_black_codes_1865',
      'ent_case_bailey_v_alabama_1911',
      'ent_case_powell_v_alabama_1932',
      'ent_case_norris_v_alabama_1935',
      'ent_case_batson_v_kentucky_1986',
      'anti-drug-abuse-act-1986',
      'fair-sentencing-act-2010',
      'first-step-act-2018',
    ],
  },
  {
    id: 'home',
    title: 'Home and property',
    lede: 'Laws and rulings on who could buy, rent, borrow and live where.',
    entries: [
      'ent_law_civil_rights_act_1866',
      'ent_case_buchanan_v_warley_1917',
      'ent_case_corrigan_v_buckley_1926',
      'ent_law_home_owners_loan_act_1933',
      'ent_law_national_housing_act_1934',
      'ent_law_servicemens_readjustment_act_1944',
      'ent_case_shelley_v_kraemer_1948',
      'fair-housing-act-1968',
      'ent_case_jones_v_alfred_h_mayer_1968',
      'ent_law_community_reinvestment_act_1977',
    ],
  },
  {
    id: 'work',
    title: 'Work',
    lede: 'Laws, orders and rulings on hiring, wages and benefits.',
    entries: [
      'ent_law_social_security_act_1935',
      'ent_law_national_labor_relations_act_1935',
      'ent_law_fair_labor_standards_act_1938',
      'gap_executive_order_8802',
      'ent_law_new_york_law_against_discrimination_1945',
      'ent_law_executive_order_9981_1948',
      'civil-rights-act-1964',
      'title-vii-cfr-part-1604',
      'ent_case_griggs_v_duke_power_1971',
      'ent_law_civil_rights_act_1991',
    ],
  },
  {
    id: 'public-places',
    title: 'Travel and public places',
    lede: 'Laws and rulings on trains, buses, hotels and restaurants.',
    entries: [
      'ent_law_civil_rights_act_1875',
      'ent_case_civil_rights_cases_1883',
      'ent_law_louisiana_separate_car_act_1890',
      'ent_case_plessy_v_ferguson_1896',
      'ent_law_oklahoma_senate_bill_one_1907',
      'gap_browder_v_gayle',
      'ent_case_boynton_v_virginia_1960',
      'civil-rights-act-1964',
      'ent_case_heart_of_atlanta_motel_v_us_1964',
      'ent_case_katzenbach_v_mcclung_1964',
    ],
  },
];

/** A line is only offered when at least this many of its entries are rows on the page. */
export const MIN_LINE_ROWS = 3;

export type OfferedLine = {
  readonly id: string;
  readonly title: string;
  readonly lede: string;
  /** Ids of the rows that resolved, in the line's order. */
  readonly rowIds: readonly string[];
};

/** The lines that resolve to at least {@link MIN_LINE_ROWS} of `rows`; a key with no row is skipped. */
export function offeredLines(
  rows: readonly {
    readonly id: string;
    readonly slug?: string | undefined;
    /** The entity a snapshot row stands in for, so an entity-id entry still finds it. */
    readonly canonicalEntityId?: string | undefined;
  }[],
): readonly OfferedLine[] {
  const byKey = new Map<string, string>();
  for (const row of rows) {
    byKey.set(row.id, row.id);
    if (row.slug) byKey.set(row.slug, row.id);
    if (row.canonicalEntityId) byKey.set(row.canonicalEntityId, row.id);
  }
  return LAW_LINES.flatMap((line) => {
    const rowIds = [...new Set(line.entries.flatMap((key) => byKey.get(key) ?? []))];
    return rowIds.length >= MIN_LINE_ROWS
      ? [{ id: line.id, title: line.title, lede: line.lede, rowIds }]
      : [];
  });
}
