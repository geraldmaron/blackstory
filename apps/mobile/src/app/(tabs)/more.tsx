/**
 * More tab index: 2x2 featured editorial tiles (Data, Memorial, Inventions & Models, Saved &
 * recent) above clean flat-matte ruled sections on Archive Paper / Obsidian Ink.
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

type FeaturedTile = {
  readonly id: string;
  readonly title: string;
  readonly kicker: string;
  readonly icon: NavIconName;
  readonly route: `/${string}`;
  readonly accent?: boolean;
};

const FEATURED_TILES: readonly FeaturedTile[] = [
  {
    id: 'data',
    title: 'Data',
    kicker: 'Census & figures',
    icon: 'data',
    route: '/data',
    accent: true,
  },
  {
    id: 'memorial',
    title: 'Memorial',
    kicker: 'Names, held quietly',
    icon: 'memorial',
    route: '/memorial',
  },
  {
    id: 'exhibits',
    title: 'Inventions & Models',
    kicker: 'Patents & 3D plates',
    icon: 'artifact',
    route: '/exhibits',
    accent: true,
  },
  {
    id: 'saved',
    title: 'Saved & recent',
    kicker: 'On this device',
    icon: 'time',
    route: '/saved',
  },
];

const FEATURED_TILE_IDS = new Set<string>(FEATURED_TILES.map((t) => t.id));

type QuickDestination = {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly icon: NavIconName;
  readonly route: `/${string}`;
};

const QUICK_DESTINATIONS: readonly QuickDestination[] = [
  {
    id: 'opening',
    title: 'Watch the opening',
    summary: 'Six words, from History to BlackStory',
    icon: 'story',
    route: '/opening',
  },
  {
    id: 'support',
    title: 'Support & contact',
    summary: 'Email Gerald, report an error, or get help',
    icon: 'support',
    route: '/support',
  },
];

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
      <View style={styles.featuredGrid} testID="more-featured-grid">
        {FEATURED_TILES.map((tile) => (
          <Pressable
            key={tile.id}
            accessibilityRole="button"
            accessibilityLabel={`${tile.title}. ${tile.kicker}`}
            onPress={() => {
              triggerLightImpact();
              router.push(tile.route as never);
            }}
            testID={`more-tile-${tile.id}`}
            style={({ pressed }) => [
              styles.tile,
              {
                backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                borderColor: theme.border,
                borderTopColor: theme.ink,
              },
            ]}
          >
            <NavIcon name={tile.icon} size={20} color={theme.accent} />
            <View style={styles.tileCopy}>
              <Text variant="title" style={styles.tileTitle} numberOfLines={2}>
                {tile.title}
              </Text>
              <Text variant="meta" colorRole="inkMuted" numberOfLines={1} style={styles.tileKicker}>
                {tile.kicker}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>

      <View
        accessibilityRole="list"
        testID="more-featured-plate"
        style={[styles.plate, plateThemeStyle]}
      >
        {QUICK_DESTINATIONS.map((item, index) => (
          <LedgerRow
            key={item.id}
            title={item.title}
            summary={item.summary}
            leading={<NavIcon name={item.icon} size={18} color={theme.inkMuted} />}
            showChevron
            showDivider={index < QUICK_DESTINATIONS.length - 1}
            onPress={() => {
              triggerSelectionHaptic();
              router.push(item.route as never);
            }}
          />
        ))}
      </View>

      {MOBILE_MORE_SECTIONS.map((section) => {
        const visibleRows = section.rows.filter((row) => !FEATURED_TILE_IDS.has(row.id));
        if (visibleRows.length === 0) return null;
        return (
          <View key={section.id} style={styles.section}>
            <LedgerSectionLabel ruleAbove meta={section.meta} testID={`more-section-${section.id}`}>
              {section.title}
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
  featuredGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  tile: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: Math.max(92, MIN_TOUCH_TARGET * 2),
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    borderRadius: radius.sm,
    padding: space['3'],
    justifyContent: 'space-between',
    gap: space['3'],
  },
  tileCopy: {
    gap: 2,
  },
  tileTitle: {
    fontFamily: resolveFontFamily('editorial', '500'),
    fontWeight: '500',
  },
  tileKicker: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
