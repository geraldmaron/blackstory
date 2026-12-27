/**
 * Exact-match memorial name -> public entity id. Only the small subset of
 * memorial names that also have a real, public entity page should link
 * through; everything else stays plain text. Matching is exact (case-
 * insensitive, trimmed, whitespace-normalized) against entity displayName —
 * no fuzzy matching, so we never link a name to the wrong record.
 */

export type MemorialEntityCandidate = {
  readonly id: string;
  readonly displayName: string;
};

/**
 * Verified memorial name -> published entity id map, synchronized identically
 * with `apps/mobile/src/features/memorial/catalog-seed.json` (62 linked names).
 *
 * Kept self-contained inside `apps/web` so web builds and Vercel ignore rules
 * never depend on `apps/mobile/` at runtime, and guarded by a parity test
 * against `catalog-seed.json` plus explicit namesake checks (e.g., Charles
 * Brown and Robert Johnson).
 */
export const MEMORIAL_ENTITY_LINKS: Readonly<Record<string, string>> = Object.freeze({
  'Addie Mae Collins': 'gap_addie_mae_collins',
  'Ahmaud Arbery': 'lynching_ahmaud_arbery_satilla_shores_georgia',
  'Albert Gooden': 'lynching_albert_gooden_covington_tennessee',
  'Alma Howze': 'lynching_alma_howze_shubuta_hanging_bridge_mississippi',
  'Alton Collier': 'lynching_alton_collier_coronado_california',
  'Amadou Diallo': 'ent_amadou_diallo_001',
  'Anderson Gause': 'lynching_anderson_gause_henning_tennessee',
  'Ben Pettigrew': 'lynching_ben_pettigrew_decaturville_tennessee',
  'Benny Richards': 'lynching_benny_richards_warrenton_georgia',
  'Breonna Taylor': 'ent_breonna_taylor_001',
  'Carole Robertson': 'gap_carole_robertson',
  'Charles Brown': 'ent_charles_brown_1957_001',
  'Clementa C. Pinckney': 'ent_clementa_c_pinckney_001',
  'Clementa Pinckney': 'ent_clementa_c_pinckney_001',
  'Cynthia Graham Hurd': 'ent_cynthia_graham_hurd_001',
  'Cynthia Hurd': 'ent_cynthia_graham_hurd_001',
  'Cynthia Wesley': 'gap_cynthia_wesley',
  'Daniel L. Simmons Sr.': 'ent_daniel_l_simmons_sr_001',
  'Daniel Simmons': 'ent_daniel_l_simmons_sr_001',
  'Delano Herman Middleton': 'gap_delano_middleton',
  'Delano Middleton': 'gap_delano_middleton',
  'Demon Lowman': 'lynching_demon_lowman_aiken_vicinity_south_carolina',
  'Denise McNair': 'gap_denise_mcnair',
  'Depayne Middleton-Doctor': 'ent_depayne_middleton_doctor_001',
  'Elias Clayton': 'lynching_elias_clayton_duluth_minnesota',
  'Ell Persons': 'lynching_ell_persons_memphis_tennessee',
  'Elmer Jackson': 'lynching_elmer_jackson_duluth_minnesota',
  'Emmett Till': 'ent_emmett_till_001',
  'Eric Garner': 'ent_eric_garner_001',
  'Ethel Lance': 'ent_ethel_lee_lance_001',
  'Ethel Lee Lance': 'ent_ethel_lee_lance_001',
  'Fred Coker': 'lynching_fred_coker_springfield_missouri',
  'George Armwood': 'lynching_george_armwood_princess_anne_maryland',
  'George Carter': 'ent_research_case_20260902_george-carter-usct-mount-vernon',
  'Gus Roberson': 'lynching_gus_roberson_clarkesville_georgia',
  'Harriet Finch': 'lynching_harriet_finch_north_carolina',
  'Isaac McGhie': 'lynching_isaac_mcghie_duluth_minnesota',
  'James Dillard': 'lynching_james_dillard_sullivan_indiana',
  'James West': 'ent_james_west_001',
  'Jennie Steers': 'lynching_jennie_steers_rural_area_near_shreveport_louisiana',
  'Jim McIlherron': 'lynching_jim_mcilherron_estill_springs_tennessee',
  'John Pattishall': 'lynching_john_pattishall_north_carolina',
  'Jordan Neely': 'ent_jordan_neely_001',
  'Julius "July" Perry': 'lynching_julius_july_perry_ocoee_florida',
  'Lige Daniels': 'lynching_lige_daniels_center_texas',
  'Mack Charles Parker':
    'lynching_mack_charles_parker_bridge_over_pearl_river_between_mississippi_and_louisiana_mississippi',
  'Maggie Howze': 'lynching_maggie_howze_shubuta_hanging_bridge_mississippi',
  'Malcolm X': 'ent_malcolm_x_001',
  'Martin Luther King Jr.': 'ent_martin_luther_king_jr_001',
  'Michael Griffith': 'ent_michael_griffith_001',
  'Myra Thompson': 'ent_myra_thompson_001',
  'Obe Cox': 'lynching_obe_cox_georgia',
  'Pearl Pettigrew': 'lynching_pearl_pettigrew_decaturville_tennessee',
  'Robert Johnson': 'ent_robert_johnson_1934_001',
  'Sanford Lewis': 'lynching_sanford_lewis_fort_smith_arkansas',
  'Sean Bell': 'ent_sean_bell_001',
  'Sharonda Coleman-Singleton': 'ent_sharonda_coleman_singleton_001',
  'Slab Pitts': 'lynching_slab_pitts_toyah_texas',
  'Susie Jackson': 'ent_susie_jackson_001',
  'Trayvon Martin': 'ent_trayvon_martin_001',
  'Tywanza Sanders': 'ent_tywanza_sanders_001',
  'Vernon Ferdinand Dahmer': 'ent_vernon_dahmer_001',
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
    if (key.length === 0 || byDisplayName.has(key)) {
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
