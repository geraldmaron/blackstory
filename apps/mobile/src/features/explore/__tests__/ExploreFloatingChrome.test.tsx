/**
 * Explore floating mast count labels — viewport list size plus loaded release total.
 */
import { act, fireEvent, render } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { MIN_TOUCH_TARGET, brandCore, radius } from '@/ui';
import * as tokens from '@/ui/tokens';
import { ExploreFloatingChrome } from '../ExploreFloatingChrome';

const noop = () => {};

describe('ExploreFloatingChrome — count announcement', () => {
  it('speaks the count after a filter change settles, and never for a pan', async () => {
    jest.useFakeTimers();
    const announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => {});
    const chrome = (inViewCount: number, filters: { kind?: 'place' }) => (
      <ExploreFloatingChrome
        inViewCount={inViewCount}
        releaseCount={1365}
        scopeLabel="Nearby"
        filters={filters}
        onToggleInstruments={noop}
        onNationalView={noop}
      />
    );
    const { rerender } = await render(chrome(712, {}));
    // A pan: the count moves, the filters do not.
    await rerender(chrome(40, {}));
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(announce).not.toHaveBeenCalled();

    await rerender(chrome(2, { kind: 'place' }));
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Nearby, 2 nearby · filtered, 1,365 in release');
    announce.mockRestore();
    jest.useRealTimers();
  });
});

describe('ExploreFloatingChrome — mast count scope', () => {
  it('labels the pre-viewport count as all pinned', async () => {
    const { getByTestId } = await render(
      <ExploreFloatingChrome
        inViewCount={3}
        releaseCount={3}
        scopeLabel="All pinned"
        filters={{}}
        onToggleInstruments={noop}
        onNationalView={noop}
      />,
    );
    const mast = getByTestId('explore-mast-count');
    expect(mast.props.accessibilityLabel).toBe('All pinned, 3 pinned');
    expect(mast).toHaveTextContent(/3 pinned/);
  });

  it('shows dual copy when viewport-scoped count differs from release total', async () => {
    const { getByTestId } = await render(
      <ExploreFloatingChrome
        inViewCount={712}
        releaseCount={1365}
        scopeLabel="Nearby"
        filters={{}}
        onToggleInstruments={noop}
        onNationalView={noop}
      />,
    );
    const mast = getByTestId('explore-mast-count');
    expect(mast.props.accessibilityLabel).toBe('Nearby, 712 nearby, 1,365 in release');
    // The mast chip uses the compact rail copy (no second "nearby") so the
    // honest "in release" total is never the part that gets truncated.
    expect(mast).toHaveTextContent(/712 \/ 1,365/);
  });

  it('reflects active filters without changing scope semantics', async () => {
    const { getByTestId } = await render(
      <ExploreFloatingChrome
        inViewCount={2}
        releaseCount={1365}
        scopeLabel="Nearby"
        filters={{ kind: 'place' }}
        onToggleInstruments={noop}
        onNationalView={noop}
      />,
    );
    const mast = getByTestId('explore-mast-count');
    expect(mast.props.accessibilityLabel).toBe('Nearby, 2 nearby · filtered, 1,365 in release');
    expect(mast).toHaveTextContent(/2 \/ 1,365/);
  });

  it('toggles instruments from the ghost control', async () => {
    const onToggleInstruments = jest.fn();
    const { getByTestId } = await render(
      <ExploreFloatingChrome
        inViewCount={1}
        releaseCount={1}
        scopeLabel="All pinned"
        filters={{}}
        onToggleInstruments={onToggleInstruments}
        onNationalView={noop}
      />,
    );
    fireEvent.press(getByTestId('explore-chip-instruments'));
    expect(onToggleInstruments).toHaveBeenCalledTimes(1);
  });

  it('exposes search, instruments, and national ghost controls without a redundant records button', async () => {
    const { getByLabelText, queryByTestId } = await render(
      <ExploreFloatingChrome
        inViewCount={1}
        releaseCount={1}
        scopeLabel="All pinned"
        filters={{}}
        onToggleInstruments={noop}
        onNationalView={noop}
        onOpenSearch={noop}
      />,
    );
    expect(getByLabelText('Open search')).toBeTruthy();
    expect(getByLabelText('Open map filters')).toBeTruthy();
    expect(getByLabelText('Reset to national view')).toBeTruthy();
    expect(queryByTestId('explore-chip-records')).toBeNull();
  });

  it('marks instruments selected and badges when any filter facet is active', async () => {
    const { getByTestId, getByLabelText } = await render(
      <ExploreFloatingChrome
        inViewCount={2}
        releaseCount={10}
        scopeLabel="Nearby"
        filters={{ confidence: 'high' }}
        onToggleInstruments={noop}
        onNationalView={noop}
      />,
    );
    expect(getByLabelText('Map instruments, 1 filter active')).toBeTruthy();
    expect(
      getByTestId('explore-chip-instruments-badge', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('shows sparse viewport coach when the release has pins but the view has none', async () => {
    const { getByTestId, queryByTestId, rerender } = await render(
      <ExploreFloatingChrome
        inViewCount={0}
        releaseCount={1365}
        scopeLabel="Nearby"
        filters={{}}
        onToggleInstruments={noop}
        onNationalView={noop}
      />,
    );
    expect(getByTestId('explore-sparse-viewport-coach')).toBeTruthy();
    expect(getByTestId('explore-sparse-viewport-coach')).toHaveTextContent(/No pins in this view/);

    await rerender(
      <ExploreFloatingChrome
        inViewCount={12}
        releaseCount={1365}
        scopeLabel="Nearby"
        filters={{}}
        onToggleInstruments={noop}
        onNationalView={noop}
      />,
    );
    expect(queryByTestId('explore-sparse-viewport-coach')).toBeNull();
  });

  it('applies map float shadow to floating mast controls and Near me / Find a place pills', async () => {
    const onLocateNearMe = jest.fn();
    const onOpenSpatialBar = jest.fn();
    const { getByTestId } = await render(
      <ExploreFloatingChrome
        inViewCount={12}
        releaseCount={1365}
        scopeLabel="Nearby"
        filters={{}}
        onToggleInstruments={noop}
        onNationalView={noop}
        onLocateNearMe={onLocateNearMe}
        onOpenSpatialBar={onOpenSpatialBar}
      />,
    );

    const resolveStyle = (node: {
      props: {
        style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
      };
    }): ViewStyle =>
      StyleSheet.flatten(
        typeof node.props.style === 'function'
          ? node.props.style({ pressed: false })
          : node.props.style,
      ) ?? {};

    const countStyle = resolveStyle(getByTestId('explore-mast-count'));
    expect(countStyle.boxShadow).toBeTruthy();
    expect(countStyle.minHeight).toBe(36);
    expect(countStyle.borderRadius).toBe(radius.full);

    const actionsPill = getByTestId('explore-mast-actions');
    const actionsPillStyle = resolveStyle(actionsPill);
    expect(actionsPillStyle.boxShadow).toBeTruthy();
    expect(actionsPillStyle.minHeight).toBe(36);
    expect(actionsPillStyle.borderRadius).toBe(radius.full);
    expect(actionsPillStyle.borderWidth).toBe(1);

    const instrumentsBtn = getByTestId('explore-chip-instruments');
    const instrumentsStyle = resolveStyle(instrumentsBtn);
    expect(instrumentsStyle.width).toBe(36);
    expect(instrumentsStyle.height).toBe(34);
    expect(
      (instrumentsStyle.height as number) +
        instrumentsBtn.props.hitSlop.top +
        instrumentsBtn.props.hitSlop.bottom,
    ).toBeGreaterThanOrEqual(44);
    expect(
      (instrumentsStyle.width as number) +
        instrumentsBtn.props.hitSlop.left +
        instrumentsBtn.props.hitSlop.right,
    ).toBeGreaterThanOrEqual(44);

    const nearMeBtn = getByTestId('explore-chip-near-me');
    const nearMeStyle = resolveStyle(nearMeBtn);
    expect(nearMeStyle.boxShadow).toBeTruthy();
    expect(nearMeStyle.borderWidth).toBe(1);
    expect(nearMeStyle.minHeight).toBe(34);
    expect(nearMeStyle.borderRadius).toBe(radius.full);
    expect(
      (nearMeStyle.minHeight as number) +
        nearMeBtn.props.hitSlop.top +
        nearMeBtn.props.hitSlop.bottom,
    ).toBeGreaterThanOrEqual(Math.min(44, MIN_TOUCH_TARGET));

    const findPlaceBtn = getByTestId('explore-chip-find-place');
    const findPlaceStyle = resolveStyle(findPlaceBtn);
    expect(findPlaceStyle.boxShadow).toBeTruthy();
    expect(findPlaceStyle.minHeight).toBe(34);
    expect(findPlaceStyle.borderRadius).toBe(radius.full);

    await fireEvent.press(nearMeBtn);
    expect(onLocateNearMe).toHaveBeenCalledTimes(1);
    await fireEvent.press(findPlaceBtn);
    expect(onOpenSpatialBar).toHaveBeenCalledTimes(1);
  });

  it('uses ebonyInk text on copperPin background for Near me in dark mode (WCAG AA)', async () => {
    const schemeSpy = jest.spyOn(tokens, 'useThemeName').mockReturnValue('dark');
    try {
      const { getByTestId, getByText } = await render(
        <ExploreFloatingChrome
          inViewCount={12}
          releaseCount={1365}
          scopeLabel="Nearby"
          filters={{}}
          onToggleInstruments={noop}
          onNationalView={noop}
          onLocateNearMe={noop}
        />,
      );
      const pill = getByTestId('explore-chip-near-me');
      const pillStyle = StyleSheet.flatten(
        typeof pill.props.style === 'function'
          ? pill.props.style({ pressed: false })
          : pill.props.style,
      ) as ViewStyle;
      expect(pillStyle.backgroundColor).toBe(brandCore.copperPin);
      const labelStyle = StyleSheet.flatten(getByText('Near me').props.style);
      expect(labelStyle.color).toBe(brandCore.ebonyInk);
    } finally {
      schemeSpy.mockRestore();
    }
  });
});
