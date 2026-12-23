/**
 * Editorial masthead with compact official BlackStory lockup above the type.
 * Uses approved lockup artwork (light/dark), never a typed wordmark + symbol.
 *
 * Accepts a plain string or rich `ReactNode` title (for example, an `<Accent>` Newsreader
 * italic word inside an Outfit headline per `docs/ui/DESIGN.md` section 7.2).
 *
 * The official 1672x941 lockup asset already carries vertical clear space inside its frame
 * (preserving `logoClearSpaceDp` without clipping or negative margins). On phone viewports we
 * avoid stacking extra block gap on top of that clear-space band so content opens higher above
 * the fold, while expanded/tablet viewports keep wider editorial breathing room.
 */
import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { BackControl } from './BackControl';
import { Divider } from './Divider';
import { classifyLayoutSize } from './layout';
import { Logo } from './Logo';
import type { ScreenHeaderProps } from './ScreenHeader';
import { Text, type TextRole } from './Text';
import { space, useThemeColors } from './tokens';

/** Compact lockup width (guide digital minimum). Height follows authored aspect. */
const BRAND_LOCKUP_WIDTH = 120;

export type EditionBrandHeaderProps = Omit<ScreenHeaderProps, 'title'> & {
  /** Display title text or inline elements (such as `<Accent>` italic words). */
  readonly title: ReactNode;
  /** Optional VoiceOver label when `title` contains nested inline elements. */
  readonly titleAccessibilityLabel?: string;
  /** When false, render editorial masthead without the lockup. Default true. */
  readonly showBrand?: boolean;
  /** Draw a crisp hairline below the masthead for editorial separation. Default false. */
  readonly ruleBelow?: boolean;
};

function resolveTitleVariant(compact: boolean, dense: boolean): TextRole {
  if (dense) return 'title';
  if (compact) return 'headline';
  return 'display';
}

export function EditionBrandHeader({
  showBrand = true,
  kicker,
  title,
  titleAccessibilityLabel,
  dek,
  compact = true,
  dense = false,
  trailing,
  onBack,
  backAccessibilityLabel,
  backAccessibilityHint,
  ruleBelow = false,
}: EditionBrandHeaderProps) {
  const theme = useThemeColors();
  const { width, height } = useWindowDimensions();
  const layout = classifyLayoutSize({ width, height });
  const compactPhone = !layout.supportsTwoPane && compact;
  const titleVariant = resolveTitleVariant(compact, dense);
  const tight = compact || dense;
  const resolvedTitleLabel =
    titleAccessibilityLabel ?? (typeof title === 'string' ? title : undefined);

  return (
    <View
      style={[styles.block, compactPhone ? styles.blockCompact : styles.blockExpanded]}
      testID="edition-brand-header"
    >
      {showBrand ? (
        <View style={styles.brand} testID="edition-brand-lockup">
          <Logo variant="lockup" size={BRAND_LOCKUP_WIDTH} />
        </View>
      ) : null}
      <View
        style={[styles.masthead, tight ? styles.mastheadCompact : undefined]}
        accessibilityRole="header"
      >
        {kicker ? (
          <View style={styles.kickerRow}>
            <View
              style={[styles.tick, { backgroundColor: theme.accentGraphic }]}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <Text variant="meta" colorRole="accent" numberOfLines={1} style={styles.kicker}>
              {kicker}
            </Text>
          </View>
        ) : null}
        <View style={[styles.titleRow, dense ? styles.titleRowDense : undefined]}>
          {onBack ? (
            <BackControl
              onPress={onBack}
              {...(backAccessibilityLabel ? { accessibilityLabel: backAccessibilityLabel } : {})}
              {...(backAccessibilityHint ? { accessibilityHint: backAccessibilityHint } : {})}
            />
          ) : null}
          <Text
            variant={titleVariant}
            isHeading
            {...(resolvedTitleLabel ? { accessibilityLabel: resolvedTitleLabel } : {})}
            style={[styles.title, titleVariant !== 'title' ? styles.titleDisplayTracking : null]}
          >
            {title}
          </Text>
          {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
        </View>
        {dek ? (
          <Text variant="bodySmall" colorRole="inkMuted" style={styles.dek}>
            {dek}
          </Text>
        ) : null}
      </View>
      {ruleBelow ? <Divider style={styles.ruleBelow} testID="edition-brand-header-rule" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    width: '100%',
    paddingBottom: space['1'],
  },
  blockCompact: {
    gap: space['1'],
  },
  blockExpanded: {
    gap: space['3'],
  },
  brand: {
    alignSelf: 'flex-start',
  },
  masthead: {
    gap: space['2'],
  },
  mastheadCompact: {
    gap: space['1'],
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  tick: {
    width: 2,
    height: 12,
  },
  kicker: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
    minHeight: 34,
  },
  titleRowDense: {
    minHeight: 28,
  },
  title: {
    flex: 1,
  },
  titleDisplayTracking: {
    letterSpacing: -0.3,
  },
  trailing: {
    flexShrink: 0,
  },
  dek: {
    marginTop: space['1'],
  },
  ruleBelow: {
    marginTop: space['2'],
  },
});
