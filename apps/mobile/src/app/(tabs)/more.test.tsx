/**
 * Retired `/more` route alias: verifies it redirects cleanly to `/utility`.
 */
import { render } from '@testing-library/react-native';

const mockRedirect = jest.fn((_props: unknown) => null);

jest.mock('expo-router', () => ({
  Redirect: (props: unknown) => mockRedirect(props),
}));

// eslint-disable-next-line import/first
import MoreRedirectScreen from './more';

describe('MoreRedirectScreen', () => {
  beforeEach(() => {
    mockRedirect.mockClear();
  });

  it('redirects retired /more to /utility', async () => {
    await render(<MoreRedirectScreen />);
    expect(mockRedirect).toHaveBeenCalledWith({ href: '/utility' });
  });
});
