/**
 * EditionBrandHeader — official lockup above Ledger masthead.
 */
import { StyleSheet } from 'react-native';
import { act, cleanup, render } from '@testing-library/react-native';
import { resetTestWindowSize, setTestWindowSize } from '../layout/testing';
import { EditionBrandHeader } from '../EditionBrandHeader';
import { Accent } from '../Text';
import { space } from '../tokens';

jest.mock('../tokens', () => {
  const actual = jest.requireActual('../tokens');
  return {
    ...actual,
    useThemeColors: () => actual.themeColors.light,
    useThemeName: () => 'light' as const,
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

describe('EditionBrandHeader', () => {
  afterEach(() => {
    cleanup();
    resetTestWindowSize();
  });

  it('mounts lockup + Ledger title', async () => {
    const { getByTestId, getByText, getByRole, getByLabelText } = await render(
      <EditionBrandHeader kicker="Stories" title="History pinned to place" />,
    );
    expect(getByTestId('edition-brand-header')).toBeTruthy();
    expect(getByTestId('edition-brand-lockup')).toBeTruthy();
    expect(getByLabelText('BlackStory')).toBeTruthy();
    expect(getByText('History pinned to place')).toBeTruthy();
    expect(getByRole('header')).toBeTruthy();
    const kickerStyle = StyleSheet.flatten(getByText('Stories').props.style);
    expect(kickerStyle.fontSize).toBe(11);
    expect(kickerStyle.lineHeight).toBe(15);
    expect(kickerStyle.letterSpacing).toBe(1.1);
    expect(kickerStyle.textTransform).toBe('uppercase');
  });

  it('can omit brand when showBrand is false', async () => {
    const { queryByTestId, getByText } = await render(
      <EditionBrandHeader title="Themes" showBrand={false} />,
    );
    expect(queryByTestId('edition-brand-lockup')).toBeNull();
    expect(getByText('Themes')).toBeTruthy();
  });

  it('tightens header gap on compact phone viewports and expands it on wide tablets', async () => {
    setTestWindowSize({ width: 390, height: 844 });
    const phone = await render(<EditionBrandHeader kicker="Stories" title="Phone" />);
    expect(StyleSheet.flatten(phone.getByTestId('edition-brand-header').props.style).gap).toBe(
      space['1'],
    );

    await act(async () => {
      setTestWindowSize({ width: 1024, height: 768 });
    });
    expect(StyleSheet.flatten(phone.getByTestId('edition-brand-header').props.style).gap).toBe(
      space['3'],
    );
  });

  it('supports rich ReactNode titles with Newsreader italic Accent and an optional bottom rule', async () => {
    const { getByLabelText, getByTestId } = await render(
      <EditionBrandHeader
        kicker="Stories"
        title={
          <>
            History, pinned <Accent>here.</Accent>
          </>
        }
        titleAccessibilityLabel="History, pinned here."
        ruleBelow
      />,
    );
    expect(getByLabelText('History, pinned here.')).toBeTruthy();
    expect(getByTestId('edition-brand-header-rule', { includeHiddenElements: true })).toBeTruthy();
  });
});
