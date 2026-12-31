/**
 * Curated primary-sourced facts catalog and domain taxonomy shared across Web and Mobile.
 *
 * Strictly honors PROTECTED-EXPERIENCES.md (P-01, P-02, P-04):
 * - Every fact cites a verified primary source or published archive entityId.
 * - Zero harm-adjacent, massacre, plantation, or living-person records.
 * - Preserves exact USPTO patent claims, co-inventors, and archival bounds.
 * - Zero em dashes in user-facing copy.
 */

export type FactDeckDomain =
  | 'stem'
  | 'inventions'
  | 'hbcu'
  | 'business'
  | 'civic'
  | 'law'
  | 'press'
  | 'arts'
  | 'sports'
  | 'military';

export type FactDeckFilter = 'all' | FactDeckDomain;

export type HandbookFactIcon =
  | 'person'
  | 'invention'
  | 'school'
  | 'institution'
  | 'organization'
  | 'place'
  | 'publication'
  | 'law'
  | 'case'
  | 'event'
  | 'movement'
  | 'wealth'
  | 'housing'
  | 'voting'
  | 'health'
  | 'justice'
  | 'work'
  | 'books'
  | 'data'
  | 'story'
  | 'design';

export type HandbookFact = {
  readonly id: string;
  readonly domain?: FactDeckDomain;
  readonly kicker: string;
  readonly kind: string;
  readonly icon: HandbookFactIcon;
  readonly headline: string;
  readonly body: string;
  readonly source: string;
  readonly entityId?: string;
  readonly shareText: string;
};

export const FACT_DECK_FILTERS: readonly {
  readonly id: FactDeckFilter;
  readonly label: string;
}[] = [
  { id: 'all', label: 'All' },
  { id: 'stem', label: 'STEM & Medicine' },
  { id: 'inventions', label: 'Patents' },
  { id: 'hbcu', label: 'HBCUs & Schools' },
  { id: 'business', label: 'Banking & Labor' },
  { id: 'civic', label: 'Towns & Civic' },
  { id: 'law', label: 'Law & Voting' },
  { id: 'press', label: 'Press & Books' },
  { id: 'arts', label: 'Arts & Music' },
  { id: 'sports', label: 'Sports' },
  { id: 'military', label: 'Military & Flight' },
];

export const FACT_DOMAIN_ROTATION: readonly FactDeckDomain[] = [
  'stem',
  'inventions',
  'hbcu',
  'business',
  'civic',
  'law',
  'press',
  'arts',
  'sports',
  'military',
];

export const BASELINE_FACTS: readonly HandbookFact[] = [
  // === SCIENCE, STEM, MEDICINE & COMPUTING ===
  {
    id: 'fact-benjamin-banneker',
    domain: 'stem',
    kicker: 'ASTRONOMY · PATAPSCO VALLEY, MD · 1791',
    kind: 'person',
    icon: 'person',
    headline:
      'Self-taught astronomer Benjamin Banneker built a wooden striking clock in the 1750s and helped survey the federal district in 1791.',
    body: 'Born free in Maryland, Banneker calculated astronomical ephemerides for a series of published 1790s almanacs, assisted Major Andrew Ellicott in fixing the south corner of the District of Columbia at Jones Point in 1791, and sent a manuscript almanac to Thomas Jefferson challenging slavery.',
    source: 'Maryland Center for History and Culture / Library of Congress',
    entityId: 'ent_benjamin_banneker_001',
    shareText:
      'Did you know: Free Black astronomer Benjamin Banneker built a wooden striking clock in the 1750s, surveyed the south corner of Washington, D.C. in 1791, and published astronomical almanacs in the 1790s. Source: BlackStory Archive / Library of Congress.',
  },
  {
    id: 'fact-alexander-augusta',
    domain: 'stem',
    kicker: 'MEDICINE · WASHINGTON, D.C. · 1863',
    kind: 'person',
    icon: 'health',
    headline:
      'Commissioned an Army surgeon in 1863, Dr. Alexander Thomas Augusta became the first African American to head a U.S. hospital and teach on a medical college faculty.',
    body: 'Denied admission to U.S. medical schools because of race, Augusta earned his medical degree at Trinity College in Toronto before returning to serve as major in the Union Army, lead Freedmen’s Hospital in Washington, D.C., and join Howard University’s medical faculty.',
    source: 'National Library of Medicine / Arlington National Cemetery Records',
    entityId: 'ent_alexander_augusta_001',
    shareText:
      'Did you know: Commissioned an Army surgeon in 1863, Dr. Alexander Thomas Augusta became the first African American to head a U.S. hospital (Freedmen’s Hospital) and teach at a U.S. medical college (Howard). Source: BlackStory Archive / National Library of Medicine.',
  },
  {
    id: 'fact-daniel-hale-williams',
    domain: 'stem',
    kicker: 'MEDICINE · CHICAGO, IL · 1891-1893',
    kind: 'person',
    icon: 'health',
    headline:
      'Dr. Daniel Hale Williams founded Provident Hospital in 1891 as an interracial teaching hospital and performed one of the world’s first successful open-heart surgeries there in 1893.',
    body: 'Opening Provident Hospital and Training School for Nurses in Chicago so Black doctors and nurses could train and practice, Williams repaired a stab wound to a patient’s pericardium on July 10, 1893 without modern antibiotics or blood transfusions.',
    source: 'National Library of Medicine / Provident Hospital Archives',
    entityId: 'ent_daniel_hale_williams_001',
    shareText:
      'Did you know: Dr. Daniel Hale Williams founded Chicago’s Provident Hospital and nursing school in 1891 and performed one of the world’s earliest successful open-heart surgeries there on July 10, 1893. Source: BlackStory Archive / National Library of Medicine.',
  },
  {
    id: 'fact-mercy-douglass-hospital',
    domain: 'stem',
    kicker: 'MEDICINE · PHILADELPHIA, PA · 1895',
    kind: 'institution',
    icon: 'institution',
    headline:
      'Penn’s first Black medical graduate, Dr. Nathan F. Mossell, opened Frederick Douglass Memorial Hospital and nurse training school in Philadelphia in 1895.',
    body: 'Shut out of Philadelphia’s white hospitals, Mossell founded Douglass Hospital in 1895 so Black physicians could hold staff privileges and Black women could train as registered nurses; it merged with Mercy Hospital in March 1948 to form Mercy-Douglass Hospital.',
    source: 'University of Pennsylvania Archives / Historical Society of Pennsylvania',
    entityId: 'ent_research_case_20260902_mercy-douglass-hospital-philadelphia',
    shareText:
      'Did you know: Penn’s first Black medical graduate, Dr. Nathan F. Mossell, opened Frederick Douglass Memorial Hospital and Nurse Training School in Philadelphia in 1895, later merging into Mercy-Douglass Hospital in 1948. Source: BlackStory Archive / Penn Archives.',
  },
  {
    id: 'fact-charles-drew',
    domain: 'stem',
    kicker: 'MEDICINE · WASHINGTON, D.C. · 1940',
    kind: 'person',
    icon: 'health',
    headline:
      'Dr. Charles R. Drew’s 1940 Columbia thesis laid the clinical framework for large-scale blood plasma banking and the wartime "Blood for Britain" effort.',
    body: 'Drew proved liquid plasma kept longer and shipped more reliably than whole blood, directed emergency wartime blood collection before resigning in protest over segregated blood policies, and trained a generation of Black surgeons as chair of surgery at Howard University.',
    source: 'National Library of Medicine Profiles in Science / Howard University Archives',
    entityId: 'ent_charles_drew_001',
    shareText:
      'Did you know: Dr. Charles R. Drew’s 1940 Columbia doctoral thesis shaped modern blood plasma banking, powering "Blood for Britain" before he trained a generation of surgeons at Howard University. Source: BlackStory Archive / National Library of Medicine.',
  },
  {
    id: 'fact-dorothy-vaughan',
    domain: 'stem',
    kicker: 'COMPUTING · HAMPTON, VA · 1949',
    kind: 'person',
    icon: 'person',
    headline:
      'Mathematician Dorothy Vaughan became NACA’s first Black supervisor in 1949 and taught herself and her Langley staff FORTRAN for NASA’s electronic computers.',
    body: 'Hired in 1943 into the segregated West Area Computing unit at Langley Memorial Aeronautical Laboratory, Vaughan led the unit from 1949 and prepared her team of women mathematicians to program early IBM mainframes during the Space Race.',
    source: 'NASA Langley Research Center Archives',
    entityId: 'ent_dorothy_vaughan_001',
    shareText:
      'Did you know: Dorothy Vaughan became NACA’s first Black supervisor in 1949 and taught herself and her Langley computing team FORTRAN to transition into NASA’s electronic mainframe era. Source: BlackStory Archive / NASA Archives.',
  },
  {
    id: 'fact-dorothy-lavinia-brown',
    domain: 'stem',
    kicker: 'MEDICINE & CIVIC · NASHVILLE, TN · 1957-1966',
    kind: 'person',
    icon: 'health',
    headline:
      'Dr. Dorothy Lavinia Brown became the first Black woman awarded a general surgery residency in the South and later served in the Tennessee legislature.',
    body: 'Completing her residency at Meharry Medical College’s Hubbard Hospital, Brown served as chief of surgery at Nashville’s Riverside Hospital until 1983, became the first Black woman named a Fellow of the American College of Surgeons, and won election to the Tennessee House in 1966.',
    source: 'National Library of Medicine / Tennessee State Library and Archives',
    entityId: 'disc_dorothy_lavinia_brown_q4793436',
    shareText:
      'Did you know: Dr. Dorothy Lavinia Brown broke the gender and racial barrier in Southern general surgery at Meharry, became the first Black woman Fellow of the American College of Surgeons, and entered the Tennessee legislature in 1966. Source: BlackStory Archive / NLM.',
  },
  {
    id: 'fact-david-blackwell',
    domain: 'stem',
    kicker: 'MATHEMATICS · BERKELEY, CA · 1955-1965',
    kind: 'person',
    icon: 'person',
    headline:
      'Statistician David Blackwell became UC Berkeley’s first tenured Black professor in 1955 and the first African American elected to the National Academy of Sciences in 1965.',
    body: 'After earning his PhD at age 22 and chairing Howard University’s mathematics department, Blackwell joined UC Berkeley’s statistics department (which he later chaired), co-authoring foundational theorems in Bayesian statistics, game theory, and dynamic programming.',
    source: 'National Academy of Sciences / UC Berkeley Statistics Archives',
    entityId: 'ent_david_blackwell_001',
    shareText:
      'Did you know: Former Howard math chair David Blackwell became UC Berkeley’s first tenured Black professor in 1955 and the first African American elected to the National Academy of Sciences in 1965. Source: BlackStory Archive / NAS.',
  },
  {
    id: 'fact-jane-cooke-wright',
    domain: 'stem',
    kicker: 'ONCOLOGY · NEW YORK, NY · 1950s-1967',
    kind: 'person',
    icon: 'health',
    headline:
      'Oncologist Dr. Jane Cooke Wright pioneered human tissue culture testing for chemotherapy drugs and helped establish methotrexate as a clinical treatment.',
    body: 'Working alongside her father Louis T. Wright at Harlem Hospital and later New York University, she showed patient tumor biopsies predicted drug response far better than mouse trials, and in 1967 became associate dean at New York Medical College.',
    source: 'National Library of Medicine / American Society of Clinical Oncology',
    entityId: 'ent_jane_cooke_wright_001',
    shareText:
      'Did you know: Dr. Jane Cooke Wright pioneered human tumor tissue-culture screening for chemotherapy drugs and helped turn methotrexate into a clinical cancer treatment. Source: BlackStory Archive / National Library of Medicine.',
  },
  {
    id: 'fact-mary-jackson',
    domain: 'stem',
    kicker: 'AEROSPACE · HAMPTON, VA · 1958',
    kind: 'person',
    icon: 'person',
    headline:
      'Mary W. Jackson petitioned a segregated Hampton school board for night-class access and became NASA’s first Black female engineer in 1958.',
    body: 'Starting as a Langley mathematician in 1951, Jackson authored wind-tunnel research on boundary-layer airflow around supersonic aircraft for nearly two decades before serving as Langley’s Federal Women’s Program Manager; NASA named its Washington headquarters after her in 2021.',
    source: 'NASA History Division',
    entityId: 'ent_mary_jackson_001',
    shareText:
      'Did you know: Mary W. Jackson petitioned Hampton for night-class engineering courses and became NASA’s first Black female engineer in 1958; NASA renamed its Washington headquarters for her in 2021. Source: BlackStory Archive / NASA History.',
  },
  {
    id: 'fact-marjorie-browne',
    domain: 'stem',
    kicker: 'COMPUTING · DURHAM, NC · 1960',
    kind: 'person',
    icon: 'person',
    headline:
      'Mathematician Marjorie Lee Browne brought an early IBM electronic computer to North Carolina College in 1960.',
    body: 'Following Euphemia Lofton Haynes (the first Black woman to earn a U.S. math PhD, 1943), Browne (dissertation 1949; degree conferred Feb. 1950) and Evelyn Boyd Granville (1949) became the second and third. A decade later, Browne secured an IBM grant so her students could train on computing hardware years before most campuses had it.',
    source: 'University of Michigan Rackham Archives / NCCU Archives',
    entityId: 'ent_marjorie_lee_browne_001',
    shareText:
      'Did you know: Marjorie Lee Browne, among the earliest Black women to earn a U.S. math PhD (following Euphemia Lofton Haynes in 1943 and alongside Evelyn Boyd Granville in 1949-50), secured an IBM grant in 1960 to install an early electronic computer for her students at North Carolina College. Source: BlackStory Archive / NCCU Archives.',
  },
  {
    id: 'fact-robert-lawrence',
    domain: 'stem',
    kicker: 'SPACEFLIGHT · EDWARDS AFB, CA · 1967',
    kind: 'person',
    icon: 'person',
    headline:
      'Physical chemist and Air Force test pilot Maj. Robert H. Lawrence Jr. became the first African American selected as an astronaut in June 1967.',
    body: 'Holding a PhD in physical chemistry from Ohio State University, Lawrence was chosen for the Air Force’s Manned Orbiting Laboratory program in 1967, flying supersonic glide profiles later applied to the Space Shuttle before dying in a training accident that December.',
    source: 'NASA History / U.S. Air Force Space Command',
    entityId: 'ent_robert_h_lawrence_001',
    shareText:
      'Did you know: Air Force test pilot and Ohio State physical chemistry PhD Maj. Robert H. Lawrence Jr. became the first African American selected as an astronaut in June 1967. Source: BlackStory Archive / NASA History.',
  },

  // === INVENTIONS & PATENTS (USPTO) ===
  {
    id: 'fact-jennings-scouring',
    domain: 'inventions',
    kicker: 'PATENT · NEW YORK, NY · 1821',
    kind: 'invention',
    icon: 'invention',
    headline:
      'New York tailor Thomas L. Jennings received an 1821 U.S. patent for a dry-scouring clothes-cleaning process, the earliest known U.S. patent issued to a Black inventor.',
    body: 'Because the 1836 Patent Office fire destroyed early patent drawings and files, the original specification no longer survives, so historians document Jennings’s 1821 grant through institutional records as the earliest known rather than claiming no earlier unrecorded grant.',
    source: 'USPTO Institutional History / Smithsonian Institution',
    entityId: 'inv_jennings_dry_scouring',
    shareText:
      'Did you know: New York tailor Thomas L. Jennings received an 1821 U.S. patent for a dry-scouring cleaning process, the earliest known U.S. patent issued to a Black inventor (prior records were lost in the 1836 Patent Office fire). Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-rillieux-evaporator',
    domain: 'inventions',
    kicker: 'INVENTION · U.S. PATENT 3,237 · 1843',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Norbert Rillieux patented the multiple-effect evaporator in 1843, transforming industrial sugar refining.',
    body: 'His 1843 and 1846 vacuum-pan patents reused steam vapor from one boiling pan to heat the next in enclosed stages, cutting fuel demand and replacing hazardous open-kettle ladling.',
    source: 'USPTO US3237A (1843) & US4879A (1846) / ACS National Historic Chemical Landmark',
    entityId: 'inv_rillieux_evaporator',
    shareText:
      'Did you know: Norbert Rillieux patented the multiple-effect vacuum evaporator (US Patent 3,237, 1843), reusing vapor across enclosed pans to modernize sugar refining. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-elijah-mccoy',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 129,843 · 1872',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Trained as a mechanical engineer in Scotland, Elijah McCoy patented an automatic steam-engine oil lubricator in 1872 and held more than 57 patents.',
    body: 'Granted July 23, 1872 for a spring-loaded lubricating cup that oiled moving locomotive cylinders without halting the train, McCoy assigned the patent with S. C. Hamlin in Ypsilanti, Michigan; historians still debate whether "the real McCoy" originated from his lubricators.',
    source: 'USPTO US129843A (July 23, 1872) / National Inventors Hall of Fame',
    entityId: 'inv_mccoy_steam_lubricator',
    shareText:
      'Did you know: Elijah McCoy patented an automatic steam-engine lubricator on July 23, 1872 (US Patent 129,843) so trains did not have to stop for oiling, and went on to hold over 57 patents. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-latimer-carbons',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 252,386 · 1882',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Lewis H. Latimer patented a process for manufacturing carbon filaments for incandescent lamps in 1882, extending lamp durability and commercial lighting.',
    body: 'Working for the U.S. Electric Lighting Company in New York, Latimer’s January 17, 1882 specification solved filament manufacturing fragility rather than claiming invention of the light bulb itself, and he later co-authored the first textbook on incandescent lighting.',
    source: 'USPTO US252386A (Jan. 17, 1882) / Smithsonian Archives',
    entityId: 'inv_latimer_carbon_process',
    shareText:
      'Did you know: Lewis H. Latimer patented a durable carbon-filament manufacturing process on January 17, 1882 (US Patent 252,386) and co-authored an early engineering textbook on incandescent lighting. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-matzeliger-lasting',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 274,207 · 1883',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Jan Ernst Matzeliger patented an automated shoe-lasting machine in 1883 in Lynn, Massachusetts, mechanizing work that previously had to be done by hand.',
    body: 'Granted March 20, 1883 (two-thirds assigned to local backers Melville S. Nichols and Charles H. Delnow), Matzeliger’s machine pulled leather uppers over shoe molds, shaped heel and toe, and drove nails in one continuous cycle.',
    source: 'USPTO US274207A (Mar. 20, 1883) / National Inventors Hall of Fame',
    entityId: 'inv_matzeliger_lasting_machine',
    shareText:
      'Did you know: Jan Ernst Matzeliger patented an automated shoe-lasting machine on March 20, 1883 (US Patent 274,207) in Lynn, Massachusetts, mechanizing shoe assembly. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-goode-cabinet-bed',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 322,177 · 1885',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Chicago furniture store owner Sarah E. Goode received U.S. Patent 322,177 on July 14, 1885 for a folding cabinet bed that doubled as a writing desk.',
    body: 'Designed for compact city apartments, the specification folds a hinged bed into a roll-top desk cabinet; historians note Judy W. Reed’s 1884 dough kneader preceded her by less than a year under surviving Patent Office records.',
    source: 'USPTO US322177A (July 14, 1885)',
    entityId: 'inv_goode_cabinet_bed',
    shareText:
      'Did you know: Chicago store owner Sarah E. Goode received US Patent 322,177 on July 14, 1885 for a space-saving cabinet bed that folded into a desk. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-granville-woods',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 373,383 · 1887',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Granville T. Woods patented an induction railway telegraph system in 1887 so moving trains could exchange signals along existing trackside telegraph lines.',
    body: 'Granted November 15, 1887 in Cincinnati, Woods’s static-conduction system formed part of a career portfolio of nearly sixty electrical, brake, and railway patents.',
    source: 'USPTO US373383A (Nov. 15, 1887) / National Inventors Hall of Fame',
    entityId: 'inv_woods_railway_telegraphy',
    shareText:
      'Did you know: Granville T. Woods patented a railway telegraphy system on November 15, 1887 (US Patent 373,383) allowing moving trains to communicate via trackside wires, among nearly 60 career patents. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-alexander-miles',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 371,207 · 1887',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Duluth inventor Alexander Miles patented an elevator shaft-door mechanism in 1887 that automatically closed landing doors as the car left a floor.',
    body: 'Granted October 11, 1887, the design coupled a flexible belt and cam rollers to keep elevator shaft openings shielded whenever the cab was not stopped at that landing.',
    source: 'USPTO US371207A (Oct. 11, 1887)',
    entityId: 'inv_miles_elevator_door',
    shareText:
      'Did you know: Alexander Miles received US Patent 371,207 on October 11, 1887 for an elevator mechanism that guarded shaft openings and closed cage doors automatically. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-morgan-traffic-signal',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 1,475,024 · 1923',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Garrett A. Morgan patented a three-position traffic signal in 1923 that added an all-stop clearance warning between Stop and Go.',
    body: 'Granted November 20, 1923 in Cleveland after Morgan also patented a smoke-protective safety hood (US 1,090,936, 1914) used in a 1916 Lake Erie tunnel rescue, the three-position signal addressed intersection collisions without claiming to be the first traffic light overall.',
    source: 'USPTO US1475024A (Nov. 20, 1923) & US1090936A (Mar. 24, 1914)',
    entityId: 'inv_morgan_traffic_signal',
    shareText:
      'Did you know: Garrett A. Morgan patented a three-position warning traffic signal on Nov. 20, 1923 (US 1,475,024) as well as a smoke-protective safety hood (US 1,090,936, 1914) used in a 1916 tunnel rescue. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-jones-numero-cooling',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 2,303,857 · 1942',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Frederick M. Jones and Joseph A. Numero co-patented a portable vehicle air-cooling unit in 1942, launching modern refrigerated highway freight.',
    body: 'Assigned to U.S. Thermo Control Company (later Thermo King) in Minneapolis on December 1, 1942, the under-truck mechanical unit preserved perishable food and blood plasma in transit.',
    source: 'USPTO US2303857A (Dec. 1, 1942) / National Inventors Hall of Fame',
    entityId: 'inv_jones_numero_air_cooling',
    shareText:
      'Did you know: Frederick M. Jones and Joseph A. Numero co-patented a portable vehicle cooling unit on Dec. 1, 1942 (US 2,303,857), modernizing refrigerated truck transport. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-otis-boykin',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 2,891,227 · 1959',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Chicago engineer Otis F. Boykin patented a wire-type precision resistor in 1959 whose opposing windings cancelled inductance for reliable electronics.',
    body: 'Granted June 16, 1959, Boykin’s low-cost resistor design was manufactured for radios, televisions, and computers; preserving the exact USPTO scope keeps his real electrical engineering legacy clear from exaggerated pacemaker myths.',
    source: 'USPTO US2891227A (June 16, 1959)',
    entityId: 'inv_boykin_precision_resistor',
    shareText:
      'Did you know: Otis F. Boykin patented a wire-type precision resistor on June 16, 1959 (US 2,891,227) that reduced inductance and cut manufacturing costs across radios, TVs, and computers. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-west-sessler-mic',
    domain: 'inventions',
    kicker: 'INVENTION · U.S. PATENT 3,118,022 · 1964',
    kind: 'invention',
    icon: 'invention',
    headline:
      'James E. West and Gerhard M. Sessler co-patented the foil electret microphone at Bell Labs in 1964.',
    body: 'Built on permanently charged electret film, the compact electroacoustic transducer became the standard design behind modern telephones, hearing aids, and recording devices.',
    source: 'USPTO US3118022A (Jan. 14, 1964) / National Inventors Hall of Fame',
    entityId: 'inv_west_sessler_electret_microphone',
    shareText:
      'Did you know: James E. West and Gerhard M. Sessler co-patented the foil electret transducer at Bell Labs in 1964 (US Patent 3,118,022), laying the base for modern microphones. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-brown-home-security',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 3,482,037 · 1969',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Marie Van Brittan Brown and Albert L. Brown co-patented a closed-circuit television home security system in Queens, New York in 1969.',
    body: 'Granted December 2, 1969, the patent paired sliding peephole camera angles, a remote monitor, and two-way intercom audio, laying out a residential video-entry architecture years before consumer systems existed.',
    source: 'USPTO US3482037A (Dec. 2, 1969)',
    entityId: 'inv_brown_home_security',
    shareText:
      'Did you know: Marie Van Brittan Brown and Albert L. Brown co-patented a closed-circuit home security system in Queens on Dec. 2, 1969 (US 3,482,037) using peephole cameras and two-way audio. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-sampson-miley-gamma',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 3,591,860 · 1971',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Nuclear engineer Henry T. Sampson Jr. and George H. Miley co-patented the gamma-electric cell in 1971 to convert high-energy gamma radiation into electricity.',
    body: 'Granted July 6, 1971 after Sampson earned a 1967 nuclear engineering PhD at the University of Illinois, the device converts gamma rays into electric current (not cell phone technology, despite viral memes). Sampson also built a landmark archive of early Black cinema.',
    source: 'USPTO US3591860A (July 6, 1971) / University of Illinois Archives',
    entityId: 'inv_sampson_miley_gamma_cell',
    shareText:
      'Did you know: Nuclear engineer Henry T. Sampson Jr. and George H. Miley co-patented the gamma-electric radiation cell on July 6, 1971 (US 3,591,860) and Sampson also authored a foundational history of early Black cinema. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-carruthers-apollo',
    domain: 'inventions',
    kicker: 'SPACE OPTICS · WASHINGTON, D.C. · 1972',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Physicist George R. Carruthers led the Naval Research Laboratory team that built the far-ultraviolet camera operated by Apollo 16 astronauts on the Moon in 1972.',
    body: 'Placed in lunar shadow in April 1972, Carruthers’s gold-plated spectrograph became the first telescope operated from the surface of another world, capturing the first global images of Earth’s outer hydrogen atmosphere.',
    source: 'NASA Technical Reports / U.S. Naval Research Laboratory',
    entityId: 'inv_carruthers_far_uv_camera',
    shareText:
      'Did you know: Naval Research Laboratory physicist George R. Carruthers designed the far-ultraviolet camera placed on the Moon during Apollo 16 in 1972, the first telescope operated from another world. Source: BlackStory Archive / NASA.',
  },
  {
    id: 'fact-mark-dean',
    domain: 'inventions',
    kicker: 'INVENTION · U.S. PATENT 4,528,626 · 1985',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Mark E. Dean and Dennis L. Moeller co-invented the microcomputer bus-control architecture that let personal computers run plug-in expansion cards.',
    body: 'Patented in 1985 at IBM Boca Raton (US Patent 4,528,626), the microcomputer bus-control architecture allowed peripheral cards to request direct control of a microcomputer’s shared wiring.',
    source: 'USPTO / Google Patents US4528626A',
    entityId: 'inv_dean_isa_bus_controller',
    shareText:
      'Did you know: Mark E. Dean and Dennis L. Moeller patented the microcomputer bus-control architecture (US Patent 4,528,626, 1985) that allowed personal computers to accept plug-in expansion cards. Source: BlackStory Archive / USPTO.',
  },
  {
    id: 'fact-patricia-bath',
    domain: 'inventions',
    kicker: 'PATENT · U.S. PATENT 4,744,360 · 1988',
    kind: 'invention',
    icon: 'invention',
    headline:
      'Ophthalmologist Dr. Patricia E. Bath patented the Laserphaco Probe in 1988 for removing cataract lenses.',
    body: 'Granted May 17, 1988 after she conceived the device in 1981 in Los Angeles and pursued laser trials in Berlin, Bath became the first African American female physician to receive a U.S. medical device patent.',
    source: 'USPTO US4744360A (May 17, 1988) / National Library of Medicine',
    entityId: 'inv_bath_laserphaco',
    shareText:
      'Did you know: Ophthalmologist Dr. Patricia E. Bath patented the Laserphaco Probe on May 17, 1988 (US 4,744,360) for cataract lens removal, becoming the first Black female physician to hold a U.S. medical device patent. Source: BlackStory Archive / USPTO.',
  },

  // === HBCUs & EDUCATION ===
  {
    id: 'fact-cheyney-1837',
    domain: 'hbcu',
    kicker: 'HBCU · CHEYNEY, PA · 1837',
    kind: 'school',
    icon: 'school',
    headline:
      'Founded Feb. 25, 1837 as the Institute for Colored Youth, Cheyney University of Pennsylvania is the oldest HBCU in the United States.',
    body: 'Established in Philadelphia from a bequest by Quaker philanthropist Richard Humphreys to train Black teachers and skilled tradespeople, the school moved to Cheyney in 1902 and anchors a national lineage of 102 federally designated HBCUs.',
    source: 'Pennsylvania Historical Marker / NCES IPEDS HD2024',
    entityId: 'ent_cheyney_university_001',
    shareText:
      'Did you know: Founded Feb. 25, 1837 as the Institute for Colored Youth, Cheyney University of Pennsylvania is the oldest HBCU in the United States. Source: BlackStory Archive / NCES IPEDS.',
  },
  {
    id: 'fact-lincoln-1854',
    domain: 'hbcu',
    kicker: 'HBCU · CHESTER COUNTY, PA · 1854',
    kind: 'school',
    icon: 'school',
    headline:
      'Chartered April 29, 1854 as Ashmun Institute, Lincoln University of Pennsylvania was the nation’s first degree-granting HBCU.',
    body: 'Founded by John Miller Dickey and Sarah Emlen Cresson and renamed for Abraham Lincoln in 1866, Lincoln educated Thurgood Marshall, poet Langston Hughes, and multiple post-independence African heads of state.',
    source: 'Lincoln University Archives / NCES IPEDS HD2024',
    entityId: 'ent_lincoln_university_pa_001',
    shareText:
      'Did you know: Chartered April 29, 1854 as Ashmun Institute, Lincoln University of Pennsylvania was the first degree-granting HBCU in the United States, educating Thurgood Marshall and Langston Hughes. Source: BlackStory Archive / NCES IPEDS.',
  },
  {
    id: 'fact-wilberforce-1856',
    domain: 'hbcu',
    kicker: 'HBCU · WILBERFORCE, OH · 1856',
    kind: 'school',
    icon: 'school',
    headline:
      'Wilberforce University became the first private HBCU owned and operated by African Americans when the AME Church purchased it in 1863.',
    body: 'Founded in 1856 near Xenia, Ohio and named for abolitionist William Wilberforce, the university was bought by Bishop Daniel Payne and the African Methodist Episcopal Church during the Civil War, establishing independent Black higher-education governance.',
    source: 'Wilberforce University Archives / NCES IPEDS HD2024',
    entityId: 'ent_wilberforce_university_001',
    shareText:
      'Did you know: Founded in 1856 and purchased by Bishop Daniel Payne and the AME Church in 1863, Wilberforce University became the first private HBCU owned and operated by African Americans. Source: BlackStory Archive / NCES IPEDS.',
  },
  {
    id: 'fact-fisk-1866',
    domain: 'hbcu',
    kicker: 'HBCU · NASHVILLE, TN · 1866',
    kind: 'school',
    icon: 'school',
    headline:
      'The Fisk Jubilee Singers toured the U.S. and Europe starting in 1871 to save Fisk University from closing and introduced spirituals worldwide.',
    body: 'Opened in January 1866 in former Union Army barracks in Nashville, Fisk faced bankruptcy within five years until student singers raised funds on tour to build Jubilee Hall (1876), the South’s first permanent structure built for Black higher education.',
    source: 'Fisk University Special Collections / National Register of Historic Places',
    entityId: 'ent_fisk_university_001',
    shareText:
      'Did you know: Founded in 1866 in Nashville, Fisk University was saved from closing by the Fisk Jubilee Singers, whose 1871 tours funded Jubilee Hall and carried Black spirituals worldwide. Source: BlackStory Archive / NRHP.',
  },
  {
    id: 'fact-morehouse-1867',
    domain: 'hbcu',
    kicker: 'HBCU · ATLANTA, GA · 1867',
    kind: 'school',
    icon: 'school',
    headline:
      'Organized Feb. 14, 1867 in the basement of Augusta’s Springfield Baptist Church, Morehouse College relocated to Atlanta in 1879.',
    body: 'Founded as Augusta Institute to train Black teachers and ministers and renamed Morehouse College in 1913, it remains the nation’s only historically Black liberal arts college for men.',
    source: 'Morehouse College Archives / NCES IPEDS HD2024',
    entityId: 'ent_morehouse_college_001',
    shareText:
      'Did you know: Founded Feb. 14, 1867 in the basement of Springfield Baptist Church in Augusta before moving to Atlanta in 1879, Morehouse College is the nation’s only historically Black men’s liberal arts college. Source: BlackStory Archive / NCES IPEDS.',
  },
  {
    id: 'fact-howard-1867',
    domain: 'hbcu',
    kicker: 'HBCU · WASHINGTON, D.C. · 1867',
    kind: 'school',
    icon: 'school',
    headline:
      'Congress chartered Howard University on March 2, 1867 as a comprehensive university with law, medical, and graduate faculties.',
    body: 'Howard University School of Law trained Charles Hamilton Houston, Thurgood Marshall, and Pauli Murray, building the constitutional litigation pipeline that dismantled legal school segregation in Brown v. Board of Education.',
    source: 'U.S. Statutes at Large (14 Stat. 438) / Howard University Archives',
    entityId: 'ent_howard_university_001',
    shareText:
      'Did you know: Chartered by Congress on March 2, 1867, Howard University built the legal and medical training pipeline that produced Charles Hamilton Houston, Thurgood Marshall, and Pauli Murray. Source: BlackStory Archive / Howard University Archives.',
  },
  {
    id: 'fact-hampton-1868',
    domain: 'hbcu',
    kicker: 'HBCU · HAMPTON, VA · 1868',
    kind: 'school',
    icon: 'school',
    headline:
      'Hampton Normal and Agricultural Institute opened in 1868 near the Emancipation Oak where formerly enslaved Virginians first gathered for schooling.',
    body: 'Located beside Fort Monroe in Hampton, Virginia, Hampton trained generations of teachers including Booker T. Washington, who went on to lead Tuskegee Institute in Alabama in 1881.',
    source: 'NMAAHC HBCU History / National Park Service',
    entityId: 'ent_hampton_university_001',
    shareText:
      'Did you know: Opened in 1868 near the Emancipation Oak in Hampton, Virginia, Hampton University trained Booker T. Washington and generations of Southern educators. Source: BlackStory Archive / NMAAHC.',
  },
  {
    id: 'fact-dunbar-1870',
    domain: 'hbcu',
    kicker: 'PUBLIC SCHOOLS · WASHINGTON, D.C. · 1870',
    kind: 'school',
    icon: 'school',
    headline:
      'Founded in 1870 as the Preparatory High School for Colored Youth, Washington’s Dunbar High School became the nation’s first public high school for Black students.',
    body: 'Renamed in 1916 for poet Paul Laurence Dunbar, its faculty of Black PhDs and scholars prepared early graduates for top universities, military academies, and public leadership across the country.',
    source: 'D.C. Inventory of Historic Sites / Library of Congress',
    entityId: 'ent_dunbar_school_001',
    shareText:
      'Did you know: Opened in 1870 as the Preparatory High School for Colored Youth in Washington, D.C. and renamed for Paul Laurence Dunbar in 1916, it was the nation’s first public high school for Black students. Source: BlackStory Archive / Library of Congress.',
  },
  {
    id: 'fact-spelman-1881',
    domain: 'hbcu',
    kicker: 'HBCU · ATLANTA, GA · 1881',
    kind: 'school',
    icon: 'school',
    headline:
      'Spelman College began in April 1881 with eleven Black women studying in the basement of Atlanta’s Friendship Baptist Church.',
    body: 'Opened as the Atlanta Baptist Female Seminary by Sophia B. Packard and Harriet E. Giles with support from Pastor Frank Quarles, Spelman grew into one of the nation’s premier liberal-arts colleges for Black women.',
    source: 'Spelman College Archives / NCES IPEDS HD2024',
    entityId: 'ent_spelman_college_001',
    shareText:
      'Did you know: Spelman College began in April 1881 with eleven Black women studying in the basement of Atlanta’s Friendship Baptist Church. Source: BlackStory Archive / Spelman College Archives.',
  },
  {
    id: 'fact-tuskegee-1881',
    domain: 'hbcu',
    kicker: 'HBCU · TUSKEGEE, AL · 1881',
    kind: 'school',
    icon: 'school',
    headline:
      'Former enslaved tinsmith Lewis Adams and banker George W. Campbell organized the push that chartered Tuskegee in 1881, where students built their own campus.',
    body: 'Recruiting Booker T. Washington as principal and later George Washington Carver to lead agricultural research, Tuskegee students molded bricks and constructed campus buildings while pioneering soil science and rural extension work.',
    source: 'National Park Service, Tuskegee Institute NHS / NCES IPEDS HD2024',
    entityId: 'ent_tuskegee_university_001',
    shareText:
      'Did you know: Chartered in 1881 through local organizing by Lewis Adams and George W. Campbell, Tuskegee University students literally molded bricks to build their own campus while George Washington Carver transformed Southern agriculture. Source: BlackStory Archive / NPS.',
  },
  {
    id: 'fact-rosenwald-schools',
    domain: 'hbcu',
    kicker: 'EDUCATION · SOUTHERN STATES · 1917',
    kind: 'organization',
    icon: 'school',
    headline:
      'Formalized in 1917, the Julius Rosenwald Fund partnered with Black community fundraising drives to build thousands of rural Southern schools.',
    body: 'Working from a Tuskegee pilot program, local Black families raised cash, land, and volunteer labor alongside state matching funds and Rosenwald grants, creating a network of schoolhouses across the Jim Crow South.',
    source: 'National Trust for Historic Preservation / Fisk University Rosenwald Archives',
    entityId: 'gap_rosenwald_fund',
    shareText:
      'Did you know: Formalized in 1917, the Julius Rosenwald Fund partnered with local Black community drives and state grants to build thousands of rural schools across the Jim Crow South. Source: BlackStory Archive / Fisk Rosenwald Archives.',
  },
  {
    id: 'fact-uncf-1944',
    domain: 'hbcu',
    kicker: 'HIGHER EDUCATION · NEW YORK & WASHINGTON · 1944',
    kind: 'organization',
    icon: 'school',
    headline:
      'Tuskegee president Frederick D. Patterson joined Mary McLeod Bethune and 27 college presidents in April 1944 to launch the United Negro College Fund.',
    body: 'Pooling fundraising appeals across 27 struggling private Black colleges instead of competing singly cut administrative costs and raised $760,000 in its opening 1944 campaign.',
    source: 'United Negro College Fund Historical Records / Tuskegee Archives',
    entityId: 'ent_research_case_20260902_united-negro-college-fund',
    shareText:
      'Did you know: On April 25, 1944, Tuskegee president Frederick D. Patterson, Mary McLeod Bethune, and 27 college presidents launched the United Negro College Fund, raising $760,000 in its first joint campaign. Source: BlackStory Archive / UNCF Records.',
  },

  // === BLACK BANKING, BUSINESS & LABOR ===
  {
    id: 'fact-cnlu-1869',
    domain: 'business',
    kicker: 'LABOR · WASHINGTON, D.C. · 1869',
    kind: 'organization',
    icon: 'work',
    headline:
      'In December 1869, 214 delegates met in Washington, D.C. to found the Colored National Labor Union when white trade unions barred Black workers.',
    body: 'Bringing together Baltimore caulkers’ leader Isaac Myers and Reconstruction activists, the union petitioned Congress for public education, homestead access, and equal craft-union representation.',
    source: 'Library of Congress / Labor History Archives',
    entityId: 'ent_colored_national_labor_union_001',
    shareText:
      'Did you know: In December 1869, 214 delegates met in Washington, D.C. to organize the Colored National Labor Union after white craft unions excluded Black workers. Source: BlackStory Archive / Library of Congress.',
  },
  {
    id: 'fact-true-reformers-1889',
    domain: 'business',
    kicker: 'BANKING · RICHMOND, VA · 1889',
    kind: 'organization',
    icon: 'wealth',
    headline:
      'True Reformers Bank opened in Richmond’s Jackson Ward on April 3, 1889 as the first bank in the United States chartered and run by African Americans.',
    body: 'Founded by Rev. William Washington Browne out of a mutual-benefit lodge, the bank began in Browne’s own home before moving to North Second Street and remained open in currency through the Panic of 1893 when larger banks suspended payouts.',
    source: 'Federal Reserve History / Virginia Museum of History and Culture',
    entityId: 'ent_research_case_20260902_true-reformers-bank-richmond',
    shareText:
      'Did you know: True Reformers Bank opened in Richmond’s Jackson Ward on April 3, 1889 as the first bank in the U.S. chartered and run by African Americans, staying open through the Panic of 1893. Source: BlackStory Archive / Federal Reserve History.',
  },
  {
    id: 'fact-maggie-walker-1903',
    domain: 'business',
    kicker: 'BANKING · RICHMOND, VA · 1903',
    kind: 'person',
    icon: 'wealth',
    headline:
      'Maggie Lena Walker chartered the St. Luke Penny Savings Bank in Richmond in 1903, becoming the first woman of any race to charter a U.S. bank.',
    body: 'Leading the Independent Order of St. Luke, Walker served as bank president for nearly three decades, helping Black Richmonders finance homes and small businesses and later merging two sister institutions into Consolidated Bank and Trust.',
    source: 'National Park Service, Maggie L. Walker NHS / Federal Reserve Bank of Richmond',
    entityId: 'ent_maggie_l_walker_001',
    shareText:
      'Did you know: Maggie Lena Walker chartered the St. Luke Penny Savings Bank in Richmond in 1903, becoming the first woman of any race to charter a U.S. bank. Source: BlackStory Archive / National Park Service.',
  },
  {
    id: 'fact-alonzo-herndon',
    domain: 'business',
    kicker: 'INSURANCE & ENTERPRISE · ATLANTA, GA · 1905',
    kind: 'person',
    icon: 'wealth',
    headline:
      'Born into slavery in 1858, Alonzo Herndon built a string of Atlanta barbershops and founded Atlanta Life Insurance Company in 1905.',
    body: 'Acquiring a struggling mutual aid association in 1905 and investing in more than 100 Atlanta rental homes, Herndon grew Atlanta Life across multiple states into one of the nation’s largest Black-owned financial institutions.',
    source: 'Herndon Home National Historic Landmark / Atlanta History Center',
    entityId: 'gap_alonzo_herndon',
    shareText:
      'Did you know: Born into slavery in 1858, Alonzo Herndon built Atlanta’s premier barbershops, acquired over 100 rental properties, and founded Atlanta Life Insurance Company in 1905. Source: BlackStory Archive / NRHP.',
  },
  {
    id: 'fact-madam-cj-walker',
    domain: 'business',
    kicker: 'ENTERPRISE · INDIANAPOLIS & NEW YORK · 1905-1919',
    kind: 'person',
    icon: 'wealth',
    headline:
      'Madam C. J. Walker (Sarah Breedlove) built a national hair-care manufacturing and sales-agent network that trained tens of thousands of Black women.',
    body: 'Starting from St. Louis and Denver before establishing headquarters in Indianapolis and her Villa Lewaro estate in New York, Walker paired product manufacturing with agent conventions, philanthropy, and anti-lynching advocacy.',
    source: 'Indiana Historical Society / National Register of Historic Places',
    entityId: 'ent_madam_cj_walker_001',
    shareText:
      'Did you know: Madam C. J. Walker built a national hair-care enterprise from Indianapolis that trained tens of thousands of Black women sales agents and funded civil rights and educational causes. Source: BlackStory Archive / Indiana Historical Society.',
  },
  {
    id: 'fact-mf-bank',
    domain: 'business',
    kicker: 'BANKING · DURHAM, NC · 1933',
    kind: 'organization',
    icon: 'wealth',
    headline:
      'Mechanics and Farmers Bank reopened without restrictions after the 1933 federal bank holiday and became the first North Carolina institution certified for FHA lending in 1935.',
    body: 'Chartered by nine Black incorporators in 1907, its policy of small loans to farmers, laborers, and homebuyers saved more than 500 Black-owned farms and homes in the 1920s and carried it through the Depression as one of eight surviving Black banks.',
    source: 'NC General Assembly Charter / Federal Reserve Bank of Richmond',
    entityId: 'ent_research_case_20260902_mechanics-and-farmers-bank-durham',
    shareText:
      'Did you know: Mechanics and Farmers Bank (Durham, NC, chartered by nine Black incorporators in 1907) reopened without restrictions after the 1933 bank holiday, became North Carolina’s first FHA-certified lender in 1935, and saved over 500 Black farms and homes in the 1920s. Source: BlackStory Archive / Federal Reserve Bank of Richmond.',
  },
  {
    id: 'fact-bscp-1925',
    domain: 'business',
    kicker: 'LABOR · NEW YORK & CHICAGO · 1925-1937',
    kind: 'organization',
    icon: 'work',
    headline:
      'Organized in 1925 under A. Philip Randolph, the Brotherhood of Sleeping Car Porters won the first major Black labor contract with the Pullman Company in 1937.',
    body: 'After twelve years of organizing against firings and company unions, Pullman porters secured union recognition, shorter hours, and wage gains that helped anchor a Black middle class and fund civil rights campaigns.',
    source: 'Library of Congress / National Park Service',
    entityId: 'ent_brotherhood_sleeping_car_porters_001',
    shareText:
      'Did you know: Founded in 1925 under A. Philip Randolph, the Brotherhood of Sleeping Car Porters won collective bargaining recognition from the Pullman Company in 1937, the first major Black union contract. Source: BlackStory Archive / NPS.',
  },
  {
    id: 'fact-freedom-national-bank',
    domain: 'business',
    kicker: 'BANKING · HARLEM, NY · 1964',
    kind: 'organization',
    icon: 'wealth',
    headline:
      'Founded in 1964 on 125th Street by Jackie Robinson and Dunbar McLaurin, Freedom National Bank grew into New York State’s largest Black-owned bank.',
    body: 'Launched when mainstream banks routinely denied commercial and mortgage credit in Harlem and Bedford-Stuyvesant, Freedom National financed local Black-owned stores and churches until closing in 1990.',
    source: 'New York Public Library Schomburg Center / Federal Deposit Insurance Records',
    entityId: 'ent_research_case_20260902_freedom-national-bank-harlem',
    shareText:
      'Did you know: Founded in 1964 on 125th Street in Harlem by investors including Jackie Robinson and Dunbar McLaurin, Freedom National Bank became New York’s largest Black-owned commercial bank. Source: BlackStory Archive / NYPL Schomburg Center.',
  },
  {
    id: 'fact-liberty-bank-seattle',
    domain: 'business',
    kicker: 'BANKING · SEATTLE, WA · 1968',
    kind: 'institution',
    icon: 'wealth',
    headline:
      'Opened May 31, 1968 in Seattle’s Central District, Liberty Bank became Washington State’s first majority Black-owned bank.',
    body: 'Organized to counter redlining that shut Central District residents out of conventional loans, more than 500 community stockholders (about 80 percent Black, alongside Japanese American and Jewish business allies) capitalized the charter.',
    source: 'HistoryLink Washington / Seattle Municipal Archives',
    entityId: 'ent_research_case_20260902_liberty-bank-seattle',
    shareText:
      'Did you know: Liberty Bank opened May 31, 1968 in Seattle’s Central District as Washington State’s first majority Black-owned bank, backed by over 500 local stockholders to counter redlining. Source: BlackStory Archive / HistoryLink.',
  },

  // === BLACK TOWNS, CIVIC ANCHORS & DIVINE NINE ===
  {
    id: 'fact-fort-mose-1738',
    domain: 'civic',
    kicker: 'BLACK TOWN · ST. AUGUSTINE, FL · 1738',
    kind: 'place',
    icon: 'place',
    headline:
      'Chartered in 1738 by Spanish Florida, Fort Mose was the first legally sanctioned free Black town in what is now the United States.',
    body: 'Led by Captain Francisco Menendez, formerly enslaved Africans who escaped British Carolina established a fortified free community north of St. Augustine nearly four decades before the American Revolution.',
    source: 'National Park Service / Florida State Parks',
    entityId: 'ent_fort_mose_001',
    shareText:
      'Did you know: Chartered in 1738 north of St. Augustine, Florida, Fort Mose was the first legally sanctioned free Black settlement in what is now the United States. Source: BlackStory Archive / National Park Service.',
  },
  {
    id: 'fact-african-lodge-1775',
    domain: 'civic',
    kicker: 'MUTUAL AID · BOSTON, MA · 1775',
    kind: 'organization',
    icon: 'organization',
    headline:
      'Founded in Boston by Prince Hall and fourteen free Black men in the 1770s, African Lodge No. 459 launched Prince Hall Freemasonry, the oldest continuously active Black organization in the U.S.',
    body: 'Turned away by Boston’s white Masonic lodge in 1775, Prince Hall and his peers received initiation from an Irish military lodge and secured an official charter from the Grand Lodge of England in 1784.',
    source: 'Massachusetts Historical Society / Museum of African American History Boston',
    entityId: 'ent_research_case_20260902_african-lodge-no-459',
    shareText:
      'Did you know: Founded in Boston in the 1770s by Prince Hall and fourteen free Black men, African Lodge No. 459 established Prince Hall Freemasonry, the oldest continuously active Black organization in the United States. Source: BlackStory Archive / MAAH Boston.',
  },
  {
    id: 'fact-nicodemus-1877',
    domain: 'civic',
    kicker: 'BLACK TOWN · GRAHAM COUNTY, KS · 1877',
    kind: 'place',
    icon: 'place',
    headline:
      'Founded in 1877 by Black homesteaders from Kentucky, Nicodemus, Kansas is the oldest surviving Black town west of the Mississippi River.',
    body: 'By 1880, Exoduster settlers in Nicodemus operated a bank, two hotels, three churches, and general stores; five original buildings remain preserved inside Nicodemus National Historic Site, established in 1996.',
    source: 'National Park Service, Nicodemus NHS',
    entityId: 'ent_nicodemus_001',
    shareText:
      'Did you know: Founded in 1877 by Kentucky homesteaders in Kansas, Nicodemus is the oldest surviving Black town west of the Mississippi and is preserved as a National Historic Site. Source: BlackStory Archive / National Park Service.',
  },
  {
    id: 'fact-princeville-1885',
    domain: 'civic',
    kicker: 'BLACK TOWN · EDGECOMBE COUNTY, NC · 1885',
    kind: 'place',
    icon: 'place',
    headline:
      'Settled as Freedom Hill in 1865 and incorporated Feb. 20, 1885, Princeville, North Carolina is the oldest U.S. town incorporated by African Americans.',
    body: 'Built by freedpeople along the Tar River after emancipation and named for carpenter Turner Prince, residents rebuilt the town repeatedly after major floods to preserve its municipal charter and community land.',
    source: 'North Carolina State Archives / NCpedia',
    entityId: 'ent_princeville_nc_001',
    shareText:
      'Did you know: Settled as Freedom Hill in 1865 and incorporated Feb. 20, 1885, Princeville, North Carolina is the oldest U.S. town incorporated by African Americans. Source: BlackStory Archive / NC State Archives.',
  },
  {
    id: 'fact-eatonville-1887',
    domain: 'civic',
    kicker: 'BLACK TOWN · ORANGE COUNTY, FL · 1887',
    kind: 'place',
    icon: 'place',
    headline:
      'Incorporated August 15, 1887 by 27 registered Black voters, Eatonville, Florida is the oldest incorporated African American municipality still governed as a town.',
    body: 'Home to the Hungerford Normal and Industrial School (1897) and the childhood town of writer and anthropologist Zora Neale Hurston, Eatonville anchored both Black municipal governance and Southern literary history.',
    source: 'National Register of Historic Places / Town of Eatonville Records',
    entityId: 'ent_eatonville_001',
    shareText:
      'Did you know: Incorporated August 15, 1887 by 27 registered Black voters, Eatonville, Florida is the oldest incorporated African American municipality in the U.S. and Zora Neale Hurston’s childhood home. Source: BlackStory Archive / NRHP.',
  },
  {
    id: 'fact-nacwc-1896',
    domain: 'civic',
    kicker: 'CIVIC ORGANIZING · WASHINGTON, D.C. · 1896',
    kind: 'organization',
    icon: 'organization',
    headline:
      'Founded in July 1896 with Mary Church Terrell as first president, the National Association of Colored Women’s Clubs grew to nearly 100,000 members by 1916.',
    body: 'Uniting over 300 local women’s clubs under the motto "Lifting As We Climb," the network built kindergartens, settlement houses, suffrage leagues, and national anti-lynching coalitions.',
    source: 'Library of Congress / National Park Service',
    entityId: 'gap_national_association_of_colored_women_s_clubs',
    shareText:
      'Did you know: Founded in July 1896 under Mary Church Terrell, the National Association of Colored Women’s Clubs united over 300 Black women’s clubs and nearly 100,000 members by 1916 for education and voting rights. Source: BlackStory Archive / Library of Congress.',
  },
  {
    id: 'fact-boley-1903',
    domain: 'civic',
    kicker: 'BLACK TOWN · OKFUSKEE COUNTY, OK · 1903',
    kind: 'place',
    icon: 'place',
    headline:
      'Founded in 1903 and incorporated in 1905, Boley, Oklahoma grew into one of the largest all-Black towns in Indian Territory with its own bank, electric plant, and newspapers.',
    body: 'At its peak Boley supported cotton gins, a nationally chartered Black bank, hotels, and a college, earning National Historic Landmark status (NR 75001568) as a documented center of Black self-governance.',
    source: 'Encyclopedia of Oklahoma History and Culture / NRHP 75001568',
    entityId: 'ent_boley_historic_district_001',
    shareText:
      'Did you know: Founded in 1903 in Indian Territory, Boley, Oklahoma built its own bank, electric plant, and newspapers as one of the largest all-Black towns in the United States. Source: BlackStory Archive / NRHP 75001568.',
  },
  {
    id: 'fact-divine-nine-origins',
    domain: 'civic',
    kicker: 'CIVIC · CORNELL & HOWARD · 1906-1908',
    kind: 'organization',
    icon: 'organization',
    headline:
      'Alpha Phi Alpha (Cornell, 1906) and Alpha Kappa Alpha (Howard, 1908) launched the collegiate Greek-letter network now known as the Divine Nine.',
    body: 'Starting as study and mutual-aid circles on campuses where Black students faced housing and social exclusion, the nine National Pan-Hellenic Council organizations built nationwide voter-registration, scholarship, and civil rights infrastructure.',
    source: 'BlackStory Divine Nine Archive / NPHC Historical Records',
    entityId: 'divine-nine-org-alpha-phi-alpha',
    shareText:
      'Did you know: Alpha Phi Alpha (Cornell, 1906) and Alpha Kappa Alpha (Howard, 1908) launched the Black collegiate Greek-letter network that became the Divine Nine. Source: BlackStory Archive.',
  },
  {
    id: 'fact-allensworth-1908',
    domain: 'civic',
    kicker: 'BLACK TOWN · TULARE COUNTY, CA · 1908',
    kind: 'place',
    icon: 'place',
    headline:
      'Retired Army chaplain Lt. Col. Allen Allensworth and Prof. William Payne founded Allensworth in 1908 as the only California town financed and governed by African Americans.',
    body: 'Settlers built a school district, library, hotel, and businesses in Tulare County; Allensworth had retired in 1906 as the highest-ranking African American officer in the U.S. Army after serving with the 24th Infantry Buffalo Soldiers.',
    source: 'California State Parks / National Register of Historic Places',
    entityId: 'ent_allensworth_001',
    shareText:
      'Did you know: Retired Buffalo Soldier chaplain Lt. Col. Allen Allensworth and Prof. William Payne founded Allensworth in 1908 as the only California town financed and governed by African Americans. Source: BlackStory Archive / CA State Parks.',
  },

  // === LAW, VOTING & CONSTITUTIONAL MILESTONES ===
  {
    id: 'fact-civil-rights-act-1866',
    domain: 'law',
    kicker: 'STATUTE · U.S. CONGRESS · 1866',
    kind: 'law',
    icon: 'law',
    headline:
      'Enacted April 9, 1866 over President Andrew Johnson’s veto, the Civil Rights Act of 1866 became the first federal law declaring U.S.-born residents equal citizens.',
    body: 'Written to protect freedpeople’s contract, property, and court rights against Southern Black Codes, the statute later served in Jones v. Alfred H. Mayer Co. (1968) to bar private racial discrimination in property sales.',
    source: 'U.S. Statutes at Large (14 Stat. 27) / National Archives',
    entityId: 'ent_law_civil_rights_act_1866',
    shareText:
      'Did you know: Passed April 9, 1866 over Andrew Johnson’s veto, the Civil Rights Act of 1866 was the first federal law affirming birthright citizenship and equal property and contract rights. Source: BlackStory Archive / National Archives.',
  },
  {
    id: 'fact-hiram-revels-1870',
    domain: 'law',
    kicker: 'RECONSTRUCTION · MISSISSIPPI · 1870',
    kind: 'person',
    icon: 'voting',
    headline:
      'Seated in February 1870, Mississippi’s Hiram R. Revels became the first African American in the U.S. Senate and later founding president of Alcorn University.',
    body: 'Taking the Senate seat previously held by Jefferson Davis, Revels served during Reconstruction before returning to Mississippi to lead Alcorn, the nation’s first state-supported land-grant college for Black students.',
    source: 'U.S. Senate Historical Office / Alcorn State University Archives',
    entityId: 'ent_hiram_revels_001',
    shareText:
      'Did you know: Seated in February 1870, Mississippi’s Hiram R. Revels became the first Black U.S. Senator and later became founding president of Alcorn, the first Black land-grant university. Source: BlackStory Archive / U.S. Senate Historical Office.',
  },
  {
    id: 'fact-pbs-pinchback-1872',
    domain: 'law',
    kicker: 'RECONSTRUCTION · LOUISIANA · 1872',
    kind: 'person',
    icon: 'law',
    headline:
      'Union Army officer and Louisiana state senator P. B. S. Pinchback served as acting governor of Louisiana from December 1872 to January 1873.',
    body: 'Becoming the first African American governor of a U.S. state, Pinchback later helped establish Southern University in New Orleans before serving on its board.',
    source: 'Louisiana State Archives / U.S. House Historian',
    entityId: 'ent_pbs_pinchback_001',
    shareText:
      'Did you know: P. B. S. Pinchback became the first Black governor of a U.S. state when he served as acting governor of Louisiana in December 1872, and later helped found Southern University. Source: BlackStory Archive / Louisiana State Archives.',
  },
  {
    id: 'fact-oscar-de-priest-1928',
    domain: 'law',
    kicker: 'CONGRESS · CHICAGO, IL · 1928',
    kind: 'person',
    icon: 'voting',
    headline:
      'Chicago alderman Oscar De Priest ended a 28-year absence of Black members in Congress when he took his House seat in 1929.',
    body: 'After Jim Crow disfranchisement erased Black congressional representation from 1901 to 1929, Great Migration voters on Chicago’s South Side elected De Priest in November 1928 as the first Black member of Congress from outside the South.',
    source: 'Office of the Historian, U.S. House of Representatives',
    entityId: 'ent_oscar_de_priest_001',
    shareText:
      'Did you know: After 28 years with zero Black members in Congress (1901-1929), Chicago voters elected Oscar De Priest in 1928 as the first Black member of Congress from outside the South. Source: BlackStory Archive / U.S. House Historian.',
  },
  {
    id: 'fact-jane-bolin-1939',
    domain: 'law',
    kicker: 'JUDICIARY · NEW YORK, NY · 1939',
    kind: 'person',
    icon: 'law',
    headline:
      'Yale Law School’s first Black woman graduate, Jane M. Bolin, became the first Black woman judge in the United States in 1939.',
    body: 'Appointed by Mayor Fiorello La Guardia to New York City’s Domestic Relations Court at the 1939 World’s Fair, Bolin served forty years on the bench and ended racial segregation in court-assigned probation and foster-care placements.',
    source: 'New York City Municipal Archives / Yale Law School Archives',
    entityId: 'ent_jane_bolin_001',
    shareText:
      'Did you know: Jane M. Bolin, the first Black woman to graduate from Yale Law School, became the first Black woman judge in the U.S. in 1939 and served 40 years on New York’s Family Court. Source: BlackStory Archive / NYC Municipal Archives.',
  },
  {
    id: 'fact-pauli-murray',
    domain: 'law',
    kicker: 'LEGAL STRATEGY · 1944',
    kind: 'person',
    icon: 'law',
    headline:
      'Pauli Murray wrote the 1944 law thesis that helped shape the NAACP strategy behind Brown v. Board of Education.',
    body: 'A decade before the 1954 ruling, Murray argued at Howard Law School that civil rights litigators should attack "separate but equal" directly under the Fourteenth Amendment rather than arguing solely for equalized funding.',
    source: 'Schlesinger Library, Harvard University / Pauli Murray Center',
    entityId: 'ent_pauli_murray_001',
    shareText:
      'Did you know: Pauli Murray’s 1944 Howard Law thesis laid out the constitutional argument to attack "separate but equal" directly, influencing the NAACP brief in Brown v. Board (1954). Source: BlackStory Archive / Schlesinger Library.',
  },
  {
    id: 'fact-smith-v-allwright-1944',
    domain: 'law',
    kicker: 'SUPREME COURT · 321 U.S. 649 · 1944',
    kind: 'case',
    icon: 'case',
    headline:
      'In Smith v. Allwright (1944), the Supreme Court ruled 8-1 to strike down the Texas Democratic Party’s whites-only primary.',
    body: 'Brought by Houston dentist Lonnie E. Smith and argued by Thurgood Marshall and William H. Hastie, the April 3, 1944 ruling held that excluding Black voters from decisive party primaries constituted unconstitutional state action under the Fifteenth Amendment.',
    source: 'U.S. Reports, 321 U.S. 649 (1944) / Library of Congress',
    entityId: 'ent_case_smith_v_allwright_1944',
    shareText:
      'Did you know: In Smith v. Allwright (1944), brought by Houston dentist Lonnie E. Smith and argued by Thurgood Marshall, the Supreme Court struck down Southern whites-only primaries 8-1. Source: BlackStory Archive / 321 U.S. 649.',
  },
  {
    id: 'fact-shelley-v-kraemer-1948',
    domain: 'law',
    kicker: 'SUPREME COURT · 334 U.S. 1 · 1948',
    kind: 'case',
    icon: 'case',
    headline:
      'In Shelley v. Kraemer (1948), the Supreme Court ruled that state courts cannot enforce racially restrictive housing covenants.',
    body: 'Decided May 3, 1948 in a St. Louis dispute brought by J. D. and Ethel Shelley, the unanimous Court held that judicial enforcement of private racial deed covenants violates the Fourteenth Amendment’s Equal Protection Clause.',
    source: 'U.S. Reports, 334 U.S. 1 (1948) / Library of Congress',
    entityId: 'ent_case_shelley_v_kraemer_1948',
    shareText:
      'Did you know: Decided May 3, 1948 in a St. Louis home purchase case, Shelley v. Kraemer ruled unanimously that state courts cannot constitutionally enforce racially restrictive housing covenants. Source: BlackStory Archive / 334 U.S. 1.',
  },
  {
    id: 'fact-constance-baker-motley',
    domain: 'law',
    kicker: 'FEDERAL BENCH · NEW YORK, NY · 1966',
    kind: 'person',
    icon: 'law',
    headline:
      'NAACP Legal Defense Fund litigator Constance Baker Motley won 9 of 10 Supreme Court arguments before becoming the first Black woman federal judge in 1966.',
    body: 'Writing the original complaint in Brown v. Board of Education and representing James Meredith, Martin Luther King Jr., and Birmingham students, Motley was confirmed to the U.S. District Court for the Southern District of New York in 1966.',
    source: 'Federal Judicial Center / NAACP Legal Defense Fund Archives',
    entityId: 'ent_constance_baker_motley_001',
    shareText:
      'Did you know: Constance Baker Motley won nine of ten cases she argued at the U.S. Supreme Court before becoming the first Black woman appointed to the federal bench in 1966. Source: BlackStory Archive / Federal Judicial Center.',
  },
  {
    id: 'fact-shirley-chisholm-1968',
    domain: 'law',
    kicker: 'CONGRESS · BROOKLYN, NY · 1968-1972',
    kind: 'person',
    icon: 'voting',
    headline:
      'Elected from Brooklyn in November 1968, Shirley Chisholm became the first Black woman in Congress and sought the 1972 Democratic presidential nomination.',
    body: 'Serving seven House terms, Chisholm co-founded the Congressional Black Caucus in 1971 and the National Women’s Political Caucus, campaigning in 1972 under the banner "Unbought and Unbossed."',
    source: 'Office of the Historian, U.S. House of Representatives',
    entityId: 'ent_shirley_chisholm_001',
    shareText:
      'Did you know: Elected from Brooklyn in 1968 as the first Black woman in Congress, Shirley Chisholm co-founded the Congressional Black Caucus in 1971 and ran for a major-party presidential nomination in 1972. Source: BlackStory Archive / U.S. House Historian.',
  },

  // === BLACK PRESS, LITERATURE & CHALLENGED BOOKS ===
  {
    id: 'fact-north-star-1847',
    domain: 'press',
    kicker: 'BLACK PRESS · ROCHESTER, NY · 1847',
    kind: 'publication',
    icon: 'publication',
    headline:
      'Frederick Douglass launched The North Star in Rochester, New York on December 3, 1847 with proceeds from his British speaking tour.',
    body: 'Publishing under the motto "Right is of no Sex - Truth is of no Color - God is the Father of us all, and we are all Brethren," Douglass and Martin Delany put abolitionist journalism directly under Black editorial control.',
    source: 'Library of Congress Chronicling America / Rochester Museum & Science Center',
    entityId: 'ent_north_star_newspaper_001',
    shareText:
      'Did you know: Frederick Douglass launched The North Star in Rochester on December 3, 1847 using earnings from his British lecture tour to secure independent Black editorial control. Source: BlackStory Archive / Library of Congress.',
  },
  {
    id: 'fact-savannah-tribune-1875',
    domain: 'press',
    kicker: 'BLACK PRESS · SAVANNAH, GA · 1875',
    kind: 'publication',
    icon: 'publication',
    headline:
      'Launched in 1875 by John H. Deveaux, the Savannah Tribune published for decades under editor Solomon C. Johnson to challenge Jim Crow in coastal Georgia.',
    body: 'Revived as the Savannah Tribune in 1886 and edited by Johnson from 1889 to 1954, the weekly documented local Black civic institutions and helped coordinate Savannah’s 1906 streetcar boycott.',
    source: 'Georgia Historical Society / Library of Congress Chronicling America',
    entityId: 'ent_savannah_tribune_001',
    shareText:
      'Did you know: Founded in 1875 by John H. Deveaux and led for 65 years by Solomon C. Johnson (1889-1954), the Savannah Tribune helped organize coastal Georgia’s early streetcar boycotts. Source: BlackStory Archive / Georgia Historical Society.',
  },
  {
    id: 'fact-richmond-planet-1883',
    domain: 'press',
    kicker: 'BLACK PRESS · RICHMOND, VA · 1883',
    kind: 'publication',
    icon: 'publication',
    headline:
      'Founded in 1883 and edited by John Mitchell Jr. from 1884 to 1929, the Richmond Planet became a leading Southern Black voice for voting rights and anti-lynching reporting.',
    body: 'Mitchell’s fearless reporting earned him the nickname "The Fighting Editor," and digitized runs of the Planet survive today in the Library of Virginia’s Virginia Chronicle collections.',
    source: 'Library of Virginia, Virginia Chronicle',
    entityId: 'ent_richmond_planet_001',
    shareText:
      'Did you know: Founded in 1883 and edited by John Mitchell Jr. from 1884 to 1929, the Richmond Planet led Southern reporting against lynching and disenfranchisement; runs survive in Virginia Chronicle. Source: BlackStory Archive / Library of Virginia.',
  },
  {
    id: 'fact-chicago-defender',
    domain: 'press',
    kicker: 'PUBLICATION · CHICAGO, IL · 1905',
    kind: 'publication',
    icon: 'publication',
    headline:
      'Robert S. Abbott launched the Chicago Defender in 1905 with an initial press run of 300 copies.',
    body: 'Carried south by Pullman porters, the paper paired job listings, train schedules, and editorials to become one of the leading voices encouraging Southern Black families to move north during the Great Migration.',
    source: 'Chicago History Museum / Library of Congress Chronicling America',
    entityId: 'ent_chicago_defender_001',
    shareText:
      'Did you know: Founded in 1905 with 300 copies, Robert S. Abbott’s Chicago Defender used job listings, train schedules, and Pullman porter distribution to reach readers across the South during the Great Migration. Source: BlackStory Archive / Library of Congress.',
  },
  {
    id: 'fact-pittsburgh-courier-1907',
    domain: 'press',
    kicker: 'BLACK PRESS · PITTSBURGH, PA · 1907-1942',
    kind: 'publication',
    icon: 'publication',
    headline:
      'Founded in 1907 and built by editor Robert Lee Vann, the Pittsburgh Courier reached 250,000 circulation across 14 cities and launched the WWII "Double V" campaign.',
    body: 'By 1940 the Courier was one of the widest-read Black weeklies in the United States, championing victory over fascism abroad and segregation at home in 1942.',
    source: 'Carnegie Library of Pittsburgh / Library of Congress',
    entityId: 'ent_pittsburgh_courier_001',
    shareText:
      'Did you know: Founded in 1907 and expanded under editor Robert Lee Vann to 250,000 copies across 14 cities by 1940, the Pittsburgh Courier launched the WWII "Double V" campaign. Source: BlackStory Archive / Library of Congress.',
  },
  {
    id: 'fact-green-book',
    domain: 'press',
    kicker: 'PUBLICATION · HARLEM, NY · 1936',
    kind: 'publication',
    icon: 'publication',
    headline:
      'Postal worker Victor Hugo Green launched The Negro Motorist Green Book in 1936; his wife Alma D. Green and successors kept it publishing through 1966-67.',
    body: 'Starting with listings in the New York metro area and growing nationwide, the annual travel guide directed Black motorists to hotels, restaurants, and service stations that welcomed them during Jim Crow. After Victor Green died in October 1960, Alma D. Green and later publishers continued the guide through its final 1966-67 edition.',
    source: 'New York Public Library Schomburg Center Digital Collections',
    entityId: 'ent_green_book_001',
    shareText:
      'Did you know: Harlem postal worker Victor Hugo Green launched The Negro Motorist Green Book in 1936, and after his death in 1960 his wife Alma D. Green and successors kept the guide running through 1966-67. Source: BlackStory Archive / NYPL Schomburg Center.',
  },
  {
    id: 'fact-toni-morrison-1993',
    domain: 'press',
    kicker: 'LITERATURE · HOWARD & PRINCETON · 1993',
    kind: 'person',
    icon: 'books',
    headline:
      'Howard University graduate Toni Morrison became the first Black woman to win the Nobel Prize in Literature in 1993, yet her novels remain among the most frequently challenged books in U.S. schools.',
    body: 'Author of The Bluest Eye (1970), Sula (1973), Song of Solomon (1977), and Pulitzer winner Beloved (1987), Morrison taught at Princeton from 1989 to 2006; her works appear repeatedly in PEN America and ALA district challenge logs.',
    source: 'Nobel Prize Archives / ALA & PEN America Challenge Records',
    entityId: 'ent_toni_morrison_001',
    shareText:
      'Did you know: Toni Morrison won the 1993 Nobel Prize in Literature and the Pulitzer for Beloved, yet The Bluest Eye, Beloved, Sula, and Song of Solomon remain among the most challenged titles in U.S. school records. Source: BlackStory Archive / Nobel & ALA.',
  },
  {
    id: 'fact-maya-angelou-1993',
    domain: 'press',
    kicker: 'LITERATURE · WINSTON-SALEM & D.C. · 1969-1993',
    kind: 'person',
    icon: 'books',
    headline:
      'Author of I Know Why the Caged Bird Sings (1969), Maya Angelou became the first woman and first Black poet to deliver a U.S. presidential inaugural poem in 1993.',
    body: 'Appointed Wake Forest University’s first Reynolds Professor of American Studies in 1982, Angelou read "On the Pulse of Morning" on January 20, 1993; her 1969 memoir also sits among the most frequently challenged classics in ALA school logs.',
    source: 'Wake Forest University Archives / ALA Frequently Challenged Books',
    entityId: 'ent_maya_angelou_001',
    shareText:
      'Did you know: Maya Angelou became the first woman and first Black poet to read a U.S. presidential inaugural poem in 1993, while her 1969 memoir I Know Why the Caged Bird Sings remains a frequently challenged school classic. Source: BlackStory Archive / ALA.',
  },

  // === ARTS, MUSIC, THEATER & FILM ===
  {
    id: 'fact-alain-locke-harlem',
    domain: 'arts',
    kicker: 'PHILOSOPHY & ARTS · WASHINGTON, D.C. · 1907-1925',
    kind: 'person',
    icon: 'story',
    headline:
      'Selected in 1907 as the first African American Rhodes Scholar, Alain Locke chaired Howard University’s philosophy department and edited The New Negro (1925).',
    body: 'Studying at Oxford’s Hertford College from 1907 to 1910, Locke returned to teach at Howard for nearly four decades and championed the writers, painters, and musicians of the Harlem Renaissance.',
    source: 'Howard University Moorland-Spingarn Research Center / Rhodes Trust',
    entityId: 'ent_alain_locke_001',
    shareText:
      'Did you know: First Black Rhodes Scholar Alain Locke (1907) chaired Howard University’s philosophy department for nearly 40 years and edited The New Negro (1925), anchoring the Harlem Renaissance. Source: BlackStory Archive / Howard MSRC.',
  },
  {
    id: 'fact-aaron-douglas-1925',
    domain: 'arts',
    kicker: 'VISUAL ARTS · NEW YORK & NASHVILLE · 1925',
    kind: 'person',
    icon: 'design',
    headline:
      'Painter Aaron Douglas became the University of Nebraska’s first Black fine arts graduate in 1922 before serving as the Harlem Artists Guild’s first president.',
    body: 'Moving to Harlem in 1925 and illustrating works by Langston Hughes, James Weldon Johnson, and The Crisis, Douglas later founded Fisk University’s art department and pressed the 1930s WPA to commission Black artists.',
    source: 'Kansas Historical Society / Fisk University Galleries',
    entityId: 'disc_aaron_douglas_q4661979',
    shareText:
      'Did you know: Aaron Douglas became the University of Nebraska’s first Black BFA graduate in 1922, led the Harlem Artists Guild, and founded Fisk University’s art department. Source: BlackStory Archive / Fisk University.',
  },
  {
    id: 'fact-duke-ellington-1927',
    domain: 'arts',
    kicker: 'MUSIC · HARLEM, NY · 1927',
    kind: 'person',
    icon: 'story',
    headline:
      'Duke Ellington’s orchestra began its Cotton Club residency on December 4, 1927, using live nationwide radio broadcasts to bring Black big-band composition coast to coast.',
    body: 'Composing hundreds of works including "Black, Brown and Beige," Ellington received the Presidential Medal of Freedom in 1969 and a special posthumous Pulitzer Prize citation in 1999.',
    source: 'Smithsonian National Museum of American History / Pulitzer Prize Archives',
    entityId: 'ent_duke_ellington_001',
    shareText:
      'Did you know: Duke Ellington’s Cotton Club residency began Dec. 4, 1927 and used live coast-to-coast radio broadcasts to introduce his compositions nationally; he received a posthumous Pulitzer citation in 1999. Source: BlackStory Archive / Smithsonian.',
  },
  {
    id: 'fact-carver-theatre-1935',
    domain: 'arts',
    kicker: 'THEATER & JAZZ · BIRMINGHAM, AL · 1935',
    kind: 'place',
    icon: 'institution',
    headline:
      'Opened in 1935 in Birmingham’s Fourth Avenue Historic District, the Carver Theatre served Black audiences during segregation and today houses the Alabama Jazz Hall of Fame.',
    body: 'Built as a first-run neighborhood movie palace when downtown theaters barred Black patrons from main seating, the restored landmark anchors Fourth Avenue’s preserved Black commercial and performance district.',
    source: 'National Register of Historic Places / Alabama Jazz Hall of Fame',
    entityId: 'ent_carver_theatre_birmingham_001',
    shareText:
      'Did you know: Opened in 1935 in Birmingham’s Fourth Avenue Historic District as a Black neighborhood movie palace, the Carver Theatre now houses the Alabama Jazz Hall of Fame. Source: BlackStory Archive / NRHP.',
  },
  {
    id: 'fact-marian-anderson-1939',
    domain: 'arts',
    kicker: 'MUSIC · WASHINGTON, D.C. · 1939',
    kind: 'person',
    icon: 'story',
    headline:
      'Barred from Constitution Hall in 1939, contralto Marian Anderson sang at the Lincoln Memorial before 75,000 people and millions on radio.',
    body: 'Supported by Walter White and Eleanor Roosevelt on Easter Sunday, April 9, 1939, Anderson later broke the color barrier for leading roles at New York’s Metropolitan Opera in January 1955.',
    source: 'National Park Service / Library of Congress Marian Anderson Papers',
    entityId: 'ent_marian_anderson_001',
    shareText:
      'Did you know: After being barred from Constitution Hall in 1939, contralto Marian Anderson sang before 75,000 people at the Lincoln Memorial on Easter Sunday and debuted in a Metropolitan Opera lead role in 1955. Source: BlackStory Archive / NPS.',
  },
  {
    id: 'fact-stax-records-1957',
    domain: 'arts',
    kicker: 'MUSIC · MEMPHIS, TN · 1957-1960',
    kind: 'institution',
    icon: 'institution',
    headline:
      'Moving into a former South Memphis movie theater on East McLemore Avenue in 1960, Stax Records defined Southern soul with an integrated house band.',
    body: 'Started as Satellite Records by Jim Stewart and Estelle Axton in 1957, Stax recorded Otis Redding, Booker T. & the M.G.’s, Isaac Hayes, Carla Thomas, Sam & Dave, and the Staple Singers.',
    source: 'Stax Museum of American Soul Music / Tennessee Historical Commission',
    entityId: 'gap_stax_records',
    shareText:
      'Did you know: Moving into a converted South Memphis movie theater in 1960, Stax Records defined Southern soul with an integrated house band, recording Otis Redding, Isaac Hayes, and the Staple Singers. Source: BlackStory Archive / Stax Museum.',
  },
  {
    id: 'fact-motown-hitsville-1959',
    domain: 'arts',
    kicker: 'MUSIC · DETROIT, MI · 1959',
    kind: 'institution',
    icon: 'institution',
    headline:
      'Berry Gordy purchased 2648 West Grand Boulevard in Detroit in 1959, turning Hitsville U.S.A.’s Studio A into the birthplace of the Motown Sound.',
    body: 'Preserved by Esther Gordy Edwards as the Motown Museum in 1985, the two-story house combined family living quarters, business offices, and a converted garage studio where the Supremes, Temptations, and Stevie Wonder recorded.',
    source: 'Motown Historical Museum / Michigan Historic Preservation Office',
    entityId: 'ent_motown_museum_001',
    shareText:
      'Did you know: Berry Gordy opened Hitsville U.S.A. at 2648 West Grand Boulevard in Detroit in 1959, and Esther Gordy Edwards preserved Studio A as the Motown Museum in 1985. Source: BlackStory Archive / Motown Museum.',
  },
  {
    id: 'fact-john-coltrane-1960',
    domain: 'arts',
    kicker: 'MUSIC · NEW YORK · 1960-1965',
    kind: 'person',
    icon: 'story',
    headline:
      'Saxophonist John Coltrane reshaped modern jazz with Giant Steps (1960) and A Love Supreme (1965), earning a posthumous 2007 Pulitzer Prize special citation.',
    body: 'Drafted in part at his Dix Hills, Long Island home, A Love Supreme fused modal jazz structure with spiritual devotion; the Pulitzer board cited Coltrane’s "iconic centrality to the history of jazz."',
    source: 'Pulitzer Prize Archives / Smithsonian National Museum of American History',
    entityId: 'ent_john_coltrane_001',
    shareText:
      'Did you know: Saxophonist John Coltrane reshaped modern jazz with Giant Steps (1960) and A Love Supreme (1965) and received a 2007 posthumous Pulitzer Prize special citation. Source: BlackStory Archive / Pulitzer Archives.',
  },

  // === SPORTS (NEGRO LEAGUES, OLYMPICS, PIONEERS) ===
  {
    id: 'fact-negro-national-league-1920',
    domain: 'sports',
    kicker: 'SPORTS · KANSAS CITY, MO · 1920',
    kind: 'event',
    icon: 'organization',
    headline:
      'On February 13, 1920, Andrew "Rube" Foster and seven Black team owners met at Kansas City’s Paseo YMCA to launch the Negro National League.',
    body: 'Forming the first sustained Black professional baseball league when organized white baseball barred Black players, the Paseo YMCA building (NRHP 1991) now houses the Negro Leagues Baseball Museum’s research center.',
    source: 'Negro Leagues Baseball Museum / National Register of Historic Places',
    entityId: 'ent_negro_national_league_001',
    shareText:
      'Did you know: On Feb. 13, 1920, Rube Foster and seven Black team owners met at Kansas City’s Paseo YMCA to organize the Negro National League, the first sustained Black major baseball circuit. Source: BlackStory Archive / NLBM.',
  },
  {
    id: 'fact-rickwood-field-1920',
    domain: 'sports',
    kicker: 'SPORTS · BIRMINGHAM, AL · 1920',
    kind: 'place',
    icon: 'place',
    headline:
      'Opened in 1910, Birmingham’s Rickwood Field hosted the Birmingham Black Barons starting in 1920 and showcased Willie Mays, Satchel Paige, and Mule Suttles.',
    body: 'Listed on the National Register of Historic Places as a jewel of Negro American League baseball, Rickwood remains America’s oldest surviving professional ballpark.',
    source: 'National Register of Historic Places (92001826) / SABR',
    entityId: 'nrhp-black-heritage-92001826',
    shareText:
      'Did you know: Birmingham’s Rickwood Field became home to the Birmingham Black Barons in 1920, showcasing Negro Leagues stars including Willie Mays and Satchel Paige. Source: BlackStory Archive / NRHP.',
  },
  {
    id: 'fact-jesse-owens-1935',
    domain: 'sports',
    kicker: 'OLYMPICS & TRACK · OHIO & BERLIN · 1935-1936',
    kind: 'person',
    icon: 'person',
    headline:
      'At the May 25, 1935 Big Ten Championships, Ohio State’s Jesse Owens tied one world record and broke three others within roughly 45 minutes.',
    body: 'One year later at the 1936 Berlin Olympics, Owens won four gold medals (100m, 200m, long jump, and 4x100m relay), shattering records in the stadium built for the Nazi regime.',
    source: 'Ohio State University Archives / U.S. Olympic & Paralympic Hall of Fame',
    entityId: 'ent_jesse_owens_001',
    shareText:
      'Did you know: Jesse Owens tied one world record and set three others in roughly 45 minutes on May 25, 1935 before winning four Olympic gold medals in Berlin in 1936. Source: BlackStory Archive / U.S. Olympic Hall of Fame.',
  },
  {
    id: 'fact-jackie-robinson-1947',
    domain: 'sports',
    kicker: 'BASEBALL · BROOKLYN, NY · 1947',
    kind: 'person',
    icon: 'person',
    headline:
      'Kansas City Monarchs alumnus Jackie Robinson broke Major League Baseball’s color line on April 15, 1947 with the Brooklyn Dodgers at Ebbets Field.',
    body: 'Winning Rookie of the Year in 1947 and NL MVP in 1949, Robinson became the first Black player elected to the National Baseball Hall of Fame in 1962 and later chaired Harlem’s Freedom National Bank.',
    source: 'National Baseball Hall of Fame / Library of Congress',
    entityId: 'ent_jackie_robinson_001',
    shareText:
      'Did you know: Former Negro Leagues star Jackie Robinson broke MLB’s color line on April 15, 1947, won 1949 NL MVP, and later chaired Freedom National Bank in Harlem. Source: BlackStory Archive / Baseball Hall of Fame.',
  },
  {
    id: 'fact-alice-coachman-1948',
    domain: 'sports',
    kicker: 'OLYMPICS · ALBANY, GA & LONDON · 1948',
    kind: 'person',
    icon: 'person',
    headline:
      'Tuskegee and Albany State standout Alice Coachman became the first Black woman from any nation to win an Olympic gold medal at the 1948 London Games.',
    body: 'Clearing 5 feet 6 1/8 inches in the high jump on her first attempt for an Olympic record, Coachman won the only gold medal earned by any American woman in 1948.',
    source: 'U.S. Olympic & Paralympic Hall of Fame / Georgia Sports Hall of Fame',
    entityId: 'ent_alice_coachman_001',
    shareText:
      'Did you know: HBCU high jumper Alice Coachman became the first Black woman from any country to win Olympic gold at the 1948 London Games, setting an Olympic record at 5 ft 6 1/8 in. Source: BlackStory Archive / U.S. Olympic Hall of Fame.',
  },
  {
    id: 'fact-althea-gibson-1950',
    domain: 'sports',
    kicker: 'TENNIS · FOREST HILLS & WIMBLEDON · 1950-1958',
    kind: 'person',
    icon: 'person',
    headline:
      'Florida A&M alumna Althea Gibson broke tennis’s color line on August 28, 1950 and became Wimbledon’s first Black champion in 1957.',
    body: 'Winning both Wimbledon and the U.S. National Championships in 1957 and again in 1958, Gibson captured 11 Grand Slam titles across singles and doubles and later integrated the LPGA golf tour.',
    source: 'International Tennis Hall of Fame / FAMU Archives',
    entityId: 'ent_althea_gibson_001',
    shareText:
      'Did you know: Florida A&M graduate Althea Gibson broke tennis’s color line on Aug. 28, 1950 and won back-to-back Wimbledon and U.S. Championship singles titles in 1957 and 1958. Source: BlackStory Archive / International Tennis Hall of Fame.',
  },
  {
    id: 'fact-earl-lloyd-chuck-cooper-1950',
    domain: 'sports',
    kicker: 'BASKETBALL · NBA PIONEERS · 1950',
    kind: 'person',
    icon: 'person',
    headline:
      'West Virginia State’s Earl Lloyd became the first Black player to appear in an NBA game on October 31, 1950, months after Chuck Cooper became the first drafted.',
    body: 'Duquesne forward Chuck Cooper was drafted by the Boston Celtics on April 25, 1950, Nat Clifton signed with the Knicks, and Lloyd took the floor first for the Washington Capitols before winning the 1955 NBA title with Syracuse.',
    source: 'Naismith Memorial Basketball Hall of Fame',
    entityId: 'ent_earl_lloyd_001',
    shareText:
      'Did you know: On Oct. 31, 1950, West Virginia State’s Earl Lloyd became the first Black player to appear in an NBA game, months after Chuck Cooper became the first Black NBA draft pick on April 25, 1950. Source: BlackStory Archive / Basketball Hall of Fame.',
  },
  {
    id: 'fact-wilma-rudolph-1960',
    domain: 'sports',
    kicker: 'OLYMPICS · CLARKSVILLE, TN & ROME · 1960',
    kind: 'person',
    icon: 'person',
    headline:
      'Tennessee State sprinter Wilma Rudolph became the first American woman to win three track-and-field gold medals at a single Olympics in 1960.',
    body: 'Overcoming childhood polio, Rudolph swept the 100m, 200m, and 4x100m relay in Rome in world-record time, then insisted her Clarksville, Tennessee homecoming parade and banquet be integrated.',
    source: 'U.S. Olympic & Paralympic Hall of Fame / Tennessee State University Archives',
    entityId: 'ent_wilma_rudolph_001',
    shareText:
      'Did you know: Tennessee State’s Wilma Rudolph won three gold medals at the 1960 Rome Olympics in world-record time and required her Clarksville homecoming parade to be racially integrated. Source: BlackStory Archive / TSU Archives.',
  },
  {
    id: 'fact-arthur-ashe-1968',
    domain: 'sports',
    kicker: 'TENNIS · NEW YORK, NY · 1968',
    kind: 'person',
    icon: 'person',
    headline:
      'Arthur Ashe won the 1968 U.S. Open while still an active-duty U.S. Army lieutenant, becoming the first Black man to win a Grand Slam singles title.',
    body: 'Also capturing the 1970 Australian Open and 1975 Wimbledon singles titles, Ashe founded the National Junior Tennis League and had the U.S. Open’s main stadium named in his honor in 1997.',
    source: 'International Tennis Hall of Fame / USTA Archives',
    entityId: 'ent_arthur_ashe_001',
    shareText:
      'Did you know: Arthur Ashe won the 1968 U.S. Open while serving as an Army lieutenant, remaining the only Black man to win the U.S. Open, Australian Open (1970), and Wimbledon (1975) singles titles. Source: BlackStory Archive / Tennis Hall of Fame.',
  },

  // === MILITARY & AVIATION ===
  {
    id: 'fact-william-carney-1863',
    domain: 'military',
    kicker: 'MILITARY · FORT WAGNER, SC · 1863',
    kind: 'person',
    icon: 'movement',
    headline:
      'Sgt. William Harvey Carney of the 54th Massachusetts Infantry saved his regiment’s flag under fire at Fort Wagner in July 1863, earning the Medal of Honor.',
    body: 'Wounded twice during the July 18, 1863 assault, Carney kept the Stars and Stripes from touching the ground; his 1900 Medal of Honor recognized the earliest wartime action of any Black recipient.',
    source: 'U.S. Army Center of Military History / National Archives',
    entityId: 'ent_william_harvey_carney_001',
    shareText:
      'Did you know: Sgt. William Harvey Carney of the 54th Massachusetts kept the regimental flag from touching the ground under heavy fire at Fort Wagner in July 1863, earning the Medal of Honor for the earliest action by a Black recipient. Source: BlackStory Archive / U.S. Army History.',
  },
  {
    id: 'fact-buffalo-soldiers-bicycle',
    domain: 'military',
    kicker: 'MILITARY · FORT MISSOULA, MT · 1896',
    kind: 'organization',
    icon: 'movement',
    headline:
      'Created by Congress in 1866-1869 as all-Black regular Army regiments, the 25th Infantry Buffalo Soldiers tested an 800-mile bicycle corps to Yellowstone in 1896.',
    body: 'Alongside the 9th and 10th Cavalry and 24th Infantry, the 25th Infantry later rode 1,900 miles from Missoula to St. Louis to evaluate bicycles for military transport before deploying to Cuba in 1898.',
    source: 'U.S. Army Center of Military History / National Park Service',
    entityId: 'gap_25th_infantry',
    shareText:
      'Did you know: The 25th Infantry Buffalo Soldiers formed an experimental bicycle corps at Fort Missoula, Montana in 1896, riding 800 miles to Yellowstone and back to test military mobility. Source: BlackStory Archive / U.S. Army History.',
  },
  {
    id: 'fact-harlem-hellfighters-1917',
    domain: 'military',
    kicker: 'MILITARY & MUSIC · WORLD WAR I · 1917-1918',
    kind: 'organization',
    icon: 'movement',
    headline:
      'Assigned to French command in World War I, the 369th Infantry "Harlem Hellfighters" spent 191 days in front-line combat while their band brought live jazz to Europe.',
    body: 'Led by bandmaster James Reese Europe, the 369th Regimental Band introduced syncopated jazz across French cities and returned as one of the war’s most decorated U.S. regiments.',
    source: 'National Museum of African American History and Culture / U.S. Army Archives',
    entityId: 'gap_new_york_national_guard_s_369th_infantry_regiment',
    shareText:
      'Did you know: The 369th Infantry "Harlem Hellfighters" served under French command in WWI while bandmaster James Reese Europe’s regimental band introduced live American jazz across Europe. Source: BlackStory Archive / NMAAHC.',
  },
  {
    id: 'fact-eugene-bullard-1917',
    domain: 'military',
    kicker: 'AVIATION · FRANCE · 1917',
    kind: 'person',
    icon: 'person',
    headline:
      'Georgia-born Eugene Bullard flew combat missions for the French Air Service in 1917 as the world’s first Black military combat pilot.',
    body: 'Barred from U.S. Army aviation because of race even after recovering from infantry wounds at Verdun, Bullard flew over twenty combat sorties for France and was later named a Knight of the Legion of Honor.',
    source: 'National Museum of the U.S. Air Force / Smithsonian Air and Space',
    entityId: 'ent_eugene_bullard_001',
    shareText:
      'Did you know: Barred from U.S. aviation in WWI, Georgia-born Eugene Bullard joined the French Air Service in 1917 to become the first Black military combat pilot in history. Source: BlackStory Archive / U.S. Air Force Museum.',
  },
  {
    id: 'fact-bessie-coleman-1921',
    domain: 'military',
    kicker: 'AVIATION · CHICAGO & FRANCE · 1921',
    kind: 'person',
    icon: 'person',
    headline:
      'Shut out of U.S. flight schools, Bessie Coleman learned French, trained in France, and earned her international pilot’s license on June 15, 1921.',
    body: 'Becoming the first Black woman to hold a pilot’s license, "Queen Bess" returned to the United States to fly barnstorming exhibitions, raise money for a Black flight school, and refuse to perform where audiences were segregated.',
    source: 'Smithsonian National Air and Space Museum',
    entityId: 'ent_bessie_coleman_001',
    shareText:
      'Did you know: Denied entry to U.S. flight schools, Bessie Coleman learned French, trained in France, and earned her international pilot’s license on June 15, 1921 as the first Black woman pilot. Source: BlackStory Archive / Smithsonian Air & Space.',
  },
  {
    id: 'fact-willa-brown-1938',
    domain: 'military',
    kicker: 'AVIATION · CHICAGO, IL · 1938',
    kind: 'person',
    icon: 'school',
    headline:
      'Willa Brown and Cornelius Coffey opened the Coffey School of Aeronautics in Chicago in 1938 as the first Black-owned U.S. flight school.',
    body: 'Earning federal CAA approval in 1940, Brown trained pilots who fed directly into the Tuskegee Army Air Field program and became the first Black officer in the Civil Air Patrol in 1941.',
    source: 'Smithsonian National Air and Space Museum / Chicago History Museum',
    entityId: 'ent_willa_brown_001',
    shareText:
      'Did you know: Willa Brown and Cornelius Coffey opened the Coffey School of Aeronautics in Chicago in 1938, winning CAA certification to train pilots who went on to join the Tuskegee Airmen. Source: BlackStory Archive / Smithsonian Air & Space.',
  },
  {
    id: 'fact-benjamin-davis-jr-1943',
    domain: 'military',
    kicker: 'AVIATION · TUSKEGEE & D.C. · 1943-1954',
    kind: 'person',
    icon: 'person',
    headline:
      'Gen. Benjamin O. Davis Jr. commanded the Tuskegee Airmen’s 99th Fighter Squadron and 332nd Fighter Group in WWII before becoming the U.S. Air Force’s first Black general.',
    body: 'Silent-treated for four years as West Point’s lone Black cadet in the 1930s, Davis led escort missions across Europe and became the Air Force’s first Black general in 1954 (advanced to four-star rank in retirement in 1998).',
    source: 'U.S. Air Force Historical Support Division / Smithsonian Air and Space',
    entityId: 'ent_benjamin_davis_jr_001',
    shareText:
      'Did you know: Gen. Benjamin O. Davis Jr., silenced for four years as West Point’s lone Black cadet, commanded the Tuskegee Airmen’s 332nd Fighter Group in WWII and became the Air Force’s first Black general in 1954. Source: BlackStory Archive / USAF History.',
  },
  {
    id: 'fact-samuel-gravely-1961',
    domain: 'military',
    kicker: 'NAVY · U.S. FLEET · 1961-1971',
    kind: 'person',
    icon: 'person',
    headline:
      'Vice Adm. Samuel L. Gravely Jr. became the first Black officer to command a U.S. Navy warship in 1961 and the first Black Navy admiral in 1971.',
    body: 'Enlisting in 1942 and later commanding USS Theodore E. Chandler and the Third Fleet, Gravely broke three successive command barriers across surface warfare and fleet leadership.',
    source: 'Naval History and Heritage Command',
    entityId: 'ent_samuel_gravely_001',
    shareText:
      'Did you know: Samuel L. Gravely Jr. became the first Black officer to command a U.S. Navy ship in 1961, the first Black Navy admiral in 1971, and went on to command the Third Fleet as vice admiral. Source: BlackStory Archive / Naval History Command.',
  },
  {
    id: 'fact-chappie-james-1975',
    domain: 'military',
    kicker: 'AIR FORCE · PENSACOLA & NORAD · 1975',
    kind: 'person',
    icon: 'person',
    headline:
      'Tuskegee-trained fighter pilot Gen. Daniel "Chappie" James Jr. became the first African American four-star general in any U.S. military branch on Sept. 1, 1975.',
    body: 'After flying combat missions in Korea and Vietnam and serving as vice commander of the Military Airlift Command, James assumed command of NORAD in 1975 as a four-star general.',
    source: 'U.S. Air Force Historical Support Division',
    entityId: 'ent_daniel_chappie_james_001',
    shareText:
      'Did you know: Tuskegee-trained combat pilot Gen. Daniel "Chappie" James Jr. became the first African American four-star general in any branch of the U.S. armed forces on Sept. 1, 1975. Source: BlackStory Archive / USAF History.',
  },
];

const DOMAIN_PATTERN: ReadonlyArray<readonly [FactDeckDomain, RegExp]> = [
  [
    'inventions',
    /\b(patent|uspto|us\s*\d|evaporator|microphone|lubricator|lasting-machine|telegraph|traffic signal|laserphaco|gamma-electric|cabinet-bed|resistor|bus controller)\b/i,
  ],
  [
    'sports',
    /\b(baseball|negro league|olympic|tennis|golf|nba|track|high jump|ballpark|rickwood|paseo ymca|barons)\b/i,
  ],
  [
    'military',
    /\b(military|aviation|pilot|flight|tuskegee air|buffalo soldier|infantry|cavalry|regiment|air force|navy|admiral|general|medal of honor|fort bliss|fort concho|camp naco|coffey school)\b/i,
  ],
  [
    'stem',
    /\b(science|math|comput|medic|hospital|physician|surgeon|doctor|nurse|chemist|biolog|nasa|astron|space|ophthalmolog|oncolog|statist|almanac)\b/i,
  ],
  ['hbcu', /\b(hbcu|university|college|rosenwald|dunbar high|school|seminary|academy|uncf)\b/i],
  [
    'press',
    /\b(newspaper|press|defender|courier|tribune|planet|recorder|advocate|north star|green book|book|novel|poet|literature|nobel|pulitzer)\b/i,
  ],
  [
    'arts',
    /\b(music|jazz|blues|opera|theater|theatre|film|cinema|paint|art|motown|stax|harlem renaissance|coltrane|ellington|anderson|museum|cultural center)\b/i,
  ],
  [
    'business',
    /\b(bank|fha|business|labor|union|porter|pullman|insurance|commerce|enterprise|strike|sanitation)\b/i,
  ],
  [
    'law',
    /\b(supreme court|amendment|statute|civil rights act|voting|congress|senate|senator|governor|judge|justice|constitution|executive order|covenant|primary|fair housing|desegregat|naacp|sclc|sncc|march on washington)\b/i,
  ],
  [
    'civic',
    /\b(black town|town|municipality|homestead|divine nine|pan-hellenic|fraternit|sororit|masonic|lodge|club|urban league|church|settlement)\b/i,
  ],
];

/**
 * Classifies an archive record (or un-tagged HandbookFact) into one of the 10 Handbook fact domains.
 */
export function classifyHandbookFactDomain(input: {
  readonly kind?: string;
  readonly topicTags?: readonly string[];
  readonly kicker?: string;
  readonly headline?: string;
  readonly body?: string;
}): FactDeckDomain {
  const kind = (input.kind ?? '').toLowerCase();
  const text = `${input.kicker ?? ''} ${input.headline ?? ''} ${input.body ?? ''} ${(input.topicTags ?? []).join(' ')}`;

  if (kind === 'invention') return 'inventions';
  if (kind === 'publication') return 'press';
  if (kind === 'law' || kind === 'case') return 'law';
  if (kind === 'school') {
    if (/\b(aeronautics|flight school)\b/i.test(text)) return 'military';
    return 'hbcu';
  }

  for (const [domain, pattern] of DOMAIN_PATTERN) {
    if (pattern.test(text)) return domain;
  }

  return 'civic';
}

export function matchesFactDeckFilter(fact: HandbookFact, filter: FactDeckFilter): boolean {
  if (filter === 'all') return true;
  if (fact.domain) return fact.domain === filter;
  return (
    classifyHandbookFactDomain({
      kind: fact.kind,
      kicker: fact.kicker,
      headline: fact.headline,
      body: fact.body,
    }) === filter
  );
}
