import { fireEvent, render } from '@testing-library/react-native';

import { OfflineBanner } from '../sections/OfflineBanner';
import { SensitivityBanner } from '../sections/SensitivityBanner';

describe('OfflineBanner', () => {
  it('shows the UTC timestamp in a compact strip at rest and expands the full note on press', async () => {
    const fetchedAt = Date.UTC(2026, 11, 31, 6, 18);
    const { getByRole, getByText, queryByText } = await render(
      <OfflineBanner fetchedAt={fetchedAt} />,
    );

    expect(getByText(/Saved copy/)).toBeTruthy();
    expect(getByText(/2026-12-31 06:18 UTC/)).toBeTruthy();
    expect(queryByText(/Some details may have changed since/)).toBeNull();

    const toggle = getByRole('button');
    expect(toggle.props.accessibilityState).toEqual({ expanded: false });

    await fireEvent.press(toggle);

    expect(toggle.props.accessibilityState).toEqual({ expanded: true });
    expect(getByText(/Some details may have changed since/)).toBeTruthy();
  });
});

describe('SensitivityBanner', () => {
  it('renders calm P-04 archival context without alarm framing', async () => {
    const { getByTestId, getByText } = await render(
      <SensitivityBanner
        sensitivity={{
          class: 'violence_associated',
          note: 'This record documents historical violence with quiet framing.',
          basisClaimIds: [],
        }}
      />,
    );

    expect(getByTestId('sensitivity-banner')).toBeTruthy();
    expect(getByText('Context: Violence Associated')).toBeTruthy();
    expect(getByText(/historical violence with quiet framing/)).toBeTruthy();
  });
});
