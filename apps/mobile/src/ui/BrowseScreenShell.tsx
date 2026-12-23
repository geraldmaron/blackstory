/**
 * Browse edition shell: ScreenCanvas + live tab-bar scroll insets + editorial masthead.
 * Tab-root indexes sit on Archive Paper / Obsidian Ink with crisp 2px ink section rules.
 *
 * Phone viewports use tightened top spacing so primary content opens higher above the fold;
 * wider tablet viewports keep generous horizontal breathing room and a readable column measure.
 */
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Divider } from './Divider';
import { classifyLayoutSize } from './layout';
import { ScreenCanvas, useScreenScrollInsets } from './ScreenCanvas';
import { Text, type TextRole } from './Text';
import { space, useThemeColors } from './tokens';

const WIDE_CONTENT_MAX_WIDTH = 760;

export type BrowseScreenShellProps = {
  readonly kicker?: string;
  /** Display title text or inline elements (such as `<Accent>` italic words). */
  readonly title: ReactNode;
  /** Optional VoiceOver label when `title` contains nested inline elements. */
  readonly titleAccessibilityLabel?: string;
  readonly dek?: string;
  readonly compact?: boolean;
  readonly dense?: boolean;
  /** Draw a subtle hairline separator beneath the masthead. Default false. */
  readonly ruleBelow?: boolean;
  readonly children: ReactNode;
};

function resolveTitleVariant(compact: boolean, dense: boolean): TextRole {
  if (dense) return 'title';
  if (compact) return 'headline';
  return 'display';
}

export function BrowseScreenShell({
  kicker,
  title,
  titleAccessibilityLabel,
  dek,
  compact = true,
  dense = false,
  ruleBelow = false,
  children,
}: BrowseScreenShellProps) {
  const theme = useThemeColors();
  const insets = useScreenScrollInsets();
  const { width, height } = useWindowDimensions();
  const layout = classifyLayoutSize({ width, height });
  const isWide = layout.supportsTwoPane;
  const titleVariant = resolveTitleVariant(compact, dense);
  const tight = compact || dense;
  const resolvedTitleLabel =
    titleAccessibilityLabel ?? (typeof title === 'string' ? title : undefined);

  return (
    <ScreenCanvas>
      <ScrollView
        testID="browse-screen-scroll"
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: isWide ? space['6'] : insets.paddingHorizontal,
            paddingTop: isWide ? insets.paddingTop : space['1'],
            paddingBottom: insets.paddingBottom,
          },
        ]}
      >
        <View
          style={[
            styles.column,
            { gap: isWide ? insets.gap : space['3'] },
            isWide ? styles.columnWide : undefined,
          ]}
        >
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
              <Text
                variant={titleVariant}
                isHeading
                {...(resolvedTitleLabel ? { accessibilityLabel: resolvedTitleLabel } : {})}
                style={[
                  styles.title,
                  titleVariant !== 'title' ? styles.titleDisplayTracking : null,
                ]}
              >
                {title}
              </Text>
            </View>
            {dek ? (
              <Text variant="bodySmall" colorRole="inkMuted" style={styles.dek}>
                {dek}
              </Text>
            ) : null}
            {ruleBelow ? <Divider style={styles.ruleBelow} testID="browse-masthead-rule" /> : null}
          </View>
          {children}
        </View>
      </ScrollView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
  },
  column: {
    width: '100%',
  },
  columnWide: {
    maxWidth: WIDE_CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  masthead: {
    gap: space['2'],
    paddingBottom: space['1'],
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
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  dek: {
    marginTop: space['1'],
  },
  ruleBelow: {
    marginTop: space['2'],
  },
});
