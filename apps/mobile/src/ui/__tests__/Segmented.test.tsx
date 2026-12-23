/**
 * Segmented view switch — selection state and tactile haptic feedback on change.
 */
import * as Haptics from 'expo-haptics';
import { fireEvent, render } from '@testing-library/react-native';

import { Segmented, type SegmentedOption } from '../Segmented';

jest.mock('../tokens', () => {
  const actual = jest.requireActual('../tokens');
  return {
    ...actual,
    useThemeColors: () => actual.themeColors.light,
  };
});

const OPTIONS: readonly SegmentedOption<'map' | 'list'>[] = [
  { id: 'map', label: 'Map' },
  { id: 'list', label: 'List' },
];

describe('Segmented', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('triggers selection haptic when switching to a different segment', async () => {
    const onChange = jest.fn();
    const { getByTestId } = await render(
      <Segmented
        options={OPTIONS}
        value="map"
        onChange={onChange}
        accessibilityLabel="Archive view"
        testID="archive-view"
      />,
    );

    fireEvent.press(getByTestId('archive-view-list'));
    expect(onChange).toHaveBeenCalledWith('list');
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it('does not trigger selection haptic when tapping the already-selected segment', async () => {
    const onChange = jest.fn();
    const { getByTestId } = await render(
      <Segmented
        options={OPTIONS}
        value="map"
        onChange={onChange}
        accessibilityLabel="Archive view"
        testID="archive-view"
      />,
    );

    fireEvent.press(getByTestId('archive-view-map'));
    expect(onChange).toHaveBeenCalledWith('map');
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });
});
