/**
 * Header Utility Sheet (`/utility`): compact native modal sheet replacing the 16-row `More` tab.
 *
 * Keeps the four primary tabs focused on Explore, Handbook, Data, and Read while keeping the
 * National Memorial (P-01 quiet obsidian threshold), Saved bookmarks, Appearance toggle,
 * Corrections, and Trust/Web handoff one tap away from every screen.
 */
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReaderLibrary } from '@/features/saved';
import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  EXTERNAL_LINK_HINT,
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

const APPEARANCE_OPTIONS: readonly SegmentedOption<ThemePreference>[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'system', label: 'System' },
];

type UtilityActionRow = {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly icon: NavIconName;
  readonly onPress: () => void;
  readonly external?: boolean;
};

function navigateFromSheet(route: `/${string}`) {
  triggerSelectionHaptic();
  router.dismiss();
  setTimeout(() => {
    router.push(route as never);
  }, 40);
}

export default function UtilitySheetScreen() {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const { saved, recent } = useReaderLibrary();
  const { preference, setPreference } = useThemePreference();

  const trustRows: readonly UtilityActionRow[] = [
    {
      id: 'opening',
      title: 'Watch the opening',
      subtitle: 'Six words, from History to BlackStory',
      icon: 'sparkle',
      onPress: () => navigateFromSheet('/opening'),
    },
    {
      id: 'corrections',
      title: 'Submit a correction',
      subtitle: 'Flag an error and receive a receipt',
      icon: 'correction',
      onPress: () => navigateFromSheet('/corrections/submit'),
    },
    {
      id: 'methodology',
      title: 'About & Methodology',
      subtitle: 'How records enter the archive and what grades mean',
      icon: 'methodology',
      onPress: () => navigateFromSheet('/about'),
    },
    {
      id: 'support',
      title: 'Contact & support',
      subtitle: 'Email Gerald or report an issue',
      icon: 'support',
      onPress: () => navigateFromSheet('/support'),
    },
    {
      id: 'privacy',
      title: 'Privacy',
      subtitle: 'What stays on your device and third-party services',
      icon: 'privacy',
      onPress: () => navigateFromSheet('/privacy'),
    },
    {
      id: 'terms',
      title: 'Terms of service',
      subtitle: 'CC BY 4.0 reuse, takedowns, and archive limits',
      icon: 'terms',
      onPress: () => navigateFromSheet('/terms'),
    },
    {
      id: 'web-archive',
      title: 'Full web archive',
      subtitle: 'Open blackstory.app for Source library and web tools',
      icon: 'source',
      external: true,
      onPress: () => {
        triggerSelectionHaptic();
        void openInAppWeb('https://blackstory.app/archive');
      },
    },
  ];

  const savedSubtitle =
    saved.length > 0
      ? `${saved.length} saved · ${recent.length} recent on this device`
      : 'Bookmark records and stories for quick recall';

  return (
    <View style={[styles.root, { backgroundColor: theme.canvas }]}>
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View style={styles.headerBrand}>
          <View
            style={[
              styles.headerIconBadge,
              { backgroundColor: theme.surfaceSunken, borderColor: theme.border },
            ]}
            testID="utility-header-icon"
          >
            <NavIcon name="utility" size={18} color={theme.accent} />
          </View>
          <Text variant="title" isHeading>
            Library &amp; Settings
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close Library and Settings"
          onPress={() => {
            triggerLightImpact();
            router.dismiss();
          }}
          testID="utility-close-button"
          style={({ pressed }) => [
            styles.closeButton,
            {
              backgroundColor: pressed ? theme.surfacePressed : theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <Ionicons name="close" size={18} color={theme.ink} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, space['4']) + space['4'] },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Quiet National Memorial threshold (P-01 protected, never gamified or mapped) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="National Memorial. Names, held quietly."
          onPress={() => {
            triggerLightImpact();
            navigateFromSheet('/memorial');
          }}
          testID="utility-memorial-card"
          style={({ pressed }) => [
            styles.memorialCard,
            {
              backgroundColor: pressed ? nightStage.glass : nightStage.ink,
              borderColor: nightStage.glassRim,
            },
          ]}
        >
          <View style={styles.memorialLeft}>
            <View style={[styles.memorialIconBox, { borderColor: nightStage.glassRim }]}>
              <NavIcon name="memorial" size={18} color={nightStage.sand} />
            </View>
            <View style={styles.memorialCopy}>
              <Text variant="meta" style={[styles.memorialKicker, { color: nightStage.sand }]}>
                REMEMBRANCE
              </Text>
              <Text variant="title" style={[styles.memorialTitle, { color: nightStage.paper }]}>
                National Memorial
              </Text>
              <Text variant="caption" style={{ color: nightStage.paperMuted }}>
                Names, held quietly
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={nightStage.sand} />
        </Pressable>

        {/* Saved on device */}
        <View style={styles.section}>
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            ON THIS DEVICE · NO ACCOUNT REQUIRED
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Saved and recent. ${savedSubtitle}`}
            onPress={() => navigateFromSheet('/saved')}
            testID="utility-saved-row"
            style={({ pressed }) => [
              styles.card,
              styles.rowButton,
              {
                backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={[styles.iconBadge, { backgroundColor: theme.surfaceSunken }]}>
              <NavIcon name="bookmark" size={18} color={theme.accent} selected={saved.length > 0} />
            </View>
            <View style={styles.rowCopy}>
              <Text variant="bodyEmphasis">Saved &amp; recent</Text>
              <Text variant="caption" colorRole="inkMuted">
                {savedSubtitle}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={theme.inkMuted} />
          </Pressable>
        </View>

        {/* Appearance */}
        <View style={styles.section}>
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            APPEARANCE
          </Text>
          <View
            style={[
              styles.card,
              styles.appearanceCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Segmented
              options={APPEARANCE_OPTIONS}
              value={preference}
              onChange={(next) => {
                triggerSelectionHaptic();
                setPreference(next);
              }}
              accessibilityLabel="Appearance"
              testID="utility-appearance-segmented"
            />
            <Text variant="caption" colorRole="inkMuted">
              Dark Night Stage is the house default; Light uses clean paper
            </Text>
          </View>
        </View>

        {/* Trust, Participation & Web Handoff */}
        <View style={styles.section}>
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            ARCHIVE &amp; TRUST
          </Text>
          <View
            style={[
              styles.card,
              styles.listCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {trustRows.map((row, index) => (
              <Pressable
                key={row.id}
                accessibilityRole="button"
                accessibilityLabel={row.title}
                accessibilityHint={row.external ? EXTERNAL_LINK_HINT : undefined}
                onPress={row.onPress}
                testID={`utility-row-${row.id}`}
                style={({ pressed }) => [
                  styles.rowButton,
                  index < trustRows.length - 1
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.border,
                      }
                    : null,
                  { backgroundColor: pressed ? theme.surfacePressed : 'transparent' },
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: theme.surfaceSunken }]}>
                  <NavIcon name={row.icon} size={17} color={theme.accent} />
                </View>
                <View style={styles.rowCopy}>
                  <Text variant="bodyEmphasis">{row.title}</Text>
                  <Text variant="caption" colorRole="inkMuted">
                    {row.subtitle}
                  </Text>
                </View>
                <Ionicons
                  name={row.external ? 'open-outline' : 'chevron-forward'}
                  size={17}
                  color={theme.inkMuted}
                />
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space['4'],
    paddingVertical: space['3'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  headerIconBadge: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: space['4'],
    paddingTop: space['4'],
    gap: space['5'],
  },
  memorialCard: {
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
  memorialIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memorialCopy: {
    flex: 1,
    gap: 2,
  },
  memorialKicker: {
    letterSpacing: 1.2,
  },
  memorialTitle: {
    fontFamily: resolveFontFamily('editorial', '500'),
    fontWeight: '500',
  },
  section: {
    gap: space['2'],
  },
  sectionLabel: {
    letterSpacing: 1.1,
    paddingHorizontal: space['1'],
  },
  card: {
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  listCard: {},
  appearanceCard: {
    padding: space['3'],
    gap: space['2'],
  },
  rowButton: {
    minHeight: MIN_TOUCH_TARGET + space['3'],
    paddingHorizontal: space['3'],
    paddingVertical: space['3'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
});
