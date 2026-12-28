/**
 * Bundled offline roster for `/presidents`, synchronized 1-to-1 with the 45 scorecards and
 * fiscal records in `@repo/domain/presidents`. Allows `PresidentsScreen` to render all 45
 * presidents, search, filter, sort, inspect 12-vector evidence, and view the T1 HBCU fiscal
 * ledger offline when the live `/v1/stories` endpoint has not yet been cached.
 */
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import { getPresidentialScoreBreakdown } from '@repo/domain/presidents';

type BundledPresidentMeta = {
  readonly slug: string;
  readonly title: string;
  readonly eraLabel: string;
  readonly position: number;
  readonly positionLabel: string;
};

const BUNDLED_PRESIDENTS_META: readonly BundledPresidentMeta[] = [
  {
    slug: 'george-washington',
    title: 'George Washington',
    eraLabel: '1789-1797',
    position: 1,
    positionLabel: '1st president',
  },
  {
    slug: 'john-adams',
    title: 'John Adams',
    eraLabel: '1797-1801',
    position: 2,
    positionLabel: '2nd president',
  },
  {
    slug: 'thomas-jefferson',
    title: 'Thomas Jefferson',
    eraLabel: '1801-1809',
    position: 3,
    positionLabel: '3rd president',
  },
  {
    slug: 'james-madison',
    title: 'James Madison',
    eraLabel: '1809-1817',
    position: 4,
    positionLabel: '4th president',
  },
  {
    slug: 'james-monroe',
    title: 'James Monroe',
    eraLabel: '1817-1825',
    position: 5,
    positionLabel: '5th president',
  },
  {
    slug: 'john-quincy-adams',
    title: 'John Quincy Adams',
    eraLabel: '1825-1829',
    position: 6,
    positionLabel: '6th president',
  },
  {
    slug: 'andrew-jackson',
    title: 'Andrew Jackson',
    eraLabel: '1829-1837',
    position: 7,
    positionLabel: '7th president',
  },
  {
    slug: 'martin-van-buren',
    title: 'Martin Van Buren',
    eraLabel: '1837-1841',
    position: 8,
    positionLabel: '8th president',
  },
  {
    slug: 'william-henry-harrison',
    title: 'William Henry Harrison',
    eraLabel: '1841 (31 days)',
    position: 9,
    positionLabel: '9th president',
  },
  {
    slug: 'john-tyler',
    title: 'John Tyler',
    eraLabel: '1841-1845',
    position: 10,
    positionLabel: '10th president',
  },
  {
    slug: 'james-k-polk',
    title: 'James K. Polk',
    eraLabel: '1845-1849',
    position: 11,
    positionLabel: '11th president',
  },
  {
    slug: 'zachary-taylor',
    title: 'Zachary Taylor',
    eraLabel: '1849-1850',
    position: 12,
    positionLabel: '12th president',
  },
  {
    slug: 'millard-fillmore',
    title: 'Millard Fillmore',
    eraLabel: '1850-1853',
    position: 13,
    positionLabel: '13th president',
  },
  {
    slug: 'franklin-pierce',
    title: 'Franklin Pierce',
    eraLabel: '1853-1857',
    position: 14,
    positionLabel: '14th president',
  },
  {
    slug: 'james-buchanan',
    title: 'James Buchanan',
    eraLabel: '1857-1861',
    position: 15,
    positionLabel: '15th president',
  },
  {
    slug: 'abraham-lincoln',
    title: 'Abraham Lincoln',
    eraLabel: '1861-1865',
    position: 16,
    positionLabel: '16th president',
  },
  {
    slug: 'andrew-johnson',
    title: 'Andrew Johnson',
    eraLabel: '1865-1869',
    position: 17,
    positionLabel: '17th president',
  },
  {
    slug: 'ulysses-s-grant',
    title: 'Ulysses S. Grant',
    eraLabel: '1869-1877',
    position: 18,
    positionLabel: '18th president',
  },
  {
    slug: 'rutherford-b-hayes',
    title: 'Rutherford B. Hayes',
    eraLabel: '1877-1881',
    position: 19,
    positionLabel: '19th president',
  },
  {
    slug: 'james-a-garfield',
    title: 'James A. Garfield',
    eraLabel: '1881',
    position: 20,
    positionLabel: '20th president',
  },
  {
    slug: 'chester-a-arthur',
    title: 'Chester A. Arthur',
    eraLabel: '1881-1885',
    position: 21,
    positionLabel: '21st president',
  },
  {
    slug: 'grover-cleveland',
    title: 'Grover Cleveland',
    eraLabel: '1885-1889, 1893-1897',
    position: 22,
    positionLabel: '22nd and 24th president',
  },
  {
    slug: 'benjamin-harrison',
    title: 'Benjamin Harrison',
    eraLabel: '1889-1893',
    position: 23,
    positionLabel: '23rd president',
  },
  {
    slug: 'william-mckinley',
    title: 'William McKinley',
    eraLabel: '1897-1901',
    position: 25,
    positionLabel: '25th president',
  },
  {
    slug: 'theodore-roosevelt',
    title: 'Theodore Roosevelt',
    eraLabel: '1901-1909',
    position: 26,
    positionLabel: '26th president',
  },
  {
    slug: 'william-howard-taft',
    title: 'William Howard Taft',
    eraLabel: '1909-1913',
    position: 27,
    positionLabel: '27th president',
  },
  {
    slug: 'woodrow-wilson',
    title: 'Woodrow Wilson',
    eraLabel: '1913-1921',
    position: 28,
    positionLabel: '28th president',
  },
  {
    slug: 'warren-g-harding',
    title: 'Warren G. Harding',
    eraLabel: '1921-1923',
    position: 29,
    positionLabel: '29th president',
  },
  {
    slug: 'calvin-coolidge',
    title: 'Calvin Coolidge',
    eraLabel: '1923-1929',
    position: 30,
    positionLabel: '30th president',
  },
  {
    slug: 'herbert-hoover',
    title: 'Herbert Hoover',
    eraLabel: '1929-1933',
    position: 31,
    positionLabel: '31st president',
  },
  {
    slug: 'franklin-d-roosevelt',
    title: 'Franklin D. Roosevelt',
    eraLabel: '1933-1945',
    position: 32,
    positionLabel: '32nd president',
  },
  {
    slug: 'harry-s-truman',
    title: 'Harry S. Truman',
    eraLabel: '1945-1953',
    position: 33,
    positionLabel: '33rd president',
  },
  {
    slug: 'dwight-d-eisenhower',
    title: 'Dwight D. Eisenhower',
    eraLabel: '1953-1961',
    position: 34,
    positionLabel: '34th president',
  },
  {
    slug: 'john-f-kennedy',
    title: 'John F. Kennedy',
    eraLabel: '1961-1963',
    position: 35,
    positionLabel: '35th president',
  },
  {
    slug: 'lyndon-b-johnson',
    title: 'Lyndon B. Johnson',
    eraLabel: '1963-1969',
    position: 36,
    positionLabel: '36th president',
  },
  {
    slug: 'richard-nixon',
    title: 'Richard Nixon',
    eraLabel: '1969-1974',
    position: 37,
    positionLabel: '37th president',
  },
  {
    slug: 'gerald-ford',
    title: 'Gerald Ford',
    eraLabel: '1974-1977',
    position: 38,
    positionLabel: '38th president',
  },
  {
    slug: 'jimmy-carter',
    title: 'Jimmy Carter',
    eraLabel: '1977-1981',
    position: 39,
    positionLabel: '39th president',
  },
  {
    slug: 'ronald-reagan',
    title: 'Ronald Reagan',
    eraLabel: '1981-1989',
    position: 40,
    positionLabel: '40th president',
  },
  {
    slug: 'george-h-w-bush',
    title: 'George H. W. Bush',
    eraLabel: '1989-1993',
    position: 41,
    positionLabel: '41st president',
  },
  {
    slug: 'bill-clinton',
    title: 'Bill Clinton',
    eraLabel: '1993-2001',
    position: 42,
    positionLabel: '42nd president',
  },
  {
    slug: 'george-w-bush',
    title: 'George W. Bush',
    eraLabel: '2001-2009',
    position: 43,
    positionLabel: '43rd president',
  },
  {
    slug: 'barack-obama',
    title: 'Barack Obama',
    eraLabel: '2009-2017',
    position: 44,
    positionLabel: '44th president',
  },
  {
    slug: 'donald-trump',
    title: 'Donald Trump',
    eraLabel: '2017-2021, 2025-',
    position: 45,
    positionLabel: '45th and 47th president',
  },
  {
    slug: 'joe-biden',
    title: 'Joe Biden',
    eraLabel: '2021-2025',
    position: 46,
    positionLabel: '46th president',
  },
];

export const BUNDLED_PRESIDENT_STORIES: readonly StoryListItemV1[] = BUNDLED_PRESIDENTS_META.map(
  (meta) => {
    const scorecard = getPresidentialScoreBreakdown(meta.slug);
    const summary = scorecard
      ? `${scorecard.era.label} (${scorecard.documentedCount} of ${scorecard.eraApplicableCount} era areas documented).`
      : `${meta.positionLabel} of the United States (${meta.eraLabel}).`;

    return {
      slug: meta.slug,
      title: meta.title,
      summary,
      format: 'entry',
      eraLabel: meta.eraLabel,
      placeLabel: 'United States',
      publishedAt: '2026-12-26',
      webPath: `/presidents/${meta.slug}`,
      collection: {
        id: 'presidents',
        label: 'Presidents',
        position: meta.position,
        positionLabel: meta.positionLabel,
      },
    };
  },
);

export type PresidentsViewMode = 'index' | 'funding';

/**
 * Resolves `/presidents?view=funding`, `/presidents?section=fiscal-ledger`, or `#fiscal-ledger`
 * route inputs into a typed `PresidentsViewMode`.
 */
export function parsePresidentsViewParam(raw: unknown): PresidentsViewMode | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLowerCase().replace(/^#/, '');
  if (normalized === 'funding' || normalized === 'fiscal-ledger' || normalized === 'ledger') {
    return 'funding';
  }
  if (normalized === 'index' || normalized === 'roster') {
    return 'index';
  }
  return undefined;
}
