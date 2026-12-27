/**
 * Native Law browse: Ledger Line catalog with search, sort & kind controls, surface plate,
 * and disclaimer. Stack route: canvas insets sides/bottom only (native header owns top).
 */
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { triggerSelectionHaptic } from '@/lib/haptics';
import {
  Chip,
  EmptyState,
  LedgerRow,
  LedgerSectionLabel,
  MIN_TOUCH_TARGET,
  NavIcon,
  Notice,
  RecordFactStrip,
  ScreenCanvas,
  ScreenHeader,
  SearchField,
  Text,
  linesForFontScale,
  radius,
  screenScrollInsets,
  space,
  useThemeColors,
  type NavIconName,
} from '@/ui';
import { LAW_ABOUT, LAW_CATALOG, LAW_DISCLAIMER, LAW_INTRO } from './law-copy';
import {
  catalogPulse,
  filterCatalogRows,
  listCatalogRows,
  listKindFilters,
  loadLawCatalog,
} from './catalog';
import type { LawCatalogRow } from './types';

type LawSortKey = 'chronological' | 'newest' | 'alpha';

type LawSortOption = {
  readonly id: LawSortKey;
  readonly label: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly activeIcon: keyof typeof Ionicons.glyphMap;
  readonly accessibilityHint: string;
};

const LAW_SORT_OPTIONS: readonly LawSortOption[] = [
  {
    id: 'chronological',
    label: 'Chronological',
    icon: 'time-outline',
    activeIcon: 'time',
    accessibilityHint: 'Sorts law entries from earliest year to most recent',
  },
  {
    id: 'newest',
    label: 'Newest',
    icon: 'arrow-down-outline',
    activeIcon: 'arrow-down',
    accessibilityHint: 'Sorts law entries from most recent year to earliest',
  },
  {
    id: 'alpha',
    label: 'A to Z',
    icon: 'swap-vertical-outline',
    activeIcon: 'swap-vertical',
    accessibilityHint: 'Sorts law entries alphabetically from A to Z',
  },
];

function navIconForLawKind(kind: string): NavIconName {
  switch (kind) {
    case 'all':
      return 'collection';
    case 'constitutional-amendment':
    case 'state-constitution':
      return 'institution';
    case 'federal-statute':
      return 'law';
    case 'federal-regulation':
      return 'terms';
    case 'landmark-case':
      return 'case';
    case 'state-statute':
    case 'territorial-law':
      return 'place';
    case 'executive-order':
      return 'submit';
    case 'historical-proceeding':
      return 'event';
    default:
      return 'law';
  }
}

/**
 * Extracts the historical year of a law entry from its citation/title while ignoring
 * statutory section numbers (`§ 1983`, `R.S. § 1979`, `pt. 1604`, `No. 20-1199`).
 */
function extractLawYear(row: LawCatalogRow): number | null {
  const cleanedCitation = row.citation
    .replace(/§+\s*\d+[a-z0-9-]*/gi, ' ')
    .replace(/\b(?:pt\.?|part|ch\.?|no\.?|stat\.?|fed\.\s*reg\.?)\s*\d+[a-z0-9-]*/gi, ' ')
    .replace(/\bpub\.\s*l\.\s*\d+-\d+/gi, ' ');

  const milestoneMatch = /(?:ratified|decided|effective)[^;)]*\b(1[6-9]\d{2}|20\d{2})\b/i.exec(
    cleanedCitation,
  );
  if (milestoneMatch) return Number(milestoneMatch[1]);

  const dateMatch =
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z.]*\s+\d{1,2},\s+(1[6-9]\d{2}|20\d{2})\b/i.exec(
      cleanedCitation,
    );
  if (dateMatch) return Number(dateMatch[1]);

  const parenYearMatch = /\(\s*(?:[a-z.]+\s+)?(1[6-9]\d{2}|20\d{2})\s*\)/i.exec(cleanedCitation);
  if (parenYearMatch) return Number(parenYearMatch[1]);

  const fallbackCitation = /\b(1[6-9]\d{2}|20\d{2})\b/.exec(cleanedCitation);
  if (fallbackCitation) return Number(fallbackCitation[1]);

  const cleanedTitle = row.title
    .replace(/§+\s*\d+[a-z0-9-]*/gi, ' ')
    .replace(/\b(?:part|pt\.?)\s*\d+[a-z0-9-]*/gi, ' ');
  const fallbackTitle = /\b(1[6-9]\d{2}|20\d{2})\b/.exec(cleanedTitle);
  return fallbackTitle ? Number(fallbackTitle[1]) : null;
}

function sortLawRows(rows: readonly LawCatalogRow[], sort: LawSortKey): readonly LawCatalogRow[] {
  if (sort === 'alpha') {
    return [...rows].sort((a, b) => a.title.localeCompare(b.title));
  }
  return [...rows].sort((a, b) => {
    const ya = extractLawYear(a);
    const yb = extractLawYear(b);
    if (ya !== null && yb !== null && ya !== yb) {
      return sort === 'chronological' ? ya - yb : yb - ya;
    }
    if (ya !== null && yb === null) return -1;
    if (ya === null && yb !== null) return 1;
    return a.title.localeCompare(b.title);
  });
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function formatLawSnapshotDate(version: string): string {
  const match = /rel_(\d{4})(\d{2})\d{2}/.exec(version);
  if (match) {
    const year = match[1];
    const monthName = MONTH_NAMES[Number(match[2]) - 1];
    if (monthName) return `${monthName} ${year}`;
  }
  return 'July 2026';
}

export function LawBrowseScreen() {
  const [draft, setDraft] = useState('');
  const [kind, setKind] = useState('all');
  const [sort, setSort] = useState<LawSortKey>('chronological');
  const theme = useThemeColors();
  const { fontScale } = useWindowDimensions();
  const chipLines = linesForFontScale(1, fontScale);
  const allRows = useMemo(() => listCatalogRows(), []);
  const kindFilters = useMemo(() => listKindFilters(allRows), [allRows]);
  const rows = useMemo(
    () => sortLawRows(filterCatalogRows(allRows, draft, kind), sort),
    [allRows, draft, kind, sort],
  );
  const pulse = useMemo(() => catalogPulse(loadLawCatalog()), []);
  const countLabel = `${rows.length} of ${allRows.length}`;

  return (
    <ScreenCanvas edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'android' ? 'height' : undefined}
        testID="law-keyboard-avoiding"
      >
        <ScrollView
          testID="law-catalog-scroll"
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
        >
          <ScreenHeader
            kicker={LAW_INTRO.kicker}
            title={LAW_INTRO.title}
            dek={LAW_INTRO.lede}
            compact
            dense
          />

          <Notice tone="warning" title={LAW_DISCLAIMER.title} description={LAW_DISCLAIMER.body} />

          <View style={styles.section}>
            <LedgerSectionLabel>Catalog pulse</LedgerSectionLabel>
            <RecordFactStrip
              facts={[
                { key: 'entries', label: 'Entries', value: String(pulse.entryCount) },
                { key: 'explainers', label: 'Explainers', value: String(pulse.explainerCount) },
                { key: 'kinds', label: 'Kinds', value: String(pulse.kindCount) },
                {
                  key: 'snapshot',
                  label: 'Snapshot',
                  value: formatLawSnapshotDate(pulse.version),
                },
              ]}
            />
            <Text variant="caption" colorRole="inkMuted">
              {LAW_CATALOG.seedNote}
            </Text>
          </View>

          <View style={styles.section}>
            <LedgerSectionLabel ruleAbove meta={countLabel}>
              {LAW_CATALOG.title}
            </LedgerSectionLabel>
            <Text variant="caption" colorRole="inkMuted">
              {LAW_CATALOG.lede}
            </Text>
            <SearchField
              value={draft}
              onChangeText={setDraft}
              placeholder={LAW_CATALOG.searchPlaceholder}
              accessibilityLabel="Search law catalog"
              maxLength={120}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sortRow}
              keyboardShouldPersistTaps="handled"
              testID="law-sort-bar"
            >
              <View
                style={styles.sortGroup}
                accessibilityRole="radiogroup"
                accessibilityLabel="Sort law catalog"
              >
                {LAW_SORT_OPTIONS.map((option) => {
                  const selected = option.id === sort;
                  return (
                    <Pressable
                      key={option.id}
                      testID={`law-sort-${option.id}`}
                      accessibilityRole="radio"
                      accessibilityLabel={
                        selected ? `Sort by ${option.label}, selected` : `Sort by ${option.label}`
                      }
                      accessibilityHint={option.accessibilityHint}
                      accessibilityState={{ checked: selected }}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setSort(option.id);
                      }}
                      style={({ pressed }) => [
                        styles.sortPill,
                        {
                          backgroundColor: selected
                            ? theme.ink
                            : pressed
                              ? theme.surfacePressed
                              : theme.surface,
                          borderColor: selected ? theme.ink : theme.borderControl,
                          opacity: selected && pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      <Ionicons
                        name={selected ? option.activeIcon : option.icon}
                        size={14}
                        color={selected ? theme.inverseInk : theme.inkMuted}
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                      />
                      <Text
                        variant="caption"
                        colorRole={selected ? 'inverseInk' : 'ink'}
                        numberOfLines={chipLines}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
              keyboardShouldPersistTaps="handled"
              testID="law-kind-bar"
            >
              {kindFilters.map((filter) => (
                <Chip
                  key={filter.value}
                  label={filter.label}
                  iconName={navIconForLawKind(filter.value)}
                  accessibilityLabel={`Filter by ${filter.label}`}
                  selected={filter.value === kind}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setKind(filter.value);
                  }}
                  numberOfLines={chipLines}
                  testID={`law-kind-${filter.value}`}
                />
              ))}
            </ScrollView>

            {rows.length === 0 ? (
              <EmptyState
                compact
                title={LAW_CATALOG.emptyTitle}
                description={LAW_CATALOG.emptyBody}
              />
            ) : (
              <View
                testID="law-catalog-plate"
                accessibilityRole="list"
                style={[
                  styles.catalogPlate,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderTopColor: theme.ink,
                  },
                ]}
              >
                {rows.map((row, index) => (
                  <View key={row.id} testID={`law-row-${row.slug}`}>
                    <LedgerRow
                      title={row.title}
                      slug={`${row.kindLabel} · ${row.statusLabel}`}
                      summary={`${row.citation}${row.topicsLabel ? ` · ${row.topicsLabel}` : ''}`}
                      leading={
                        <View
                          style={[
                            styles.kindTile,
                            { borderColor: theme.border, backgroundColor: theme.surfaceRaised },
                          ]}
                          accessibilityElementsHidden
                          importantForAccessibility="no-hide-descendants"
                        >
                          <NavIcon name={navIconForLawKind(row.kind)} size={18} />
                        </View>
                      }
                      showChevron
                      showDivider={index < rows.length - 1}
                      onPress={() => {
                        triggerSelectionHaptic();
                        router.push(`/law/${row.slug}` as never);
                      }}
                      accessibilityLabel={`${row.title}. ${row.kindLabel}. ${row.statusLabel}.`}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.section}>
            <LedgerSectionLabel ruleAbove>{LAW_ABOUT.title}</LedgerSectionLabel>
            <Text variant="caption" colorRole="inkMuted">
              {LAW_ABOUT.lede}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
  },
  content: {
    paddingHorizontal: screenScrollInsets.paddingHorizontal,
    paddingTop: screenScrollInsets.paddingTop,
    paddingBottom: screenScrollInsets.paddingBottom,
    gap: space['3'],
  },
  section: {
    gap: space['2'],
  },
  sortRow: {
    paddingVertical: space['1'],
  },
  sortGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  sortPill: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['2'],
    paddingHorizontal: space['3'],
    paddingVertical: space['1'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chips: {
    gap: space['2'],
    paddingVertical: space['1'],
  },
  catalogPlate: {
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
  },
  kindTile: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
