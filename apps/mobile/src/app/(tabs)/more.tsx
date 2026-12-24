/**
 * More tab index: calm flat-matte editorial ledger with About, Opening, and Contact right at the
 * top, a quiet obsidian threshold for the National Memorial, personal Saved & recent under Your
 * Library, and every Collection together in one unbroken list.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  BrowseScreenShell,
  EXTERNAL_LINK_HINT,
  LedgerRow,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  NavIcon,
  Segmented,
  Text,
  nightStage,
  radius,
  resolveFontFamily,
  space,
  useThemeColors,
  useThemePreference,
  type NavIconName,
  type SegmentedOption,
  type ThemePreference,
} from '@/ui';
import { MOBILE_MORE_SECTIONS, type MobileMoreRow } from '@/shell/mobile-nav';

const APPEARANCE_OPTIONS: readonly SegmentedOption<ThemePreference>[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

type PrimaryRow = {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly icon: NavIconName;
  readonly route: `/${string}`;
};

/**
 * Top orientation and contact rows: About, Opening, and Contact sit first so visitors never have
 * to hunt through collections to learn what BlackStory is or reach Gerald.
 */
const ESSENTIAL_ROWS: readonly PrimaryRow[] = [
  {
    id: 'about',
    title: 'About BlackStory',
    summary: 'What this archive is, how it is sourced, and what it will not do',
    icon: 'about',
    route: '/about',
  },
  {
    id: 'opening',
    title: 'Watch the opening',
    summary: 'Six words, from History to BlackStory',
    icon: 'story',
    route: '/opening',
  },
  {
    id: 'support',
    title: 'Contact & support',
    summary: 'Send a message, copy email, or report a correction',
    icon: 'support',
    route: '/support',
  },
];

const EXHIBITS_COLLECTION_ROW: MobileMoreRow = {
  id: 'exhibits',
  title: 'Inventions & Models',
  subtitle: 'Historical patents and interactive 3D plates',
  icon: 'artifact',
  destination: { kind: 'native', route: '/exhibits' },
};

/** Rows elevated to dedicated top-level placements so they are never duplicated in sections below. */
const ELEVATED_ROW_IDS = new Set<string>(['about', 'support', 'memorial']);

function openMoreRow(row: MobileMoreRow) {
  triggerSelectionHaptic();
  if (row.destination.kind === 'web') {
    void openInAppWeb(row.destination.href);
    return;
  }
  router.push(row.destination.route as never);
}

export default function MoreScreen() {
  const theme = useThemeColors();
  const { preference, setPreference } = useThemePreference();
  const plateThemeStyle = {
    backgroundColor: theme.surface,
    borderColor: theme.border,
  };

  return (
    <BrowseScreenShell kicker="BlackStory" title="More">
      <View
        accessibilityRole="list"
        testID="more-featured-plate"
        style={[styles.plate, plateThemeStyle]}
      >
        {ESSENTIAL_ROWS.map((item, index) => (
          <LedgerRow
            key={item.id}
            title={item.title}
            summary={item.summary}
            leading={<NavIcon name={item.icon} size={18} color={theme.accent} />}
            showChevron
            showDivider={index < ESSENTIAL_ROWS.length - 1}
            onPress={() => {
              triggerSelectionHaptic();
              router.push(item.route as never);
            }}
          />
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Memorial. Names, held quietly."
        onPress={() => {
          triggerLightImpact();
          router.push('/memorial' as never);
        }}
        testID="more-memorial-row"
        style={({ pressed }) => [
          styles.memorialRow,
          {
            backgroundColor: pressed ? nightStage.glass : nightStage.ink,
            borderColor: nightStage.glassRim,
          },
        ]}
      >
        <View style={styles.memorialLeft}>
          <NavIcon name="memorial" size={18} color={nightStage.sand} />
          <View style={styles.memorialCopy}>
            <Text variant="meta" style={[styles.memorialKicker, { color: nightStage.sand }]}>
              REMEMBRANCE
            </Text>
            <Text variant="title" style={[styles.memorialTitle, { color: nightStage.paper }]}>
              Memorial
            </Text>
            <Text variant="caption" style={{ color: nightStage.paperMuted }}>
              Names, held quietly
            </Text>
          </View>
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={nightStage.sand}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      </Pressable>

      <View style={styles.section}>
        <LedgerSectionLabel ruleAbove meta="On this device" testID="more-section-library">
          Your Library
        </LedgerSectionLabel>
        <View
          accessibilityRole="list"
          testID="more-plate-library"
          style={[styles.plate, plateThemeStyle]}
        >
          <LedgerRow
            title="Saved & recent"
            summary="Records and chapters you bookmarked or opened"
            leading={<NavIcon name="time" size={18} color={theme.inkMuted} />}
            showChevron
            showDivider={false}
            onPress={() => {
              triggerSelectionHaptic();
              router.push('/saved' as never);
            }}
          />
        </View>
      </View>

      {MOBILE_MORE_SECTIONS.map((section) => {
        const baseRows = section.rows.filter((row) => !ELEVATED_ROW_IDS.has(row.id));
        const visibleRows =
          section.id === 'read'
            ? [
                ...baseRows.slice(0, 1),
                EXHIBITS_COLLECTION_ROW,
                ...baseRows.slice(1),
              ]
            : baseRows;
        if (visibleRows.length === 0) return null;
        return (
          <View key={section.id} style={styles.section}>
            <LedgerSectionLabel ruleAbove meta={section.meta} testID={`more-section-${section.id}`}>
              {section.id === 'trust' ? 'Trust & Method' : section.title}
            </LedgerSectionLabel>
            <View
              accessibilityRole="list"
              testID={`more-plate-${section.id}`}
              style={[styles.plate, plateThemeStyle]}
            >
              {visibleRows.map((row, index) => {
                const isWeb = row.destination.kind === 'web';
                return (
                  <LedgerRow
                    key={row.id}
                    title={row.title}
                    summary={row.subtitle}
                    leading={<NavIcon name={row.icon} size={18} color={theme.inkMuted} />}
                    showChevron={!isWeb}
                    trailing={
                      isWeb ? (
                        <Ionicons
                          name="open-outline"
                          size={17}
                          color={theme.inkMuted}
                          accessibilityElementsHidden
                          importantForAccessibility="no"
                        />
                      ) : undefined
                    }
                    onPress={() => openMoreRow(row)}
                    {...(isWeb ? { accessibilityHint: EXTERNAL_LINK_HINT } : {})}
                    showDivider={index < visibleRows.length - 1}
                  />
                );
              })}
            </View>
          </View>
        );
      })}

      <View style={styles.section}>
        <LedgerSectionLabel ruleAbove testID="more-section-appearance">
          Appearance
        </LedgerSectionLabel>
        <View
          testID="more-plate-appearance"
          style={[styles.plate, styles.appearancePlate, plateThemeStyle]}
        >
          <Segmented
            options={APPEARANCE_OPTIONS}
            value={preference}
            onChange={setPreference}
            accessibilityLabel="Appearance"
            testID="more-appearance-segmented"
          />
          <Text variant="caption" colorRole="inkMuted">
            Follows your phone, or holds Archive Paper / Obsidian Ink
          </Text>
        </View>
      </View>
    </BrowseScreenShell>
  );
}

const styles = StyleSheet.create({
  memorialRow: {
    minHeight: MIN_TOUCH_TARGET + space['6'],
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    paddingHorizontal: space['4'],
    paddingVertical: space['3'],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['3'],
  },
  memorialLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
  },
  memorialCopy: {
    flex: 1,
    gap: 2,
  },
  memorialKicker: {
    letterSpacing: 1.1,
    fontSize: 10,
    lineHeight: 14,
  },
  memorialTitle: {
    fontFamily: resolveFontFamily('editorial', '500'),
    fontWeight: '500',
  },
  section: {
    gap: space['2'],
  },
  plate: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  appearancePlate: {
    padding: space['3'],
    gap: space['2'],
  },
});
