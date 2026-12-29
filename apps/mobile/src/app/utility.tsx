/**
 * Header Utility Sheet (`/utility`): compact native modal sheet replacing the retired `More` tab.
 *
 * Keeps the four primary tabs focused on Explore, Handbook, Data, and Read while exposing native
 * Collections (Presidents, Law, Banned books, 3D Exhibits), the quiet National Memorial (P-01),
 * Saved bookmarks, Appearance toggle, Trust & participation, and Policy one tap away.
 */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReaderLibrary } from '@/features/saved';
import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  clearSavedLocationData,
  hydrateAutoLocatePreference,
  setAutoLocateEnabled,
  useSpatialState,
} from '@/lib/spatial';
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
  useLayoutSize,
  useTextScale,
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
  const { widthClass } = useLayoutSize();
  const isTablet = widthClass !== 'compact';
  const { saved, recent } = useReaderLibrary();
  const { preference, setPreference } = useThemePreference();
  const spatial = useSpatialState();
  const [locationCleared, setLocationCleared] = useState(false);

  useEffect(() => {
    void hydrateAutoLocatePreference();
  }, []);
  const {
    scale: textScale,
    percentLabel,
    canDecrease,
    canIncrease,
    stepDown,
    stepUp,
    reset,
  } = useTextScale();

  const collectionRows: readonly UtilityActionRow[] = [
    {
      id: 'presidents',
      title: 'Presidents',
      subtitle: 'Every U.S. president, newest to oldest, with primary sources',
      icon: 'institution',
      onPress: () => navigateFromSheet('/presidents'),
    },
    {
      id: 'law',
      title: 'Law',
      subtitle: 'Statutes and court rulings, in plain language',
      icon: 'law',
      onPress: () => navigateFromSheet('/law'),
    },
    {
      id: 'books',
      title: 'Banned books',
      subtitle: 'Documented challenges, with the reports cited',
      icon: 'books',
      onPress: () => navigateFromSheet('/books'),
    },
    {
      id: 'exhibits',
      title: 'Patent Exhibits',
      subtitle: 'Animated patent reconstructions and step plates',
      icon: 'artifact',
      onPress: () => navigateFromSheet('/exhibits'),
    },
  ];

  const trustRows: readonly UtilityActionRow[] = [
    {
      id: 'opening',
      title: 'Watch the opening',
      subtitle: 'Six words, from History to BlackStory',
      icon: 'sparkle',
      onPress: () => navigateFromSheet('/opening'),
    },
    {
      id: 'about',
      title: 'About',
      subtitle: 'What this archive is for, and what it will not do',
      icon: 'about',
      onPress: () => navigateFromSheet('/about'),
    },
    {
      id: 'methodology',
      title: 'Methodology',
      subtitle: 'How records enter the archive and what grades mean',
      icon: 'methodology',
      onPress: () => navigateFromSheet('/methodology'),
    },
    {
      id: 'faq',
      title: 'Questions',
      subtitle: 'Plain answers about how this archive works',
      icon: 'questions',
      onPress: () => navigateFromSheet('/faq'),
    },
    {
      id: 'errata',
      title: 'Errata',
      subtitle: 'Mistakes the archive found and published',
      icon: 'errata',
      onPress: () => navigateFromSheet('/errata'),
    },
    {
      id: 'support',
      title: 'Support',
      subtitle: 'Email Gerald or get help',
      icon: 'support',
      onPress: () => navigateFromSheet('/support'),
    },
    {
      id: 'submit',
      title: 'Submit a lead',
      subtitle: 'Point the archive at something it missed',
      icon: 'submit',
      onPress: () => navigateFromSheet('/submit'),
    },
    {
      id: 'corrections',
      title: 'Report an error',
      subtitle: 'Flag an error and receive a receipt',
      icon: 'correction',
      onPress: () => navigateFromSheet('/corrections/submit'),
    },
    {
      id: 'web-lives',
      title: 'Lives Across the Decades',
      subtitle: 'Decade-by-decade census & agency portrait on blackstory.app',
      icon: 'data',
      external: true,
      onPress: () => {
        triggerSelectionHaptic();
        void openInAppWeb('https://blackstory.app/lives');
      },
    },
    {
      id: 'web-sources',
      title: 'Source library',
      subtitle: 'Browse cited archives and reference works on blackstory.app',
      icon: 'source',
      external: true,
      onPress: () => {
        triggerSelectionHaptic();
        void openInAppWeb('https://blackstory.app/sources');
      },
    },
  ];

  const policyRows: readonly UtilityActionRow[] = [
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
  ];

  const savedSubtitle =
    saved.length > 0
      ? `${saved.length} saved · ${recent.length} recent on this device`
      : 'Bookmark records and stories for quick recall';

  function renderActionCard(rows: readonly UtilityActionRow[]) {
    return (
      <View
        style={[
          styles.card,
          styles.listCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        {rows.map((row, index) => (
          <Pressable
            key={row.id}
            accessibilityRole="button"
            accessibilityLabel={row.title}
            accessibilityHint={row.external ? EXTERNAL_LINK_HINT : undefined}
            onPress={row.onPress}
            testID={`utility-row-${row.id}`}
            style={({ pressed }) => [
              styles.rowButton,
              index < rows.length - 1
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
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.canvas }]}>
      <View style={[styles.headerBorder, { borderBottomColor: theme.border }]}>
        <View style={[styles.header, isTablet ? styles.tabletFrame : undefined]}>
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
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          isTablet ? styles.tabletFrame : undefined,
          { paddingBottom: Math.max(insets.bottom, space['4']) + space['4'] },
        ]}
        showsVerticalScrollIndicator={false}
        testID="utility-scroll"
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

        {/* Native Collections */}
        <View style={styles.section} testID="utility-collections-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            COLLECTIONS
          </Text>
          {renderActionCard(collectionRows)}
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

            <View style={[styles.textScaleDivider, { borderTopColor: theme.border }]}>
              <View style={styles.textScaleHeader}>
                <Text variant="bodyEmphasis">Text size</Text>
                <Text variant="meta" colorRole="accent">
                  {percentLabel}
                </Text>
              </View>
              <View style={styles.textScaleRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Smaller text"
                  disabled={!canDecrease}
                  onPress={() => {
                    triggerSelectionHaptic();
                    stepDown();
                  }}
                  testID="utility-text-scale-decrease"
                  style={({ pressed }) => [
                    styles.textScaleBtn,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : theme.surfaceSunken,
                      borderColor: theme.borderControl,
                      opacity: canDecrease ? 1 : 0.45,
                    },
                  ]}
                >
                  <Text variant="bodyEmphasis">A−</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Reset text size to 100 percent"
                  disabled={textScale === 1}
                  onPress={() => {
                    triggerSelectionHaptic();
                    reset();
                  }}
                  testID="utility-text-scale-reset"
                  style={({ pressed }) => [
                    styles.textScaleResetBtn,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                      borderColor: theme.border,
                      opacity: textScale === 1 ? 0.55 : 1,
                    },
                  ]}
                >
                  <Text variant="caption" colorRole="inkMuted">
                    Reset ({percentLabel})
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Bigger text"
                  disabled={!canIncrease}
                  onPress={() => {
                    triggerSelectionHaptic();
                    stepUp();
                  }}
                  testID="utility-text-scale-increase"
                  style={({ pressed }) => [
                    styles.textScaleBtn,
                    {
                      backgroundColor: pressed ? theme.surfacePressed : theme.surfaceSunken,
                      borderColor: theme.borderControl,
                      opacity: canIncrease ? 1 : 0.45,
                    },
                  ]}
                >
                  <Text variant="title">A+</Text>
                </Pressable>
              </View>
              <Text variant="caption" colorRole="inkMuted">
                Also works with ⌘+, ⌘−, and ⌘0 on hardware keyboards
              </Text>
            </View>
          </View>
        </View>

        {/* Location preference & one-tap clear */}
        <View style={styles.section} testID="utility-location-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            LOCATION · OPT-IN ONLY
          </Text>
          <View
            style={[
              styles.card,
              styles.appearanceCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Segmented
              options={[
                { id: 'ask', label: 'Ask every time' },
                { id: 'auto', label: 'Remember on launch' },
              ]}
              value={spatial.autoLocateEnabled ? 'auto' : 'ask'}
              onChange={(next) => {
                triggerSelectionHaptic();
                setLocationCleared(false);
                void setAutoLocateEnabled(next === 'auto');
              }}
              accessibilityLabel="Location lookup on launch"
              testID="utility-location-segmented"
            />
            <Text variant="caption" colorRole="inkMuted">
              Default is Ask every time. Coordinates stay on this device; place names use your
              phone’s geocoder.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear location and recent searches"
              testID="utility-clear-location-button"
              onPress={() => {
                triggerLightImpact();
                void clearSavedLocationData().then(() => setLocationCleared(true));
              }}
              style={({ pressed }) => [
                styles.textScaleResetBtn,
                {
                  minHeight: MIN_TOUCH_TARGET,
                  backgroundColor: pressed ? theme.surfacePressed : theme.surfaceSunken,
                  borderColor: theme.borderControl,
                },
              ]}
            >
              <Text variant="caption" colorRole="accent">
                {locationCleared
                  ? 'Location preference and recent searches cleared'
                  : 'Clear location & recent searches'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Trust, Participation & Web Handoff */}
        <View style={styles.section} testID="utility-trust-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            ARCHIVE &amp; TRUST
          </Text>
          {renderActionCard(trustRows)}
        </View>

        {/* Product Policy */}
        <View style={styles.section} testID="utility-policy-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            POLICY
          </Text>
          {renderActionCard(policyRows)}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  tabletFrame: {
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  headerBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space['4'],
    paddingVertical: space['3'],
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
  textScaleDivider: {
    marginTop: space['2'],
    paddingTop: space['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space['2'],
  },
  textScaleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textScaleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  textScaleBtn: {
    minWidth: 56,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textScaleResetBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['2'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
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
