/**
 * More tab index: native iOS inset-grouped editorial plates on Archive Paper / Obsidian Ink.
 * Flat-matte surface groups framed by hairlines under 2px ink section rules.
 */
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { triggerSelectionHaptic } from '@/lib/haptics';
import { openInAppWeb } from '@/lib/in-app-browser';
import {
  BrowseScreenShell,
  EXTERNAL_LINK_HINT,
  LedgerRow,
  LedgerSectionLabel,
  NavIcon,
  Segmented,
  Text,
  radius,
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

type QuickDestination = {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly icon: NavIconName;
  readonly route: `/${string}`;
  readonly accent?: boolean;
};

const QUICK_DESTINATIONS: readonly QuickDestination[] = [
  {
    id: 'saved',
    title: 'Saved & recent',
    summary: 'Records and stories you bookmarked on this device',
    icon: 'time',
    route: '/saved',
  },
  {
    id: 'exhibits',
    title: 'Inventions & Models',
    summary: 'Interactive patent models and spatial plates',
    icon: 'artifact',
    route: '/exhibits',
    accent: true,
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

function FeaturedIconBadge({
  name,
  accent = false,
}: {
  readonly name: NavIconName;
  readonly accent?: boolean;
}) {
  const theme = useThemeColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.iconBadge,
        {
          backgroundColor: theme.surfaceRaised,
          borderColor: accent ? theme.accentMuted : theme.border,
        },
      ]}
    >
      <NavIcon name={name} size={18} selected={accent} color={accent ? theme.accent : theme.ink} />
    </View>
  );
}

function RowIconBadge({ name }: { readonly name: NavIconName }) {
  const theme = useThemeColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.rowIconBadge,
        {
          backgroundColor: theme.surfaceRaised,
          borderColor: theme.border,
        },
      ]}
    >
      <NavIcon name={name} size={18} />
    </View>
  );
}

export default function MoreScreen() {
  const theme = useThemeColors();
  const { preference, setPreference } = useThemePreference();
  const plateThemeStyle = {
    backgroundColor: theme.surface,
    borderColor: theme.border,
  };

  return (
    <BrowseScreenShell
      kicker="BlackStory"
      title="More"
      dek="What this archive is, how it decides what to publish, and how to add to it."
    >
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
            leading={<FeaturedIconBadge name={item.icon} accent={item.accent} />}
            showChevron
            showDivider={index < QUICK_DESTINATIONS.length - 1}
            onPress={() => {
              triggerSelectionHaptic();
              router.push(item.route as never);
            }}
          />
        ))}
      </View>

      {MOBILE_MORE_SECTIONS.map((section) => (
        <View key={section.id} style={styles.section}>
          <LedgerSectionLabel ruleAbove meta={section.meta} testID={`more-section-${section.id}`}>
            {section.title}
          </LedgerSectionLabel>
          <View
            accessibilityRole="list"
            testID={`more-plate-${section.id}`}
            style={[styles.plate, plateThemeStyle]}
          >
            {section.rows.map((row, index) => {
              const isWeb = row.destination.kind === 'web';
              return (
                <LedgerRow
                  key={row.id}
                  title={row.title}
                  summary={row.subtitle}
                  leading={<RowIconBadge name={row.icon} />}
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
                  showDivider={index < section.rows.length - 1}
                />
              );
            })}
          </View>
        </View>
      ))}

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
  section: {
    gap: space['2'],
  },
  plate: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconBadge: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appearancePlate: {
    padding: space['3'],
    gap: space['2'],
  },
});
