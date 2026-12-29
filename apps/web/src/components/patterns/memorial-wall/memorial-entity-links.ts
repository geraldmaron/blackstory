/**
 * Composite-identity memorial entry -> public entity id.
 *
 * Keyed by `normalizedName|year|normalizedPlace` (matching `MemorialDisplayEntry.id`) rather
 * than bare displayName so homonyms across decades or states (for example, James West 1911 KY
 * vs. Dr. James E. West, George Carter 1901 KY vs. George Carter NY, or Gus Roberson 1892 TN
 * vs. Gus Roberson GA) can never collide silently.
 *
 * Synchronized identically with `apps/mobile/src/features/memorial/catalog-seed.json` (54 unique
 * verified links, 54 unique entity IDs). Kept self-contained inside `apps/web` so web builds and
 * Vercel ignore rules never depend on `apps/mobile/` at runtime.
 */

export type MemorialEntityCandidate = {
  readonly id: string;
  readonly displayName: string;
};

/**
 * Known homonym / cross-state collisions explicitly blocked from linking to memorial rows.
 * Guarded by tests on both web and mobile plus the seed exporter.
 */
export const BLOCKED_MEMORIAL_ENTITY_IDS: ReadonlySet<string> = new Set([
  // Dr. James E. West (Johns Hopkins, living co-inventor of US 3,118,022) != James West (1911 KY).
  'ent_james_west_001',
  // George Carter USCT (Mount Vernon, NY) != George Carter (1901 Paris, KY).
  'ent_research_case_20260902_george-carter-usct-mount-vernon',
  // Gus Roberson (Clarkesville, GA) != Gus Roberson (1892 Nashville, TN).
  'lynching_gus_roberson_clarkesville_georgia',
]);

export const MEMORIAL_ENTITY_LINKS: Readonly<Record<string, string>> = Object.freeze({
  'addie mae collins|1963|birmingham, alabama': 'gap_addie_mae_collins',
  'ahmaud arbery|2020|satilla shores, georgia': 'lynching_ahmaud_arbery_satilla_shores_georgia',
  'albert gooden|1937|covington, tennessee': 'lynching_albert_gooden_covington_tennessee',
  'alma howze|1918|shubuta, mississippi': 'lynching_alma_howze_shubuta_hanging_bridge_mississippi',
  'alton collier|1946|coronado, california': 'lynching_alton_collier_coronado_california',
  'amadou diallo|1999|new york, new york': 'ent_amadou_diallo_001',
  'anderson gause|1900|henning, tennessee': 'lynching_anderson_gause_henning_tennessee',
  'ben pettigrew|1911|decaturville, tennessee': 'lynching_ben_pettigrew_decaturville_tennessee',
  'benny richards|1919|warrenton, georgia': 'lynching_benny_richards_warrenton_georgia',
  'breonna taylor|2020|louisville, kentucky': 'ent_breonna_taylor_001',
  'carole robertson|1963|birmingham, alabama': 'gap_carole_robertson',
  'charles brown|1957|benton, mississippi': 'ent_charles_brown_1957_001',
  'clementa c. pinckney|2015|charleston, south carolina': 'ent_clementa_c_pinckney_001',
  'cynthia graham hurd|2015|charleston, south carolina': 'ent_cynthia_graham_hurd_001',
  'cynthia wesley|1963|birmingham, alabama': 'gap_cynthia_wesley',
  'daniel l. simmons sr.|2015|charleston, south carolina': 'ent_daniel_l_simmons_sr_001',
  'delano herman middleton|1968|orangeburg, south carolina': 'gap_delano_middleton',
  'demon lowman|1926|aiken vicinity, south carolina':
    'lynching_demon_lowman_aiken_vicinity_south_carolina',
  'denise mcnair|1963|birmingham, alabama': 'gap_denise_mcnair',
  'depayne middleton-doctor|2015|charleston, south carolina': 'ent_depayne_middleton_doctor_001',
  'elias clayton|1920|duluth, minnesota': 'lynching_elias_clayton_duluth_minnesota',
  'ell persons|1917|memphis, tennessee': 'lynching_ell_persons_memphis_tennessee',
  'elmer jackson|1920|duluth, minnesota': 'lynching_elmer_jackson_duluth_minnesota',
  'emmett till|1955|money, mississippi': 'ent_emmett_till_001',
  'eric garner|2014|new york, new york': 'ent_eric_garner_001',
  'ethel lee lance|2015|charleston, south carolina': 'ent_ethel_lee_lance_001',
  'fred coker|1906|springfield, missouri': 'lynching_fred_coker_springfield_missouri',
  'george armwood|1933|princess anne, maryland': 'lynching_george_armwood_princess_anne_maryland',
  'harriet finch|1885|chatham county, north carolina': 'lynching_harriet_finch_north_carolina',
  'isaac mcghie|1920|duluth, minnesota': 'lynching_isaac_mcghie_duluth_minnesota',
  'james dillard|1902|sullivan, indiana': 'lynching_james_dillard_sullivan_indiana',
  'jennie steers|1903|rural area near shreveport, louisiana':
    'lynching_jennie_steers_rural_area_near_shreveport_louisiana',
  'jim mcilherron|1918|estill springs, tennessee':
    'lynching_jim_mcilherron_estill_springs_tennessee',
  'john pattishall|1885|chatham county, north carolina': 'lynching_john_pattishall_north_carolina',
  'jordan neely|2023|new york, new york': 'ent_jordan_neely_001',
  'julius "july" perry|1920|ocoee, florida': 'lynching_julius_july_perry_ocoee_florida',
  'lige daniels|1920|center, texas': 'lynching_lige_daniels_center_texas',
  'mack charles parker|1959|poplarville, mississippi':
    'lynching_mack_charles_parker_bridge_over_pearl_river_between_mississippi_and_louisiana_mississippi',
  'maggie howze|1918|shubuta, mississippi':
    'lynching_maggie_howze_shubuta_hanging_bridge_mississippi',
  'malcolm x|1965|new york, new york': 'ent_malcolm_x_001',
  'martin luther king jr.|1968|memphis, tennessee': 'ent_martin_luther_king_jr_001',
  'michael griffith|1986|howard beach, new york': 'ent_michael_griffith_001',
  'myra thompson|2015|charleston, south carolina': 'ent_myra_thompson_001',
  'obe cox|1919|oglethorpe county, georgia': 'lynching_obe_cox_georgia',
  'pearl pettigrew|1911|decaturville, tennessee': 'lynching_pearl_pettigrew_decaturville_tennessee',
  'robert johnson|1934|tampa, florida': 'ent_robert_johnson_1934_001',
  'sanford lewis|1912|fort smith, arkansas': 'lynching_sanford_lewis_fort_smith_arkansas',
  'sean bell|2006|new york, new york': 'ent_sean_bell_001',
  'sharonda coleman-singleton|2015|charleston, south carolina':
    'ent_sharonda_coleman_singleton_001',
  'slab pitts|1906|toyah, texas': 'lynching_slab_pitts_toyah_texas',
  'susie jackson|2015|charleston, south carolina': 'ent_susie_jackson_001',
  'trayvon martin|2012|sanford, florida': 'ent_trayvon_martin_001',
  'tywanza sanders|2015|charleston, south carolina': 'ent_tywanza_sanders_001',
  'vernon ferdinand dahmer|1966|hattiesburg, mississippi': 'ent_vernon_dahmer_001',
});

function normalizeMatchKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Build a name -> entityId map for memorial names with an exact display-name
 * match in the public entity catalog. First entity wins on duplicate
 * displayName (should not occur in production data, but keeps this pure).
 */
export function matchMemorialNamesToEntities(
  names: readonly string[],
  entities: readonly MemorialEntityCandidate[],
): ReadonlyMap<string, string> {
  const byDisplayName = new Map<string, string>();
  for (const entity of entities) {
    const key = normalizeMatchKey(entity.displayName);
    if (key.length === 0 || byDisplayName.has(key) || BLOCKED_MEMORIAL_ENTITY_IDS.has(entity.id)) {
      continue;
    }
    byDisplayName.set(key, entity.id);
  }

  const matches = new Map<string, string>();
  for (const name of names) {
    const id = byDisplayName.get(normalizeMatchKey(name));
    if (id) {
      matches.set(name, id);
    }
  }
  return matches;
}
