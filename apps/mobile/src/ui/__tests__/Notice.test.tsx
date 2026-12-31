import { render } from '@testing-library/react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { Notice } from '../Notice';
import { space } from '../tokens';

function flattenStyle(style: ViewStyle | TextStyle | undefined): (ViewStyle | TextStyle)[] {
  if (!style) return [];
  const items = Array.isArray(style) ? style : [style];
  return items.flatMap((item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? [item]
      : flattenStyle(item as ViewStyle),
  );
}

describe('Notice', () => {
  it('renders the title and description', async () => {
    const { getByText } = await render(
      <Notice tone="warning" title="Heads up" description="Something to check" />,
    );
    expect(getByText('Heads up')).toBeTruthy();
    expect(getByText('Something to check')).toBeTruthy();
  });

  it('uses an assertive live region for error/dispute (interrupts), polite otherwise', async () => {
    const error = await render(<Notice tone="error" title="Failed to load" />);
    expect(error.getByRole('alert').props.accessibilityLiveRegion).toBe('assertive');

    const info = await render(<Notice tone="info" title="Just so you know" />);
    expect(info.getByRole('alert').props.accessibilityLiveRegion).toBe('polite');
  });

  it('applies calm archival hairline left-accent geometry instead of a boxed alert', async () => {
    const { getByRole, getByText } = await render(
      <Notice
        compact
        tone="warning"
        title="Live data unavailable"
        description="Start api-public"
      />,
    );

    const banner = getByRole('alert');
    expect(flattenStyle(banner.props.style)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          borderLeftWidth: 2,
          paddingLeft: space['3'],
          paddingVertical: 2,
        }),
      ]),
    );
    expect(getByText('Live data unavailable')).toBeTruthy();
    expect(getByText('Start api-public')).toBeTruthy();
  });
});
