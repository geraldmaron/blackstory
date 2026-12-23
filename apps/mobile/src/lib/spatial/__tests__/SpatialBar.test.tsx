import { StyleSheet } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { SpatialBar } from '../SpatialBar';
import { getSpatialState, resetSpatialState } from '../spatial-state';

beforeEach(() => {
  resetSpatialState();
  jest.clearAllMocks();
});

describe('SpatialBar', () => {
  it('geocodes a typed place on-device, shows radius chips, updates radius, and clears cleanly', async () => {
    jest
      .mocked(Location.geocodeAsync)
      .mockResolvedValueOnce([{ latitude: 35.994, longitude: -78.8986 }]);
    jest.mocked(Location.reverseGeocodeAsync).mockResolvedValueOnce([
      {
        city: 'Durham',
        region: 'NC',
        country: 'US',
        isoCountryCode: 'US',
        district: null,
        name: null,
        postalCode: '27701',
        street: null,
        streetNumber: null,
        subregion: null,
        timezone: null,
        formattedAddress: null,
      },
    ]);

    const onClear = jest.fn();
    const { getByTestId, queryByTestId } = await render(<SpatialBar onClear={onClear} />);

    expect(queryByTestId('spatial-bar-radii')).toBeNull();

    await fireEvent.changeText(getByTestId('spatial-bar-input'), '27701');
    await fireEvent.press(getByTestId('spatial-bar-submit'));

    await waitFor(() => expect(getByTestId('spatial-bar-radii')).toBeTruthy());
    expect(getSpatialState().anchor?.label).toBe('Durham, NC');
    expect(getSpatialState().radiusId).toBe('25');

    await fireEvent.press(getByTestId('spatial-bar-radius-5'));
    expect(getSpatialState().radiusId).toBe('5');

    await fireEvent.press(getByTestId('spatial-bar-clear'));
    expect(getSpatialState().anchor).toBeNull();
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('shows an inline message when a typed place is not found', async () => {
    jest.mocked(Location.geocodeAsync).mockResolvedValueOnce([]);

    const { getByTestId } = await render(<SpatialBar />);
    await fireEvent.changeText(getByTestId('spatial-bar-input'), 'Nowhereville');
    await fireEvent.press(getByTestId('spatial-bar-submit'));

    await waitFor(() => expect(getByTestId('spatial-bar-error')).toBeTruthy());
    expect(getByTestId('spatial-bar-error')).toHaveTextContent(/Nowhereville/);
  });

  it('applies float shadow only when floating over the map and zero shadow on paper (DESIGN.md 7.4)', async () => {
    const mapView = await render(<SpatialBar surface="map" testIDPrefix="map-spatial" />);
    const mapStyle = StyleSheet.flatten(mapView.getByTestId('map-spatial').props.style);
    expect(mapStyle.boxShadow).toBeTruthy();

    const paperView = await render(<SpatialBar surface="paper" testIDPrefix="paper-spatial" />);
    const paperStyle = StyleSheet.flatten(paperView.getByTestId('paper-spatial').props.style);
    expect(paperStyle.boxShadow).toBeUndefined();
  });
});
