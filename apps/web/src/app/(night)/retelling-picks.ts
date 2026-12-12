/**
 * The records the retelling shows under His story, Her story and Their story.
 *
 * The web front page no longer shows these (see `retelling-copy.ts`); the app's opening does, and
 * its test reads this file to hold the two together.
 *
 * The catalog has no gender field, so these are editorial picks from a reviewed shortlist
 * (docs/ui/v13/retelling-picks.md), fixed per release and never rotated. A pick is a record id
 * and nothing else. `provisional: true` means the owner has not chosen this record. All three
 * are provisional.
 */
export const RETELLING_PICKS = {
  // John Gilmore Riley House, Tallahassee, Florida.
  'his-story': { recordId: 'nrhp-black-heritage-78000950', provisional: true },
  // Harriet Tubman Home for the Aged, Auburn, New York.
  'her-story': { recordId: 'nrhp-black-heritage-74001222', provisional: true },
  // Ridgley Methodist Episcopal Church, Landover, Maryland.
  'their-story': { recordId: 'nrhp-black-heritage-05000149', provisional: true },
} as const;
