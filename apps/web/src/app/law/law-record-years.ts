/**
 * The year a published `law` or `case` record is listed under on `/law`. No existing helper
 * fits: the era resolvers return decade buckets, and this list needs a year. A record whose id
 * carries no year and has no entry below is listed undated, never guessed.
 */

/** Each year is the record's own stated year (decision, order or enactment), read from the record. */
const RECORD_YEAR_OVERRIDES: Readonly<Record<string, number>> = {
  ent_amistad_case_001: 1841,
  ent_anthony_burns_case_001: 1854,
  ent_creole_case_001: 1841,
  gap_briggs_v_elliott: 1952,
  gap_browder_v_gayle: 1956,
  gap_brown_ii: 1955,
  gap_davis_v_county_school_board: 1952,
  gap_executive_order_11111: 1963,
  gap_executive_order_8802: 1941,
  gap_grutter_v_bollinger: 2003,
  gap_hobson_v_gardner: 1967,
  west_oregon_black_exclusion_laws_q39086930: 1844,
};

// Underscore-delimited, so an order number such as `gap_executive_order_11111` is not a year.
const ID_YEAR = /(?:^|_)(1[6-9]\d\d|20\d\d)(?:_|$)/;

export function lawRecordYear(entityId: string): number | undefined {
  const fromId = ID_YEAR.exec(entityId)?.[1];
  return fromId ? Number(fromId) : RECORD_YEAR_OVERRIDES[entityId];
}
