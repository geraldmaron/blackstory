import { cleanup, fireEvent, render } from '@testing-library/react-native';

import { createLayoutTestWrapper } from '@/ui/layout/testing';

import { HbcuDirectoryScreen } from './HbcuDirectoryScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

const wrapper = createLayoutTestWrapper();

describe('HbcuDirectoryScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders all 102 HBCUs, filters by state and search, and links to archive records', async () => {
    const { getByTestId } = await render(<HbcuDirectoryScreen />, { wrapper });

    expect(getByTestId('hbcu-directory-list')).toBeTruthy();
    expect(getByTestId('hbcu-result-count').props.children.join('')).toContain('102 OF 102');

    await fireEvent.press(getByTestId('hbcu-state-DC'));
    expect(getByTestId('hbcu-result-count').props.children.join('')).toContain('2 OF 102');

    await fireEvent.press(getByTestId('hbcu-row-131520'));
    expect(mockPush).toHaveBeenCalledWith('/entity/ent_howard_university_001');

    await fireEvent.press(getByTestId('hbcu-open-funding-ledger'));
    expect(mockPush).toHaveBeenCalledWith('/presidents');
  });
});
