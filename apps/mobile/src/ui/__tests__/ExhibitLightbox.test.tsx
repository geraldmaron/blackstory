/**
 * ExhibitLightbox — full-screen navigable Blender & exhibit viewer tests.
 * Covers zoom in/out/reset controls, pan bounds math, multi-plate previous/next stepping,
 * caption expansion, and close dismissal.
 */
import { fireEvent, render } from '@testing-library/react-native';
import { ExhibitLightbox, maxPanOffset, type ExhibitLightboxItem } from '../ExhibitLightbox';

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Image: (props: Record<string, unknown>) =>
      React.createElement(View, { testID: props.testID ?? 'expo-image', ...props }),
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
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

const SAMPLE_ITEMS: readonly ExhibitLightboxItem[] = [
  {
    id: 'plate-1',
    source: 'https://media.blackstory.app/exhibits/politics-plate-1.webp',
    alt: 'Reconstruction Congress seats by state, 1870 to 1901',
    title: 'Reconstruction representation',
    kicker: 'BLENDER PLATE',
    caption:
      'Sixteen Black members served in Congress during Reconstruction before disenfranchisement.',
    credit: 'BlackStory Studio, from U.S. House Historian tables',
  },
  {
    id: 'plate-2',
    source: 'https://media.blackstory.app/exhibits/politics-plate-2.webp',
    alt: 'Post-1965 Voting Rights Act registration shift across Southern states',
    title: 'Post-1965 registration surge',
    kicker: 'BLENDER PLATE',
    caption:
      'Voter registration rose across all ten Southern states within two years of the Voting Rights Act.',
    credit: 'U.S. Commission on Civil Rights (1968)',
  },
];

describe('ExhibitLightbox', () => {
  it('computes symmetric pan bounds that clamp at 0 when scale <= 1', () => {
    expect(maxPanOffset(400, 1)).toBe(0);
    expect(maxPanOffset(400, 0.8)).toBe(0);
    expect(maxPanOffset(400, 2)).toBe(200);
    expect(maxPanOffset(400, 3)).toBe(400);
  });

  it('renders active plate metadata, steps zoom in/out/reset, and navigates multi-plate galleries', async () => {
    const onIndexChange = jest.fn();
    const onClose = jest.fn();

    const { getByTestId, getByText } = await render(
      <ExhibitLightbox
        visible
        items={SAMPLE_ITEMS}
        index={0}
        onIndexChange={onIndexChange}
        onClose={onClose}
      />,
    );

    expect(getByText('BLENDER PLATE · 1 OF 2')).toBeTruthy();
    expect(getByText('Reconstruction representation')).toBeTruthy();
    expect(getByText('100%')).toBeTruthy();

    // Zoom in and reset
    await fireEvent.press(getByTestId('exhibit-lightbox-zoom-in'));
    expect(getByText('175% · Reset')).toBeTruthy();
    await fireEvent.press(getByTestId('exhibit-lightbox-zoom-in'));
    expect(getByText('250% · Reset')).toBeTruthy();
    await fireEvent.press(getByTestId('exhibit-lightbox-zoom-out'));
    expect(getByText('175% · Reset')).toBeTruthy();
    await fireEvent.press(getByTestId('exhibit-lightbox-zoom-reset'));
    expect(getByText('100%')).toBeTruthy();

    // Expand details toggle
    await fireEvent.press(getByTestId('exhibit-lightbox-caption-toggle'));
    expect(getByText('Less')).toBeTruthy();

    // Step to next plate
    await fireEvent.press(getByTestId('exhibit-lightbox-next'));
    expect(onIndexChange).toHaveBeenCalledWith(1);

    // Close viewer
    await fireEvent.press(getByTestId('exhibit-fullscreen-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when closed', async () => {
    const { queryByTestId } = await render(
      <ExhibitLightbox visible={false} items={SAMPLE_ITEMS} index={0} onClose={jest.fn()} />,
    );
    expect(queryByTestId('exhibit-fullscreen-modal')).toBeNull();
  });
});
