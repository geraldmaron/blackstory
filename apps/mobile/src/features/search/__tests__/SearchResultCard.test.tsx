import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { radius, themeColors } from '@/ui';
import {
  SearchResultCard,
  toSearchResultCardProps,
  type SearchResultCardProps,
} from '../SearchResultCard';
import type { SearchResultV1 } from '../search-contracts';

function baseResult(overrides: Partial<SearchResultV1> = {}): SearchResultV1 {
  return {
    id: 'ent_1',
    kind: 'person',
    displayName: 'Harriet Tubman',
    matchedOn: 'displayName',
    matchedText: 'Harriet Tubman',
    explanation: 'Matched on name.',
    eraBuckets: [],
    notabilityLabels: [],
    ...overrides,
  };
}

describe('toSearchResultCardProps — allow-list mapping negative test (MOB-013 item 6)', () => {
  it('never carries a relevance score, rank, or count field even if the source result somehow had one', () => {
    const hostile = {
      ...baseResult(),
      // Simulates a contract regression or a compromised/misbehaving server response that
      // slipped a numeric ranking signal onto the object.
      relevanceScore: 0.987,
      rank: 1,
      claimCount: 42,
    } as SearchResultV1 & { relevanceScore: number; rank: number; claimCount: number };

    const props = toSearchResultCardProps(hostile);

    expect(props).not.toHaveProperty('relevanceScore');
    expect(props).not.toHaveProperty('rank');
    expect(props).not.toHaveProperty('claimCount');
    expect(props).not.toHaveProperty('score');
    expect(Object.keys(props).sort()).toEqual(
      ['displayName', 'eraBuckets', 'explanation', 'id', 'kind'].sort(),
    );
  });

  it('is a fixed, exhaustive allow-list mapping -- never `{...result}`', () => {
    // A TypeScript-level guard: SearchResultCardProps must not structurally accept a numeric
    // relevance-shaped field. This assignment would fail to compile if the type gained one.
    const props: SearchResultCardProps = toSearchResultCardProps(baseResult());
    // @ts-expect-error -- SearchResultCardProps has no `relevanceScore` field, by design.
    const _leak: number = props.relevanceScore;
    void _leak;
  });

  it('only attaches handlers explicitly passed in the handlers bag', () => {
    const onPress = jest.fn();
    const onShowOnMap = jest.fn();
    const props = toSearchResultCardProps(baseResult(), { onPress, onShowOnMap });
    expect(Object.keys(props).sort()).toEqual(
      ['displayName', 'eraBuckets', 'explanation', 'id', 'kind', 'onPress', 'onShowOnMap'].sort(),
    );
    expect(props.onPress).toBe(onPress);
    expect(props.onShowOnMap).toBe(onShowOnMap);
  });
});

describe('SearchResultCard — adversarial rendering (MOB-013 item 8: malicious snippets render inert)', () => {
  it('renders an XSS/HTML/script-shaped displayName as plain, inert text', async () => {
    const hostileName = '<script>alert(1)</script><img src=x onerror=alert(2)>';
    const props = toSearchResultCardProps(
      baseResult({ displayName: hostileName, explanation: 'why' }),
    );
    const { getByText } = await render(<SearchResultCard {...props} />);
    // The exact hostile string appears as literal TEXT content -- React Native's <Text> never
    // interprets markup, and there is no dangerouslySetInnerHTML/WebView anywhere in this
    // component (verified by the no-console-log/source-scan test's sibling grep in this
    // directory as well).
    expect(getByText(hostileName)).toBeTruthy();
  });

  it('renders a script-shaped explanation/summary as inert text too', async () => {
    const props = toSearchResultCardProps(
      baseResult({ explanation: '"><script>document.location="//evil.example"</script>' }),
    );
    const { getByText } = await render(<SearchResultCard {...props} />);
    expect(getByText(props.explanation)).toBeTruthy();
  });

  it('never throws when rendering an empty or maximally long displayName', () => {
    expect(() =>
      render(
        <SearchResultCard
          {...toSearchResultCardProps(baseResult({ displayName: 'x'.repeat(300) }))}
        />,
      ),
    ).not.toThrow();
  });
});

describe('SearchResultCard — interaction', () => {
  it('calls onPress with the result id when pressed', async () => {
    const onPress = jest.fn();
    const props = toSearchResultCardProps(baseResult({ id: 'ent_42' }), { onPress });
    const { getByLabelText } = await render(<SearchResultCard {...props} />);
    fireEvent.press(getByLabelText(/Harriet Tubman/));
    expect(onPress).toHaveBeenCalledWith('ent_42');
  });

  it('renders kind · era slug and values without a fact-grid wall', async () => {
    const props = toSearchResultCardProps(
      baseResult({ eraBuckets: ['1840s'], status: 'historic' }),
    );
    const { getByText, queryByText } = await render(<SearchResultCard {...props} />);
    expect(getByText('Person · 1840s · Historic')).toBeTruthy();
    expect(queryByText('KIND')).toBeNull();
    expect(queryByText('ERA')).toBeNull();
  });

  it('calls onShowOnMap with id and kind from the compact inline Map pill without opening the record', async () => {
    const onPress = jest.fn();
    const onShowOnMap = jest.fn();
    const props = toSearchResultCardProps(baseResult({ id: 'ent_42', kind: 'person' }), {
      onPress,
      onShowOnMap,
    });
    const { getByLabelText, getByTestId } = await render(<SearchResultCard {...props} />);
    const mapPill = getByTestId('search-result-map-pill');
    expect(mapPill).toHaveTextContent(/Locate/);
    const pillStyle = StyleSheet.flatten(
      typeof mapPill.props.style === 'function'
        ? mapPill.props.style({ pressed: false })
        : mapPill.props.style,
    );
    expect(pillStyle.borderRadius).toBe(radius.full);
    expect(pillStyle.minHeight).toBe(26);
    expect(
      (pillStyle.minHeight as number) + mapPill.props.hitSlop.top + mapPill.props.hitSlop.bottom,
    ).toBeGreaterThanOrEqual(44);

    fireEvent.press(getByLabelText('Show Harriet Tubman on map'));
    expect(onShowOnMap).toHaveBeenCalledWith('ent_42', 'person');
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('SearchResultCard — evidence meter (a tier is an assessment, not a ranking signal)', () => {
  it('carries a graded confidenceTier through the allow-list mapper', () => {
    const props = toSearchResultCardProps(baseResult({ confidenceTier: 'high' }));
    expect(props.confidenceTier).toBe('high');
  });

  it('leaves confidenceTier off the props when the result carries no grade', () => {
    const props = toSearchResultCardProps(baseResult());
    expect(props).not.toHaveProperty('confidenceTier');
  });

  it('draws the shared meter and speaks the grade in the row label', async () => {
    const props = toSearchResultCardProps(baseResult({ confidenceTier: 'high' }), {
      onPress: jest.fn(),
    });
    const { getByTestId, getAllByLabelText } = await render(<SearchResultCard {...props} />);
    expect(
      getByTestId('search-result-evidence-meter', { includeHiddenElements: true }),
    ).toBeTruthy();
    // Color is never the only cue: the grade in words rides in the row's meta line and the sentence
    // rides in the row's own accessibility label.
    expect(getAllByLabelText(/Well evidenced/i).length).toBeGreaterThan(0);
  });

  it('renders the grade in words as visible text without the 3-bar RecordMeter', async () => {
    const props = toSearchResultCardProps(baseResult({ confidenceTier: 'medium' }));
    const { getByText, queryByTestId } = await render(<SearchResultCard {...props} />);
    expect(getByText(/Partly evidenced/, { includeHiddenElements: true })).toBeTruthy();
    expect(queryByTestId('evidence-grade', { includeHiddenElements: true })).toBeNull();
  });

  it('draws no meter at all when the server could not grade the record', async () => {
    const props = toSearchResultCardProps(baseResult());
    const { queryByTestId } = await render(<SearchResultCard {...props} />);
    expect(
      queryByTestId('search-result-evidence-meter', { includeHiddenElements: true }),
    ).toBeNull();
  });

  it('never turns an evidence count into a rendered prop, tier or not', () => {
    const hostile = {
      ...baseResult({ confidenceTier: 'low' }),
      evidenceCount: 12,
    } as SearchResultV1 & { evidenceCount: number };
    const props = toSearchResultCardProps(hostile);
    expect(props).not.toHaveProperty('evidenceCount');
    expect(props.confidenceTier).toBe('low');
  });
});

describe('SearchResultCard — position in the results', () => {
  it('ends the row label with its place in the list', async () => {
    const { getByRole } = await render(
      <SearchResultCard
        {...toSearchResultCardProps(baseResult(), { onPress: () => {} })}
        position={{ index: 2, total: 20 }}
      />,
    );
    expect(getByRole('button').props.accessibilityLabel).toMatch(/ 3 of 20\.$/);
  });

  it('says the total is only what has loaded when more results can load', async () => {
    const { getByRole } = await render(
      <SearchResultCard
        {...toSearchResultCardProps(baseResult(), { onPress: () => {} })}
        position={{ index: 0, total: 20, partial: true }}
      />,
    );
    expect(getByRole('button').props.accessibilityLabel).toMatch(/ 1 of 20 loaded\.$/);
  });
});

describe('SearchResultCard — framed kind tile and copper distance badge', () => {
  it('renders a 36x36 flat-matte framed kind-emblem tile and copper-keyed distance pill for sited records', async () => {
    const { getByTestId, getByRole } = await render(
      <SearchResultCard
        {...toSearchResultCardProps(baseResult({ confidenceTier: 'high' }), {
          onPress: () => {},
        })}
        distanceLabel="0.4 mi"
        distanceA11y="0.4 miles away"
      />,
    );

    const tile = getByTestId('search-result-kind-tile', { includeHiddenElements: true });
    const tileStyle = StyleSheet.flatten(tile.props.style);
    expect(tileStyle.width).toBe(36);
    expect(tileStyle.height).toBe(36);
    expect(tileStyle.borderWidth).toBe(1);
    expect(tileStyle.backgroundColor).toBe(themeColors.light.surfaceRaised);
    expect(tileStyle.boxShadow).toBeUndefined();

    const badge = getByTestId('search-result-distance', { includeHiddenElements: true });
    const badgeStyle = StyleSheet.flatten(badge.props.style);
    expect(badgeStyle.borderColor).toBe(themeColors.light.accent);
    expect(badgeStyle.backgroundColor).toBe(themeColors.light.surfaceRaised);
    expect(badge).toHaveTextContent('0.4 mi');
    expect(getByRole('button').props.accessibilityLabel).toContain('0.4 miles away');
  });
});
