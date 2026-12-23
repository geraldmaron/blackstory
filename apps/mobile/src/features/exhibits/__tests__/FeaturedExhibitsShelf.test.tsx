/**
 * Unit tests for FeaturedExhibitsShelf and ExhibitsGalleryScreen.
 */
import * as Haptics from 'expo-haptics';
import { fireEvent, render } from '@testing-library/react-native';

import { brandCore } from '@/ui';
import { ExhibitsGalleryScreen } from '../ExhibitsGalleryScreen';
import { FeaturedExhibitsShelf } from '../FeaturedExhibitsShelf';
import { FEATURED_EXHIBITS } from '../catalog';

const mockPush = jest.fn();
const mockSetOptions = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
  useNavigation: () => ({ setOptions: mockSetOptions }),
}));

jest.mock('react-native-safe-area-context', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, style }: { children?: unknown; style?: unknown }) =>
      React.createElement(View, { style }, children as never),
    SafeAreaProvider: ({ children }: { children?: unknown }) => children,
  };
});

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Image: () => React.createElement(View, { testID: 'expo-image' }),
  };
});

describe('FeaturedExhibitsShelf', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPush.mockClear();
  });

  it('renders all three bundled Blender exhibits on ink vitrine plates with crop marks', async () => {
    const screen = await render(<FeaturedExhibitsShelf />);

    expect(screen.getByText('Inventions & Models')).toBeTruthy();
    expect(screen.getByText('See all')).toBeTruthy();
    expect(screen.queryByText('3D Exhibits')).toBeNull();

    for (const item of FEATURED_EXHIBITS) {
      expect(screen.getByText(item.title)).toBeTruthy();
      expect(screen.getByText(item.kicker)).toBeTruthy();
      expect(screen.getByText(item.hook)).toBeTruthy();
      expect(screen.getByTestId(`featured-exhibit-frame-${item.id}`)).toBeTruthy();
      expect(screen.getByTestId(`featured-exhibit-vitrine-${item.id}`).props.style).toEqual(
        expect.objectContaining({ backgroundColor: brandCore.ebonyInk }),
      );
    }
    expect(
      screen.getAllByTestId('exhibit-crop-marks', { includeHiddenElements: true }),
    ).toHaveLength(3);
    expect(screen.getAllByTestId('expo-image')).toHaveLength(3);
  });

  it('navigates to the entity record and triggers light impact haptic when tapping an exhibit card', async () => {
    const screen = await render(<FeaturedExhibitsShelf />);

    await fireEvent.press(screen.getByTestId('featured-exhibit-card-cabinet-bed'));
    expect(mockPush).toHaveBeenCalledWith('/entity/inv_goode_cabinet_bed');
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);

    await fireEvent.press(screen.getByTestId('featured-exhibit-card-traffic-signal'));
    expect(mockPush).toHaveBeenCalledWith('/entity/inv_morgan_traffic_signal');

    await fireEvent.press(screen.getByTestId('featured-exhibit-card-hayti-corridor'));
    expect(mockPush).toHaveBeenCalledWith('/entity/ent_hayti_durham_001');
  });

  it('navigates to /exhibits when tapping See all', async () => {
    const screen = await render(<FeaturedExhibitsShelf />);

    await fireEvent.press(screen.getByLabelText('See all inventions and models'));
    expect(mockPush).toHaveBeenCalledWith('/exhibits');
  });

  it('respects custom onOpenExhibit and onOpenAll callbacks when supplied', async () => {
    const onOpenExhibit = jest.fn();
    const onOpenAll = jest.fn();
    const screen = await render(
      <FeaturedExhibitsShelf onOpenExhibit={onOpenExhibit} onOpenAll={onOpenAll} compact />,
    );

    await fireEvent.press(screen.getByTestId('featured-exhibit-card-traffic-signal'));
    expect(onOpenExhibit).toHaveBeenCalledWith('inv_morgan_traffic_signal');

    await fireEvent.press(screen.getByLabelText('See all inventions and models'));
    expect(onOpenAll).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe('ExhibitsGalleryScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockSetOptions.mockClear();
  });

  it('renders all three live interactive exhibits and opens full sourced records', async () => {
    const screen = await render(<ExhibitsGalleryScreen isOnline={false} />);

    expect(mockSetOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Inventions & Models',
        headerTitle: 'Inventions & Models',
      }),
    );
    expect(screen.getByText('Patent & spatial models')).toBeTruthy();
    expect(screen.getByText('Inventions & Models')).toBeTruthy();
    expect(screen.queryByText('3D Exhibits')).toBeNull();
    expect(screen.queryByText('Blender Exhibits')).toBeNull();
    expect(screen.getByTestId('cabinet-bed-exhibit')).toBeTruthy();
    expect(screen.getByTestId('traffic-signal-exhibit')).toBeTruthy();
    expect(screen.getByTestId('hayti-corridor-exhibit')).toBeTruthy();

    await fireEvent.press(
      screen.getByLabelText('Open full sourced record for Sarah E. Goode’s Cabinet Bed'),
    );
    expect(mockPush).toHaveBeenCalledWith('/entity/inv_goode_cabinet_bed');

    await fireEvent.press(
      screen.getByLabelText('Open full sourced record for Garrett A. Morgan’s Traffic Signal'),
    );
    expect(mockPush).toHaveBeenCalledWith('/entity/inv_morgan_traffic_signal');

    await fireEvent.press(
      screen.getByLabelText('Open full sourced record for Durham’s Hayti Corridor'),
    );
    expect(mockPush).toHaveBeenCalledWith('/entity/ent_hayti_durham_001');
  });

  it('steps through orthographic plates via step pills and next/previous controls', async () => {
    const screen = await render(<ExhibitsGalleryScreen isOnline={false} />);

    expect(screen.getByText('1 / 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Step 2 of 3: Clearance corridor'));
    expect(screen.getByText('2 / 3')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Next step, How the corridor cut the district'));
    expect(screen.getByText('3 / 3')).toBeTruthy();

    await fireEvent.press(
      screen.getByLabelText('Previous step, How the corridor cut the district'),
    );
    expect(screen.getByText('2 / 3')).toBeTruthy();
  });
});
