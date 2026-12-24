/**
 * BrowseScreenShell — tab-root Ledger Line browse wrapper.
 */
import { StyleSheet, Text } from 'react-native';
import { act, cleanup, render } from '@testing-library/react-native';

import { resetTestWindowSize, setTestWindowSize } from '../layout/testing';
import { BrowseScreenShell } from '../BrowseScreenShell';
import { Accent } from '../Text';
import { space } from '../tokens';

jest.mock('../tokens', () => {
  const actual = jest.requireActual('../tokens');
  return {
    ...actual,
    useThemeColors: () => actual.themeColors.light,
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

describe('BrowseScreenShell', () => {
  afterEach(() => {
    cleanup();
    resetTestWindowSize();
  });

  it('renders masthead and body children', async () => {
    const { getByText } = await render(
      <BrowseScreenShell kicker="BlackStory" title="More" dek="Extended catalog.">
        <Text>Section body</Text>
      </BrowseScreenShell>,
    );

    expect(getByText('BlackStory')).toBeTruthy();
    expect(getByText('More')).toBeTruthy();
    expect(getByText('Extended catalog.')).toBeTruthy();
    expect(getByText('Section body')).toBeTruthy();
  });

  it('tightens top padding on compact phones and widens horizontal padding on tablets', async () => {
    setTestWindowSize({ width: 390, height: 844 });
    const screen = await render(
      <BrowseScreenShell title="More">
        <Text>Body</Text>
      </BrowseScreenShell>,
    );
    const phoneContent = StyleSheet.flatten(
      screen.getByTestId('browse-screen-scroll').props.contentContainerStyle,
    );
    expect(phoneContent.paddingTop).toBe(space['1']);

    await act(async () => {
      setTestWindowSize({ width: 1024, height: 768 });
    });
    const tabletContent = StyleSheet.flatten(
      screen.getByTestId('browse-screen-scroll').props.contentContainerStyle,
    );
    expect(tabletContent.paddingHorizontal).toBe(space['6']);
  });

  it('accepts ReactNode Accent titles and an optional masthead hairline rule', async () => {
    const { getByLabelText, getByTestId } = await render(
      <BrowseScreenShell
        kicker="BlackStory"
        title={
          <>
            More <Accent>context</Accent>
          </>
        }
        titleAccessibilityLabel="More context"
        ruleBelow
      >
        <Text>Body</Text>
      </BrowseScreenShell>,
    );
    expect(getByLabelText('More context')).toBeTruthy();
    expect(getByTestId('browse-masthead-rule', { includeHiddenElements: true })).toBeTruthy();
  });
});
