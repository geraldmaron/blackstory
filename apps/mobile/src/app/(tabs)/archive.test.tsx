/**
 * Legacy archive route aliases (`/archive`, `/explore`, `/records`, `/search`, `/history`) all
 * resolve cleanly to the live Explore root (`/`).
 */
import { render } from '@testing-library/react-native';

const mockRedirect = jest.fn((_props: unknown) => null);

jest.mock('expo-router', () => ({
  Redirect: (props: unknown) => mockRedirect(props),
  useLocalSearchParams: () => ({}),
}));

// eslint-disable-next-line import/first
import ArchiveRedirectScreen from './archive';
// eslint-disable-next-line import/first
import ExploreRedirectScreen from './explore';
// eslint-disable-next-line import/first
import HistoryRedirectScreen from './history';
// eslint-disable-next-line import/first
import RecordsRedirectScreen from './records';
// eslint-disable-next-line import/first
import SearchRedirectScreen from './search';

beforeEach(() => {
  mockRedirect.mockClear();
});

describe('legacy archive route aliases', () => {
  it.each([
    ['/archive', ArchiveRedirectScreen],
    ['/explore', ExploreRedirectScreen],
    ['/records', RecordsRedirectScreen],
    ['/search', SearchRedirectScreen],
    ['/history', HistoryRedirectScreen],
  ] as const)('%s redirects cleanly to /', async (_label, Screen) => {
    await render(<Screen />);
    expect(mockRedirect).toHaveBeenCalledWith({ href: '/' });
  });
});
