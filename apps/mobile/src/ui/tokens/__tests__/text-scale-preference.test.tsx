import { act, render } from '@testing-library/react-native';
import { DeviceEventEmitter } from 'react-native';

import { Text } from '../../Text';
import {
  DEFAULT_TEXT_SCALE,
  TEXT_SCALE_COMMAND_EVENT,
  TextScaleProvider,
  nextTextScaleStep,
  parseTextScale,
} from '../text-scale-preference';
import { typeScale } from '../generated/typography.generated';

describe('text-scale-preference', () => {
  it('snaps stored scale values to the nearest supported step and falls back to 1.0', () => {
    expect(parseTextScale(null)).toBe(DEFAULT_TEXT_SCALE);
    expect(parseTextScale('not-a-number')).toBe(DEFAULT_TEXT_SCALE);
    expect(parseTextScale('1.2')).toBe(1.2);
    expect(parseTextScale('1.19')).toBe(1.2);
    expect(parseTextScale('3.0')).toBe(1.5);
    expect(parseTextScale('0.2')).toBe(0.85);
  });

  it('clamps stepUp and stepDown at the supported bounds', () => {
    expect(nextTextScaleStep(1.0, 1)).toBe(1.1);
    expect(nextTextScaleStep(1.5, 1)).toBe(1.5);
    expect(nextTextScaleStep(1.0, -1)).toBe(0.92);
    expect(nextTextScaleStep(0.85, -1)).toBe(0.85);
  });

  it('scales <Text> in response to hardware keyboard zoom commands', async () => {
    const { getByText } = await render(
      <TextScaleProvider>
        <Text variant="body">Archive sample</Text>
      </TextScaleProvider>,
    );

    const fontSizeOf = () => {
      const style = getByText('Archive sample').props.style;
      const flat = Array.isArray(style) ? Object.assign({}, ...style.filter(Boolean)) : style;
      return flat.fontSize;
    };

    expect(fontSizeOf()).toBe(typeScale.body.size);

    await act(async () => {
      DeviceEventEmitter.emit(TEXT_SCALE_COMMAND_EVENT, { action: 'increase' });
    });
    expect(fontSizeOf()).toBe(Math.round(typeScale.body.size * 1.1 * 10) / 10);

    await act(async () => {
      DeviceEventEmitter.emit(TEXT_SCALE_COMMAND_EVENT, { action: 'reset' });
    });
    expect(fontSizeOf()).toBe(typeScale.body.size);
  });
});
