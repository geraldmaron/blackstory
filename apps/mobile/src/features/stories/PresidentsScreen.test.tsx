/**
 * Unit tests for the rebuilt iOS Presidents Exhibition (`PresidentsScreen`),
 * `PresidentScorecardSheet`, `PresidentDetailScorecard`, and `presidential-vector-icons`.
 */
import { Platform, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { fireEvent, render } from '@testing-library/react-native';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import {
  FISCAL_REGIMES,
  IMPACT_VECTORS,
  PRESIDENTIAL_SCORECARDS,
  formatSignedScore,
  getAllFiscalSlugs,
  getPresidentialScoreBreakdown,
} from '@repo/domain/presidents';
import { confidenceColors, statusColors, themeColors } from '@/ui';

import { PresidentsScreen } from './PresidentsScreen';
import { PresidentDetailScorecard } from './PresidentDetailScorecard';
import { BUNDLED_PRESIDENT_STORIES, parsePresidentsViewParam } from './presidents-offline-roster';
import {
  PRESIDENTIAL_VECTOR_ICONS,
  parsePresidentTermYears,
  resolveBandTonePalette,
  resolveEnslavementPalette,
  resolveVectorStatePalette,
  vectorChipLabel,
} from './presidential-vector-icons';

const mockPush = jest.fn();
const mockRetry = jest.fn();
const mockExpoImageProps: Record<string, unknown>[] = [];

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

jest.mock('@repo/domain/presidents', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  try {
    return jest.requireActual('@repo/domain/presidents');
  } catch {
    return require('../../../../../packages/domain/dist/presidents/index.js');
  }
});

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Image: (props: Record<string, unknown>) => {
      mockExpoImageProps.push(props);
      return React.createElement(View, {
        testID: `expo-image`,
        'data-source': props.source,
        onError: props.onError,
      });
    },
  };
});

jest.mock('react-native-safe-area-context', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, style }: { children?: unknown; style?: unknown }) =>
      React.createElement(View, { style }, children as never),
    SafeAreaProvider: ({ children }: { children?: unknown }) => children,
    SafeAreaInsetsContext: React.createContext({ top: 0, bottom: 0, left: 0, right: 0 }),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

const SAMPLE_PRESIDENTS: StoryListItemV1[] = [
  {
    slug: 'george-washington',
    title: 'George Washington',
    summary: 'First president of the United States.',
    format: 'entry',
    eraLabel: '1789–1797',
    placeLabel: 'United States',
    publishedAt: '2026-08-01',
    webPath: '/presidents/george-washington',
    collection: {
      id: 'presidents',
      label: 'Presidents',
      position: 1,
      positionLabel: '1st president',
    },
    heroImage: {
      url: 'https://upload.wikimedia.org/wikipedia/commons/b/b6/Gilbert_Stuart_Williamstown_Portrait_of_George_Washington.jpg',
      alt: 'Portrait of George Washington',
      credit: 'National Portrait Gallery',
      width: 2400,
    },
  },
  {
    slug: 'abraham-lincoln',
    title: 'Abraham Lincoln',
    summary: 'Sixteenth president who issued the Emancipation Proclamation.',
    format: 'entry',
    eraLabel: '1861–1865',
    placeLabel: 'United States',
    publishedAt: '2026-08-01',
    webPath: '/presidents/abraham-lincoln',
    collection: {
      id: 'presidents',
      label: 'Presidents',
      position: 16,
      positionLabel: '16th president',
    },
  },
  {
    slug: 'barack-obama',
    title: 'Barack Obama',
    summary: 'Forty-fourth president of the United States.',
    format: 'entry',
    eraLabel: '2009–2017',
    placeLabel: 'United States',
    publishedAt: '2026-08-01',
    webPath: '/presidents/barack-obama',
    collection: {
      id: 'presidents',
      label: 'Presidents',
      position: 44,
      positionLabel: '44th president',
    },
  },
  {
    slug: 'donald-trump',
    title: 'Donald Trump',
    summary: 'Forty-fifth and forty-seventh president of the United States.',
    format: 'entry',
    eraLabel: '2017–2021, 2025–',
    placeLabel: 'United States',
    publishedAt: '2026-08-01',
    webPath: '/presidents/donald-trump',
    collection: {
      id: 'presidents',
      label: 'Presidents',
      position: 45,
      positionLabel: '45th & 47th president',
    },
    heroImage: {
      url: 'https://images.blackstory.app/trump.jpg',
      alt: 'Portrait of Donald Trump',
      credit: 'White House',
    },
  },
  {
    slug: 'joe-biden',
    title: 'Joe Biden',
    summary: 'Forty-sixth president of the United States.',
    format: 'entry',
    eraLabel: '2021–2025',
    placeLabel: 'United States',
    publishedAt: '2026-08-01',
    webPath: '/presidents/joe-biden',
    collection: {
      id: 'presidents',
      label: 'Presidents',
      position: 46,
      positionLabel: '46th president',
    },
  },
];

let mockState: unknown = { kind: 'loading' };
jest.mock('./use-stories', () => ({
  useStoryList: () => ({ state: mockState, retry: mockRetry }),
}));

describe('PresidentsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExpoImageProps.length = 0;
    mockState = {
      kind: 'ready',
      result: {
        status: 'ready',
        value: { releaseId: 'rel', stories: SAMPLE_PRESIDENTS },
        freshness: { source: 'network', fetchedAt: 0, degraded: false },
      },
    };
  });

  it('renders EditorialSkeleton while the presidents list is loading', async () => {
    mockState = { kind: 'loading' };
    const { getByTestId } = await render(<PresidentsScreen />);
    const skeleton = getByTestId('presidents-loading-skeleton');
    expect(skeleton.props.accessibilityRole).toBe('progressbar');
    expect(skeleton.props.accessibilityLabel).toBe('Loading the presidents');
  });

  it('orders presidents most recent to oldest by default (Trump 45/47, Biden 46, Obama 44, Lincoln 16, Washington 1)', async () => {
    const { getAllByTestId, getByTestId, getByText } = await render(<PresidentsScreen />);

    const cards = getAllByTestId(/^president-card-/);
    expect(cards.map((c) => c.props.testID)).toEqual([
      'president-card-donald-trump',
      'president-card-joe-biden',
      'president-card-barack-obama',
      'president-card-abraham-lincoln',
      'president-card-george-washington',
    ]);

    expect(getByTestId('presidents-result-count').props.children).toEqual([
      5,
      ' of ',
      5,
      ' presidents · Tap row for profile, score for evidence',
    ]);
    expect(getByText(/5 presidents · 12 impact areas/)).toBeTruthy();
  });

  it('uses resized Wikimedia Commons thumbnails for portraits and falls back cleanly on error or missing image', async () => {
    const { getByTestId, queryByTestId } = await render(<PresidentsScreen />);

    expect(
      getByTestId('president-portrait-george-washington', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(
      getByTestId('president-portrait-fallback-joe-biden', { includeHiddenElements: true }),
    ).toBeTruthy();

    const washingtonImg = mockExpoImageProps.find(
      (p) => typeof p.source === 'string' && p.source.includes('George_Washington'),
    );
    expect(washingtonImg).toEqual(
      expect.objectContaining({
        source:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b6/Gilbert_Stuart_Williamstown_Portrait_of_George_Washington.jpg/120px-Gilbert_Stuart_Williamstown_Portrait_of_George_Washington.jpg',
        contentFit: 'cover',
        contentPosition: 'top',
      }),
    );

    // 1st error falls back from thumbnail to original Commons URL
    const originalUrl =
      'https://upload.wikimedia.org/wikipedia/commons/b/b6/Gilbert_Stuart_Williamstown_Portrait_of_George_Washington.jpg';
    const imgEl = getByTestId('president-portrait-george-washington', {
      includeHiddenElements: true,
    }).children[0];
    await fireEvent(imgEl as never, 'error');
    const retryImg = [...mockExpoImageProps]
      .reverse()
      .find((p) => typeof p.source === 'string' && p.source.includes('George_Washington'));
    expect(retryImg?.source).toBe(originalUrl);

    // 2nd error falls back to ordinal numeral plate
    const imgEl2 = getByTestId('president-portrait-george-washington', {
      includeHiddenElements: true,
    }).children[0];
    await fireEvent(imgEl2 as never, 'error');
    expect(
      queryByTestId('president-portrait-george-washington', { includeHiddenElements: true }),
    ).toBeNull();
    expect(
      getByTestId('president-portrait-fallback-george-washington', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('keeps the scoring method disclosure collapsed by default and reveals rubric and lens toggle when expanded', async () => {
    const { getByTestId, queryByTestId, getByText } = await render(<PresidentsScreen />);

    expect(queryByTestId('presidents-explainer-body')).toBeNull();
    await fireEvent.press(getByTestId('presidents-explainer-toggle'));
    expect(getByTestId('presidents-explainer-body')).toBeTruthy();
    expect(getByText(/5 presidents · 12 areas/)).toBeTruthy();
    expect(getByText('LEGAL DURABILITY TIERS')).toBeTruthy();
    expect(Haptics.selectionAsync).toHaveBeenCalled();
  });

  it('filters by search query (including documented acts), enslavement badge, and impact vectors via the picker sheet, then clears filters', async () => {
    const { getByTestId, queryByTestId } = await render(<PresidentsScreen />);

    // Filter by enslavement standing through the Area picker
    await fireEvent.press(getByTestId('presidents-area-trigger'));
    await fireEvent.press(getByTestId('presidents-filter-enslaved'));
    expect(getByTestId('president-card-george-washington')).toBeTruthy();
    expect(queryByTestId('president-card-abraham-lincoln')).toBeNull();
    expect(queryByTestId('president-card-barack-obama')).toBeNull();
    expect(getByTestId('president-enslavement-george-washington')).toBeTruthy();

    // Clear filters restores all 5
    await fireEvent.press(getByTestId('presidents-clear-filters'));
    expect(getByTestId('president-card-donald-trump')).toBeTruthy();
    expect(getByTestId('president-card-george-washington')).toBeTruthy();

    // Search by documented statute text (Fugitive Slave Act -> George Washington)
    await fireEvent.changeText(getByTestId('presidents-search'), 'Fugitive Slave Act of 1793');
    expect(getByTestId('president-card-george-washington')).toBeTruthy();
    expect(queryByTestId('president-card-barack-obama')).toBeNull();

    // Clear search and filter by health vector (modern era only)
    await fireEvent.press(getByTestId('presidents-clear-filters'));
    await fireEvent.press(getByTestId('presidents-area-trigger'));
    await fireEvent.press(getByTestId('presidents-filter-health'));
    expect(queryByTestId('president-card-george-washington')).toBeNull();
    expect(getByTestId('president-card-barack-obama')).toBeTruthy();
  });

  it('sorts by Oldest and Highest score via picker sheet and switches between Structural and Equal weight', async () => {
    const { getAllByTestId, getByTestId } = await render(<PresidentsScreen />);

    await fireEvent.press(getByTestId('presidents-sort-trigger'));
    await fireEvent.press(getByTestId('presidents-sort-oldest'));
    expect(getAllByTestId(/^president-card-/).map((c) => c.props.testID)).toEqual([
      'president-card-george-washington',
      'president-card-abraham-lincoln',
      'president-card-barack-obama',
      'president-card-donald-trump',
      'president-card-joe-biden',
    ]);

    await fireEvent.press(getByTestId('presidents-sort-trigger'));
    await fireEvent.press(getByTestId('presidents-sort-highest_index'));
    const highestOrder = getAllByTestId(/^president-card-/).map((c) => c.props.testID);
    expect(highestOrder[0]).toBe('president-card-abraham-lincoln');

    // Switch lens to Equal weight via quick pill
    await fireEvent.press(getByTestId('presidents-lens-quick'));
    expect(Haptics.selectionAsync).toHaveBeenCalled();
  });

  it('hides the iOS grabber handle inside PresidentScorecardSheet on Android', async () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      const { getByTestId, queryByTestId } = await render(<PresidentsScreen />);
      await fireEvent.press(getByTestId('president-score-plate-george-washington'));
      expect(getByTestId('president-scorecard-sheet')).toBeTruthy();
      expect(queryByTestId('scorecard-sheet-grabber')).toBeNull();
    } finally {
      os.restore();
    }
  });

  it('opens PresidentScorecardSheet on score tap and navigates directly to full record on row tap', async () => {
    const { getByTestId, queryByTestId } = await render(<PresidentsScreen />);

    expect(queryByTestId('president-scorecard-sheet')).toBeNull();

    await fireEvent.press(getByTestId('president-score-plate-george-washington'));
    expect(getByTestId('president-scorecard-sheet')).toBeTruthy();
    expect(getByTestId('scorecard-sheet-grabber', { includeHiddenElements: true })).toBeTruthy();
    expect(getByTestId('scorecard-sheet-title').props.children).toBe('George Washington');
    expect(getByTestId('scorecard-sheet-enslavement')).toBeTruthy();
    expect(getByTestId('scorecard-sheet-source-freedom')).toBeTruthy();

    // Navigate to previous president inside sheet (Lincoln precedes Washington in newest-first order)
    await fireEvent.press(getByTestId('scorecard-sheet-prev'));
    expect(getByTestId('scorecard-sheet-title').props.children).toBe('Abraham Lincoln');

    // Navigate back to Washington via next button
    await fireEvent.press(getByTestId('scorecard-sheet-next'));
    expect(getByTestId('scorecard-sheet-title').props.children).toBe('George Washington');

    await fireEvent.press(getByTestId('scorecard-sheet-open-record'));
    expect(mockPush).toHaveBeenCalledWith('/presidents/george-washington');
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    expect(queryByTestId('president-scorecard-sheet')).toBeNull();

    // Direct card row tap also navigates
    await fireEvent.press(getByTestId('president-row-abraham-lincoln'));
    expect(mockPush).toHaveBeenCalledWith('/presidents/abraham-lincoln');
  });

  it('falls back seamlessly to all 45 bundled presidents offline with a quiet notice and opens scorecard sheet on row tap', async () => {
    mockState = { kind: 'offline-no-cache' };
    const { getByTestId, getByText } = await render(<PresidentsScreen />);

    expect(getByTestId('presidents-bundled-notice')).toBeTruthy();
    expect(getByText('Offline mode: showing bundled 45-president ledger')).toBeTruthy();
    expect(getByText(/45 presidents · 12 impact areas/)).toBeTruthy();
    expect(getByTestId('president-card-donald-trump')).toBeTruthy();

    // Tapping a row in offline bundled mode opens the scorecard sheet (with fiscal ledger)
    // instead of pushing to a dead offline biography screen.
    await fireEvent.press(getByTestId('president-row-donald-trump'));
    expect(getByTestId('president-scorecard-sheet')).toBeTruthy();
    expect(getByTestId('scorecard-sheet-rubric-note')).toBeTruthy();
    expect(getByTestId('sheet-fiscal-ledger')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('shows the mandatory P-02 rubric framing label and switches between Index and Funding views', async () => {
    const { getByTestId, getByText, queryByTestId } = await render(<PresidentsScreen />);

    expect(getByTestId('presidents-rubric-note')).toBeTruthy();
    expect(getByText(/Documented-action rubric \(not measured causal effect\)\./)).toBeTruthy();
    expect(queryByTestId('presidents-funding-view')).toBeNull();

    // Switch to Funding view via Segmented toggle
    await fireEvent.press(getByTestId('presidents-view-toggle-funding'));
    expect(getByTestId('presidents-funding-view')).toBeTruthy();
    expect(getByTestId('funding-admin-card-joe-biden')).toBeTruthy();
    expect(getByTestId('funding-admin-card-donald-trump')).toBeTruthy();
    expect(getByTestId('funding-admin-card-barack-obama')).toBeTruthy();
    expect(getByTestId('funding-admin-card-george-w-bush')).toBeTruthy();

    // All five period-honest historical fiscal regimes render cleanly
    for (const regime of Object.values(FISCAL_REGIMES)) {
      expect(getByTestId(`funding-regime-${regime.id}`)).toBeTruthy();
    }

    // Primary T1 sources are linked
    expect(getByTestId('funding-source-ncses')).toBeTruthy();
    expect(getByTestId('funding-source-ed-title-iii')).toBeTruthy();
    expect(getByTestId('funding-source-omb-historical')).toBeTruthy();

    // Tapping a modern administration in live mode navigates to its profile
    await fireEvent.press(getByTestId('funding-admin-open-joe-biden'));
    expect(mockPush).toHaveBeenCalledWith('/presidents/joe-biden');
  });

  it('opens directly in Funding view when initialView="funding" is passed', async () => {
    const { getByTestId, queryByTestId } = await render(<PresidentsScreen initialView="funding" />);
    expect(getByTestId('presidents-funding-view')).toBeTruthy();
    expect(queryByTestId('president-card-donald-trump')).toBeNull();
  });

  it('centers content to maxWidth 760 on tablet widths', async () => {
    const rn = jest.requireActual('react-native');
    const spy = jest.spyOn(rn, 'useWindowDimensions').mockReturnValue({
      width: 820,
      height: 1180,
      scale: 2,
      fontScale: 1,
    });
    try {
      const { getByTestId } = await render(<PresidentsScreen />);
      const flatList = getByTestId('presidents-flat-list');
      const flattened = StyleSheet.flatten(flatList.props.contentContainerStyle);
      expect(flattened.maxWidth).toBe(760);
      expect(flattened.alignSelf).toBe('center');
    } finally {
      spy.mockRestore();
    }
  });
});

describe('presidents-offline-roster', () => {
  it('covers every one of the 45 scorecards and fiscal ledger slugs 1-to-1 with zero em dashes', () => {
    const bundledSlugs = new Set(BUNDLED_PRESIDENT_STORIES.map((s) => s.slug));
    const scorecardSlugs = new Set(PRESIDENTIAL_SCORECARDS.map((s) => s.slug));
    const fiscalSlugs = new Set(getAllFiscalSlugs());

    expect(BUNDLED_PRESIDENT_STORIES).toHaveLength(45);
    expect(bundledSlugs).toEqual(scorecardSlugs);
    expect(bundledSlugs).toEqual(fiscalSlugs);

    for (const story of BUNDLED_PRESIDENT_STORIES) {
      expect(story.title).not.toContain('\u2014');
      expect(story.eraLabel).not.toContain('\u2014');
      expect(story.summary).not.toContain('\u2014');
    }
  });

  it('parses funding and index route view params cleanly', () => {
    expect(parsePresidentsViewParam('funding')).toBe('funding');
    expect(parsePresidentsViewParam('fiscal-ledger')).toBe('funding');
    expect(parsePresidentsViewParam('#fiscal-ledger')).toBe('funding');
    expect(parsePresidentsViewParam(['funding'])).toBe('funding');
    expect(parsePresidentsViewParam('index')).toBe('index');
    expect(parsePresidentsViewParam('unknown')).toBeUndefined();
    expect(parsePresidentsViewParam(undefined)).toBeUndefined();
  });
});

describe('PresidentDetailScorecard', () => {
  it('returns null for non-president slugs', async () => {
    const { toJSON } = await render(
      <PresidentDetailScorecard slug="not-a-president" title="Not A President" />,
    );
    expect(toJSON()).toBeNull();
  });

  it('renders full 12-vector scorecard with lens toggle, enslavement note, collapse toggle, and source links', async () => {
    const washington = getPresidentialScoreBreakdown('george-washington')!;
    const { getByTestId, queryByTestId } = await render(
      <PresidentDetailScorecard slug="george-washington" title="George Washington" />,
    );

    expect(getByTestId('president-detail-scorecard-george-washington')).toBeTruthy();
    expect(getByTestId('detail-scorecard-enslavement')).toBeTruthy();
    expect(getByTestId('detail-scorecard-net-index').props.children).toBe(
      formatSignedScore(washington.structural.netIndex),
    );

    // Toggle to Equal weight
    await fireEvent.press(getByTestId('detail-scorecard-lens-equal'));
    expect(getByTestId('detail-scorecard-net-index').props.children).toBe(
      formatSignedScore(washington.netIndex),
    );

    // Source link renders for documented vector
    expect(getByTestId('detail-vector-source-freedom')).toBeTruthy();

    // Filter by Harms via filter pill
    await fireEvent.press(getByTestId('detail-filter-harms'));
    expect(getByTestId('detail-vector-row-freedom')).toBeTruthy();

    // Collapse and re-expand the documented areas ledger
    await fireEvent.press(getByTestId('detail-scorecard-toggle'));
    expect(queryByTestId('detail-vector-row-freedom')).toBeNull();
    await fireEvent.press(getByTestId('detail-scorecard-toggle'));
    expect(getByTestId('detail-vector-row-freedom')).toBeTruthy();
  });

  it('omits enslavement callout for presidents who did not enslave people and renders period-honest fiscal ledger', async () => {
    const { getByTestId, getByText, queryByTestId } = await render(
      <PresidentDetailScorecard slug="abraham-lincoln" title="Abraham Lincoln" />,
    );

    expect(getByTestId('president-detail-scorecard-abraham-lincoln')).toBeTruthy();
    expect(queryByTestId('detail-scorecard-enslavement')).toBeNull();
    expect(getByTestId('detail-scorecard-rubric-note')).toBeTruthy();
    expect(getByText(/Documented-action rubric \(not measured causal effect\)\./)).toBeTruthy();

    // Period-honest Reconstruction fiscal regime (never plotted with modern $0 stats)
    expect(getByTestId('detail-fiscal-ledger')).toBeTruthy();
    expect(getByTestId('detail-fiscal-regime-badge')).toBeTruthy();
    expect(queryByTestId('detail-fiscal-stats')).toBeNull();
    expect(getByTestId('detail-fiscal-milestones')).toBeTruthy();
  });

  it('renders audited modern HBCU obligations, isolated emergency streams, and milestones on modern presidents', async () => {
    const { getByTestId, getByText } = await render(
      <PresidentDetailScorecard slug="joe-biden" title="Joe Biden" />,
    );

    expect(getByTestId('detail-fiscal-ledger')).toBeTruthy();
    expect(getByTestId('detail-fiscal-stats')).toBeTruthy();
    expect(getByText(/FEDERAL SCIENCE & RESEARCH FUNDING TO HBCUS/)).toBeTruthy();
    expect(getByText(/RECURRING ED TITLE III BASELINE/)).toBeTruthy();
    expect(getByText(/ISOLATED ONE-TIME EMERGENCY RELIEF/)).toBeTruthy();
    expect(getByText(/ISOLATED CAPITAL FINANCING DEBT DISCHARGE/)).toBeTruthy();
    expect(getByTestId('detail-fiscal-milestones')).toBeTruthy();
    expect(getByTestId('detail-fiscal-source-0')).toBeTruthy();
  });
});

describe('presidential-vector-icons', () => {
  it('maps every one of the 12 impact vectors to valid SF Symbol, Ionicon, and clean chip label', () => {
    expect(IMPACT_VECTORS).toHaveLength(12);
    for (const vec of IMPACT_VECTORS) {
      const spec = PRESIDENTIAL_VECTOR_ICONS[vec.key];
      expect(spec.sf.length).toBeGreaterThan(0);
      expect(spec.ion.length).toBeGreaterThan(0);
      expect(vectorChipLabel(vec.key).length).toBeGreaterThan(0);
      expect(vectorChipLabel(vec.key)).not.toContain('\u2014');
    }
  });

  it('parses single, split, and ongoing presidential term spans accurately', () => {
    const trump = parsePresidentTermYears('2017–2021, 2025–', 45);
    expect(trump.termStart).toBe(2017);
    expect(trump.latestTermStart).toBe(2025);
    expect(trump.termEnd).toBeGreaterThanOrEqual(2025);

    const cleveland = parsePresidentTermYears('1885–1889, 1893–1897', 22);
    expect(cleveland.termStart).toBe(1885);
    expect(cleveland.latestTermStart).toBe(1893);
    expect(cleveland.termEnd).toBe(1897);

    const washington = parsePresidentTermYears('1789–1797', 1);
    expect(washington.termStart).toBe(1789);
    expect(washington.latestTermStart).toBe(1789);
    expect(washington.termEnd).toBe(1797);
  });

  it('resolves token palettes in both light and dark themes without errors', () => {
    for (const mode of ['light', 'dark'] as const) {
      const t = themeColors[mode];
      const c = confidenceColors[mode];
      const s = statusColors[mode];

      expect(resolveVectorStatePalette(2, t, c, s).fg).toBe(c.high.fg);
      expect(resolveVectorStatePalette(-2, t, c, s).fg).toBe(s.error.fg);
      expect(resolveVectorStatePalette(0, t, c, s).fg).toBe(s.warning.fg);
      expect(resolveBandTonePalette('advance', t, c, s).bg).toBe(c.high.bg);
      expect(resolveBandTonePalette('harm', t, c, s).bg).toBe(s.error.bg);
      expect(resolveEnslavementPalette('enslaved_in_office', t, c)?.label).toBe(
        'Enslaved in office',
      );
      expect(resolveEnslavementPalette('enslaved_before_office', t, c)?.label).toBe(
        'Enslaved before office',
      );
      expect(resolveEnslavementPalette('did_not_enslave', t, c)).toBeNull();
    }
  });
});
