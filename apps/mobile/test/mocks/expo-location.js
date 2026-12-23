// Jest mock for expo-location so spatial and map suites can override behavior cleanly.
module.exports = {
  Accuracy: {
    Lowest: 1,
    Low: 2,
    Balanced: 3,
    High: 4,
    Highest: 5,
    BestForNavigation: 6,
  },
  PermissionStatus: {
    GRANTED: 'granted',
    DENIED: 'denied',
    UNDETERMINED: 'undetermined',
  },
  getForegroundPermissionsAsync: jest.fn(() =>
    Promise.resolve({ status: 'undetermined', granted: false, canAskAgain: true }),
  ),
  requestForegroundPermissionsAsync: jest.fn(() =>
    Promise.resolve({ status: 'denied', granted: false, canAskAgain: false }),
  ),
  getLastKnownPositionAsync: jest.fn(() => Promise.resolve(null)),
  getCurrentPositionAsync: jest.fn(() =>
    Promise.reject(new Error('Location unavailable in test environment')),
  ),
  geocodeAsync: jest.fn(() => Promise.resolve([])),
  reverseGeocodeAsync: jest.fn(() => Promise.resolve([])),
};
