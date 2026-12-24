/**
 * Purely decorative rule separator (`docs/ui/DESIGN.md` section 7.4):
 * a 1px hairline (`theme.border`) separates rows; a 2px ink rule (`theme.ink`)
 * opens a section. Hidden from assistive tech since visual rules carry no
 * independent semantic content.
 */
import { StyleSheet, View, type ViewProps } from 'react-native';
import { useThemeColors } from './tokens';

export type DividerWeight = 'hairline' | 'section';

export type DividerProps = ViewProps & {
  orientation?: 'horizontal' | 'vertical';
  /** `'hairline'` separates items (default); `'section'` draws a 2px ink section rule. */
  weight?: DividerWeight;
};

export function Divider({
  orientation = 'horizontal',
  weight = 'hairline',
  style,
  ...rest
}: DividerProps) {
  const theme = useThemeColors();
  const isHorizontal = orientation === 'horizontal';
  const thickness = weight === 'section' ? 2 : StyleSheet.hairlineWidth;
  const color = weight === 'section' ? theme.ink : theme.border;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          backgroundColor: color,
          width: isHorizontal ? '100%' : thickness,
          height: isHorizontal ? thickness : '100%',
        },
        style,
      ]}
      {...rest}
    />
  );
}
