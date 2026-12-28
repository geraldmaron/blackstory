/**
 * ScreenHeader — edition masthead with copper kicker tick.
 */
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { Text } from '../Text';
import { ScreenHeader } from '../ScreenHeader';
import { typeScale } from '../tokens';

jest.mock('../tokens', () => {
  const actual = jest.requireActual('../tokens');
  return {
    ...actual,
    useThemeColors: () => actual.themeColors.light,
  };
});

describe('ScreenHeader', () => {
  it('renders kicker, title, and dek', async () => {
    const { getByText } = await render(
      <ScreenHeader kicker="The archive" title="Records" dek="Search records by keyword." />,
    );

    expect(getByText('The archive')).toBeTruthy();
    expect(getByText('Records')).toBeTruthy();
    expect(getByText('Search records by keyword.')).toBeTruthy();
  });

  it('exposes header accessibility role', async () => {
    const { getByRole } = await render(<ScreenHeader title="Stories" />);
    expect(getByRole('header')).toBeTruthy();
  });

  it('renders dense titles at headline scale with trailing actions', async () => {
    const { getByText, getByLabelText } = await render(
      <ScreenHeader
        kicker="The archive"
        title="Records"
        trailing={<Text accessibilityLabel="Developer menu">Dev</Text>}
      />,
    );

    const titleNode = getByText('Records');
    expect(titleNode).toBeTruthy();
    expect(StyleSheet.flatten(titleNode.props.style).fontSize).toBe(typeScale.headline.size);
    expect(getByLabelText('Developer menu')).toBeTruthy();
  });

  it('allows sparse hero titles at display scale when dense and compact are disabled', async () => {
    const { getByText } = await render(
      <ScreenHeader title="Archive edition" dense={false} compact={false} />,
    );
    const titleNode = getByText('Archive edition');
    expect(titleNode).toBeTruthy();
    expect(StyleSheet.flatten(titleNode.props.style).fontSize).toBe(typeScale.display.size);
  });

  it('renders a leading back control when onBack is provided', async () => {
    const onBack = jest.fn();
    const { getByLabelText, queryByLabelText } = await render(
      <ScreenHeader title="Methodology" onBack={onBack} />,
    );
    fireEvent.press(getByLabelText('Go back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(queryByLabelText('Go back')).toBeTruthy();
  });

  it('omits back control on tab-root mastheads without onBack', async () => {
    const { queryByLabelText } = await render(<ScreenHeader title="More" />);
    expect(queryByLabelText('Go back')).toBeNull();
  });
});
