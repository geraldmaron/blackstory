/**
 * Unit tests for PrecisionPlate symbol mapping and P-03 honesty copy.
 */
import { cleanup, render } from '@testing-library/react-native';
import { PRECISION_HONESTY_LINES, PrecisionPlate, precisionMarkFor } from '../PrecisionPlate';

describe('precisionMarkFor', () => {
  it.each(['exact', 'site', 'address', 'building', 'institution'])(
    'maps %s to dot',
    (precision) => {
      expect(precisionMarkFor(precision)).toBe('dot');
    },
  );

  it.each(['campus', 'neighborhood', 'city', 'locality', 'corridor', 'district'])(
    'maps %s to ring',
    (precision) => {
      expect(precisionMarkFor(precision)).toBe('ring');
    },
  );

  it.each([
    'county',
    'region',
    'state',
    'national',
    'country',
    'jurisdiction',
    'none',
    undefined,
    '',
    'unknown',
  ])('maps %s to none', (precision) => {
    expect(precisionMarkFor(precision)).toBe('none');
  });

  it('normalizes case and surrounding whitespace', () => {
    expect(precisionMarkFor('  Institution  ')).toBe('dot');
    expect(precisionMarkFor('Campus')).toBe('ring');
    expect(precisionMarkFor('CITY')).toBe('ring');
    expect(precisionMarkFor(' County ')).toBe('none');
    expect(precisionMarkFor(' State ')).toBe('none');
  });
});

describe('PrecisionPlate', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the dot plate and honesty line for documented site precision', async () => {
    const { getByLabelText, getByTestId, getByText } = await render(
      <PrecisionPlate precision="institution" label="Documented site" />,
    );
    expect(getByTestId('precision-plate-dot')).toBeTruthy();
    expect(getByText('Documented site')).toBeTruthy();
    expect(getByText(PRECISION_HONESTY_LINES.dot)).toBeTruthy();
    expect(
      getByLabelText(
        'Illustrated fictional street grid with a solid dot marking a documented site.',
      ),
    ).toBeTruthy();
  });

  it('renders the ring plate and honesty line in compact mode', async () => {
    const { getByTestId, getByText } = await render(
      <PrecisionPlate precision="neighborhood" compact testID="compact-ring" />,
    );
    expect(getByTestId('compact-ring')).toBeTruthy();
    expect(getByText(PRECISION_HONESTY_LINES.ring)).toBeTruthy();
  });

  it('renders the jurisdiction outline plate when precision is state or missing', async () => {
    const { getByTestId, getByText } = await render(
      <PrecisionPlate precision={undefined} label="Whole jurisdiction" />,
    );
    expect(getByTestId('precision-plate-none')).toBeTruthy();
    expect(getByText('Whole jurisdiction')).toBeTruthy();
    expect(getByText(PRECISION_HONESTY_LINES.none)).toBeTruthy();
  });

  it('honors an explicit mark prop override', async () => {
    const { getByTestId, getByText } = await render(<PrecisionPlate mark="ring" />);
    expect(getByTestId('precision-plate-ring')).toBeTruthy();
    expect(getByText(PRECISION_HONESTY_LINES.ring)).toBeTruthy();
  });
});
