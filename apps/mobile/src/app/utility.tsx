/**
 * Navigation Menu Sheet (`/utility`): coherent, catalog-aligned navigation drawer for mobile.
 *
 * Follows the exact canonical family order of `@repo/public-contracts/destinations` and web:
 * 1. Quick return & device library (Home / Explore, Saved & recent)
 * 2. Reference & Collections (Law, Banned books, Presidents, Lives, Patent Exhibits)
 * 3. Remembrance (quiet standalone P-01 National Memorial threshold, held with dignity after collections)
 * 4. About & Trust (About, Questions, Methodology, Source library, Errata, The opening)
 * 5. Take part (Submit a lead, Report an error, Support)
 * 6. App & Policy (Settings, Privacy, Terms of service)
 *
 * Device preferences (Appearance, Text size, Location) live in the dedicated `/settings` screen,
 * never mixed inline into navigation.
 */
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReaderLibrary } from '@/features/saved';
import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  EXTERNAL_LINK_HINT,
  MIN_TOUCH_TARGET,
  NavIcon,
  Text,
  nightStage,
  radius,
  resolveFontFamily,
  space,
  useLayoutSize,
  useThemeColors,
  type NavIconName,
} from '@/ui';

type MenuActionRow = {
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

function navigateHomeFromSheet() {
  triggerSelectionHaptic();
  router.dismiss();
  setTimeout(() => {
    router.replace('/' as never);
  }, 40);
}

export default function UtilitySheetScreen() {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const { widthClass } = useLayoutSize();
  const isTablet = widthClass !== 'compact';
  const { saved, recent } = useReaderLibrary();

  const savedSubtitle =
    saved.length > 0
      ? `${saved.length} saved · ${recent.length} recent on this device`
      : 'Bookmark records and stories for quick recall';

  const quickRows: readonly MenuActionRow[] = [
    {
      id: 'home',
      title: 'Home (Explore map)',
      subtitle: 'Return to the live archive map and place search',
      icon: 'home',
      onPress: navigateHomeFromSheet,
    },
    {
      id: 'saved',
      title: 'Saved & recent',
      subtitle: savedSubtitle,
      icon: 'bookmark',
      onPress: () => navigateFromSheet('/saved'),
    },
  ];

  // Canonical order matching @repo/public-contracts/destinations and web Reference + Data groups
  const collectionRows: readonly MenuActionRow[] = [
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
      id: 'presidents',
      title: 'Presidents',
      subtitle: 'Every U.S. president, in order, with primary sources',
      icon: 'institution',
      onPress: () => navigateFromSheet('/presidents'),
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
      id: 'exhibits',
      title: 'Patent Exhibits',
      subtitle: 'Interactive patent reconstructions and step plates',
      icon: 'artifact',
      onPress: () => navigateFromSheet('/exhibits'),
    },
  ];

  // Canonical Trust order matching @repo/public-contracts/destinations and web About group
  const trustRows: readonly MenuActionRow[] = [
    {
      id: 'about',
      title: 'About',
      subtitle: 'What this archive is for, and what it will not do',
      icon: 'about',
      onPress: () => navigateFromSheet('/about'),
    },
    {
      id: 'faq',
      title: 'Questions',
      subtitle: 'Plain answers about how this archive works',
      icon: 'questions',
      onPress: () => navigateFromSheet('/faq'),
    },
    {
      id: 'methodology',
      title: 'Methodology',
      subtitle: 'How records enter the archive and what grades mean',
      icon: 'methodology',
      onPress: () => navigateFromSheet('/methodology'),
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
    {
      id: 'errata',
      title: 'Errata',
      subtitle: 'Mistakes the archive found and published',
      icon: 'errata',
      onPress: () => navigateFromSheet('/errata'),
    },
    {
      id: 'opening',
      title: 'Watch the opening',
      subtitle: 'Six words, from History to BlackStory',
      icon: 'sparkle',
      onPress: () => navigateFromSheet('/opening'),
    },
  ];

  // Canonical Participate order matching @repo/public-contracts/destinations and web Take part group
  const participateRows: readonly MenuActionRow[] = [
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
      id: 'support',
      title: 'Support',
      subtitle: 'Email Gerald or get help',
      icon: 'support',
      onPress: () => navigateFromSheet('/support'),
    },
  ];

  const appAndPolicyRows: readonly MenuActionRow[] = [
    {
      id: 'settings',
      title: 'Settings',
      subtitle: 'Appearance, text size, and location preferences',
      icon: 'settings',
      onPress: () => navigateFromSheet('/settings'),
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
  ];

  function renderActionCard(rows: readonly MenuActionRow[]) {
    return (
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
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
      <ScrollView
        stickyHeaderIndices={[0]}
        contentContainerStyle={[
          styles.scroll,
          isTablet ? styles.tabletFrame : undefined,
          { paddingBottom: Math.max(insets.bottom, space['4']) + space['4'] },
        ]}
        showsVerticalScrollIndicator={false}
        testID="utility-scroll"
      >
        <View
          style={[
            styles.headerBorder,
            {
              backgroundColor: theme.canvas,
              borderBottomColor: theme.border,
              paddingTop: Math.max(insets.top, space['4']),
            },
          ]}
        >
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
                Menu
              </Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open Settings"
                onPress={() => navigateFromSheet('/settings')}
                testID="utility-settings-button"
                style={({ pressed }) => [
                  styles.headerIconButton,
                  {
                    backgroundColor: pressed ? theme.surfacePressed : theme.surface,
                    borderColor: theme.border,
                  },
                ]}
              >
                <NavIcon name="settings" size={18} color={theme.ink} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close Menu"
                onPress={() => {
                  triggerLightImpact();
                  router.dismiss();
                }}
                testID="utility-close-button"
                style={({ pressed }) => [
                  styles.headerIconButton,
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
        </View>

        {/* Quick return to Home & local library */}
        <View style={styles.section} testID="utility-library-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            NAVIGATE &amp; SAVED
          </Text>
          {renderActionCard(quickRows)}
        </View>

        {/* Reference & Collections */}
        <View style={styles.section} testID="utility-collections-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            REFERENCE &amp; COLLECTIONS
          </Text>
          {renderActionCard(collectionRows)}
        </View>

        {/* Quiet National Memorial threshold (P-01 protected: standalone, dignified placement after collections) */}
        <View style={styles.section} testID="utility-remembrance-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            REMEMBRANCE
          </Text>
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
        </View>

        {/* About & Trust */}
        <View style={styles.section} testID="utility-trust-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            ABOUT &amp; TRUST
          </Text>
          {renderActionCard(trustRows)}
        </View>

        {/* Take part */}
        <View style={styles.section} testID="utility-participate-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            TAKE PART
          </Text>
          {renderActionCard(participateRows)}
        </View>

        {/* App Settings & Policy */}
        <View style={styles.section} testID="utility-policy-section">
          <Text variant="meta" colorRole="inkMuted" style={styles.sectionLabel}>
            SETTINGS &amp; POLICY
          </Text>
          {renderActionCard(appAndPolicyRows)}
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
    marginHorizontal: -space['4'],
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
  headerActions: {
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
  headerIconButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: space['4'],
    gap: space['5'],
  },
  memorialCard: {
    minHeight: MIN_TOUCH_TARGET + space['4'],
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
